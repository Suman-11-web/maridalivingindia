import csv
from decimal import Decimal, InvalidOperation
from io import StringIO
from django.core.cache import cache
from django.db.models import Count, F, Q
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.utils.text import slugify
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.catalogue.models import Category, GiftPackaging, Occasion, Product, ProductImage, ProductVariant
from apps.catalogue.serializers import (
    AdminProductWriteSerializer,
    CategorySerializer,
    GiftPackagingSerializer,
    OccasionSerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    ProductVariantSerializer,
)
from django.core.exceptions import ValidationError as DjangoValidationError
from apps.core_utils import optimize_and_strip_image, sanitize_csv_cell
from apps.inventory.models import InventoryMovement
from apps.inventory.services import release_expired_reservations

CATALOGUE_CACHE_VERSION_KEY = "mrida:catalogue:v"
PUBLIC_CACHE_TTL = 60


def _catalogue_cache_version() -> int:
    ver = cache.get(CATALOGUE_CACHE_VERSION_KEY)
    if ver is None:
        cache.set(CATALOGUE_CACHE_VERSION_KEY, 1, None)
        return 1
    return int(ver)


def invalidate_catalogue_cache() -> None:
    ver = _catalogue_cache_version()
    cache.set(CATALOGUE_CACHE_VERSION_KEY, ver + 1, None)


class PublicProductListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProductListSerializer

    def get_queryset(self):
        from apps.cms.models import WebsiteSettings

        release_expired_reservations()
        ws = WebsiteSettings.get_solo()
        qs = (
            Product.objects.filter(is_active=True, is_archived=False)
            .select_related("category")
            .prefetch_related("images", "occasions", "variants")
        )
        if not ws.show_event_hospitality_segment:
            qs = qs.exclude(catalogue_segment="EVENT_HOSPITALITY")
        params = self.request.query_params
        q = (params.get("search") or params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(short_description__icontains=q)
                | Q(description__icontains=q)
                | Q(sku__icontains=q)
                | Q(category__name__icontains=q)
            )
        cat = (params.get("category") or "").strip()
        if cat:
            qs = qs.filter(category__slug=cat)
        occ = (params.get("occasion") or "").strip()
        if occ:
            qs = qs.filter(occasions__slug=occ)
        if params.get("featured") == "true" or params.get("is_featured") == "true":
            qs = qs.filter(is_featured=True)
        if params.get("bestseller") == "true" or params.get("is_bestseller") == "true":
            qs = qs.filter(is_bestseller=True)
        if params.get("seasonal") == "true":
            qs = qs.filter(is_seasonal=True)
        seg = (params.get("catalogue_segment") or "").strip().upper()
        if seg == "EVENT_HOSPITALITY":
            if not ws.show_event_hospitality_segment:
                return qs.none()
            qs = qs.filter(catalogue_segment=seg)
        elif seg in ("STANDARD", "WEDDING", "CORPORATE"):
            qs = qs.filter(catalogue_segment=seg)
        if params.get("in_stock") == "true":
            qs = qs.filter(is_quotation_only=False).filter(Q(stock_quantity__gt=0) | Q(variants__stock_quantity__gt=0)).distinct()

        ids_param = (params.get("ids") or "").strip()
        if ids_param:
            parsed_ids = [int(x) for x in ids_param.split(",") if x.strip().isdigit()]
            if parsed_ids:
                qs = qs.filter(id__in=parsed_ids)
            else:
                return qs.none()

        qs = qs.annotate(effective_price_sort=Coalesce("discount_price", "regular_price"))

        min_price = params.get("min_price")
        max_price = params.get("max_price")
        try:
            if min_price:
                mp = Decimal(min_price)
                qs = qs.filter(effective_price_sort__gte=mp)
            if max_price:
                xp = Decimal(max_price)
                qs = qs.filter(effective_price_sort__lte=xp)
        except InvalidOperation:
            pass

        sort = (params.get("sort") or "popular").strip()
        if sort == "newest":
            qs = qs.order_by("-created_at", "-id")
        elif sort == "price_asc":
            qs = qs.order_by(F("effective_price_sort").asc(nulls_last=True), "id")
        elif sort == "price_desc":
            qs = qs.order_by(F("effective_price_sort").desc(nulls_last=True), "-id")
        else:
            qs = qs.order_by("-is_featured", "-popularity_score", "-created_at", "-id")
        return qs.distinct()

    def list(self, request, *args, **kwargs):
        cache_key = f"mrida:pub:products:v{_catalogue_cache_version()}:{request.get_full_path()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp
        resp = super().list(request, *args, **kwargs)
        seg = (request.query_params.get("catalogue_segment") or "").strip().upper()
        if seg in ("WEDDING", "CORPORATE", "EVENT_HOSPITALITY") and isinstance(resp.data, dict):
            resp.data["segment_managed_in_db"] = Product.objects.filter(catalogue_segment=seg).exists()
        cache.set(cache_key, resp.data, PUBLIC_CACHE_TTL)
        resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return resp


class PublicProductDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProductDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        from apps.cms.models import WebsiteSettings

        qs = (
            Product.objects.filter(is_active=True, is_archived=False)
            .select_related("category")
            .prefetch_related("images", "variants", "occasions", "packaging_options")
        )
        if not WebsiteSettings.get_solo().show_event_hospitality_segment:
            qs = qs.exclude(catalogue_segment="EVENT_HOSPITALITY")
        return qs


class PublicCategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        return Category.objects.filter(is_active=True).annotate(
            active_product_count=Count(
                "products",
                filter=Q(products__is_active=True, products__is_archived=False),
            )
        )

    def list(self, request, *args, **kwargs):
        cache_key = f"mrida:pub:categories:v{_catalogue_cache_version()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp
        resp = super().list(request, *args, **kwargs)
        cache.set(cache_key, resp.data, PUBLIC_CACHE_TTL)
        resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return resp


class PublicCategoryDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    lookup_field = "slug"

    def get_queryset(self):
        return Category.objects.filter(is_active=True).annotate(
            active_product_count=Count(
                "products",
                filter=Q(products__is_active=True, products__is_archived=False),
            )
        )


class PublicOccasionListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = OccasionSerializer
    pagination_class = None
    queryset = Occasion.objects.filter(is_active=True)

    def list(self, request, *args, **kwargs):
        cache_key = f"mrida:pub:occasions:v{_catalogue_cache_version()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp
        resp = super().list(request, *args, **kwargs)
        cache.set(cache_key, resp.data, PUBLIC_CACHE_TTL)
        resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return resp


class PublicPackagingListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = GiftPackagingSerializer
    pagination_class = None
    queryset = GiftPackaging.objects.filter(is_active=True)


# --- Admin ViewSets ---

class AdminCategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_catalogue")]
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        return Category.objects.all().annotate(
            active_product_count=Count(
                "products",
                filter=Q(products__is_active=True, products__is_archived=False),
            )
        )

    def perform_create(self, serializer):
        serializer.save()
        invalidate_catalogue_cache()

    def perform_update(self, serializer):
        serializer.save()
        invalidate_catalogue_cache()

    def perform_destroy(self, instance):
        instance.delete()
        invalidate_catalogue_cache()


class AdminPackagingViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_catalogue")]
    serializer_class = GiftPackagingSerializer
    queryset = GiftPackaging.objects.all()
    pagination_class = None

    def perform_create(self, serializer):
        serializer.save()
        invalidate_catalogue_cache()

    def perform_update(self, serializer):
        serializer.save()
        invalidate_catalogue_cache()

    def perform_destroy(self, instance):
        instance.delete()
        invalidate_catalogue_cache()


class AdminVariantViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_catalogue")]
    serializer_class = ProductVariantSerializer
    queryset = ProductVariant.objects.select_related("product").all()

    def perform_create(self, serializer):
        serializer.save()
        invalidate_catalogue_cache()

    def perform_update(self, serializer):
        serializer.save()
        invalidate_catalogue_cache()

    def perform_destroy(self, instance):
        instance.delete()
        invalidate_catalogue_cache()


class AdminProductViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_catalogue")]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        qs = Product.objects.select_related("category").prefetch_related("images", "variants", "occasions", "packaging_options")
        q = (self.request.query_params.get("search") or "").strip()
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(sku__icontains=q))
        seg = (self.request.query_params.get("catalogue_segment") or "").strip().upper()
        if seg in ("STANDARD", "WEDDING", "CORPORATE", "EVENT_HOSPITALITY"):
            qs = qs.filter(catalogue_segment=seg)
        if self.request.query_params.get("low_stock") == "true":
            qs = qs.filter(stock_quantity__lte=F("low_stock_threshold"), is_archived=False)
        if self.request.query_params.get("archived") == "true":
            qs = qs.filter(is_archived=True)
        elif self.request.query_params.get("archived") == "false":
            qs = qs.filter(is_archived=False)
        return qs

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return AdminProductWriteSerializer
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductListSerializer

    def perform_create(self, serializer):
        obj = serializer.save()
        invalidate_catalogue_cache()
        log_admin_action(self.request, "PRODUCT_CREATED", "Product", obj.id, f"Created product {obj.title} ({obj.sku})")

    def perform_update(self, serializer):
        obj = serializer.save()
        invalidate_catalogue_cache()
        log_admin_action(self.request, "PRODUCT_UPDATED", "Product", obj.id, f"Updated product {obj.title}")

    def destroy(self, request, *args, **kwargs):
        from apps.orders.models import OrderItem
        product = self.get_object()
        if OrderItem.objects.filter(product=product).exists():
            product.is_archived = True
            product.is_active = False
            product.save(update_fields=["is_archived", "is_active", "updated_at"])
            invalidate_catalogue_cache()
            log_admin_action(request, "PRODUCT_SOFT_ARCHIVED", "Product", product.id, f"Archived referenced product {product.title} instead of hard delete")
            return Response({
                "deleted": False,
                "archived": True,
                "message": "This product is referenced by historical orders and has been safely archived instead of permanently deleted.",
            })
        title = product.title
        pid = product.id
        for img in product.images.all():
            if img.image:
                img.image.delete(save=False)
        product.delete()
        invalidate_catalogue_cache()
        log_admin_action(request, "PRODUCT_DELETED", "Product", pid, f"Permanently deleted product {title}")
        return Response({"deleted": True, "archived": False, "message": f"Product '{title}' permanently deleted."})

    @action(detail=True, methods=["post"], url_path="publish")
    def toggle_publish(self, request, pk=None):
        product = self.get_object()
        product.is_active = not product.is_active
        if product.is_active:
            product.is_archived = False
        product.save(update_fields=["is_active", "is_archived", "updated_at"])
        invalidate_catalogue_cache()
        log_admin_action(request, "PRODUCT_PUBLISH_TOGGLED", "Product", product.id, f"Published={product.is_active}: {product.title}")
        return Response({"id": product.id, "is_active": product.is_active, "is_archived": product.is_archived})

    @action(detail=True, methods=["post"], url_path="duplicate")
    def duplicate(self, request, pk=None):
        import secrets
        src = self.get_object()
        suffix = secrets.token_hex(2).upper()
        clone = Product.objects.create(
            title=f"{src.title} (Copy)",
            slug=f"{src.slug[:210]}-copy-{suffix.lower()}",
            sku=f"{src.sku[:65]}-{suffix}",
            category=src.category,
            short_description=src.short_description,
            description=src.description,
            whats_included=list(src.whats_included or []),
            delivery_info=src.delivery_info,
            regular_price=src.regular_price,
            discount_price=src.discount_price,
            is_quotation_only=src.is_quotation_only,
            catalogue_segment=src.catalogue_segment,
            stock_quantity=src.stock_quantity,
            low_stock_threshold=src.low_stock_threshold,
            weight_grams=src.weight_grams,
            length_cm=src.length_cm,
            breadth_cm=src.breadth_cm,
            height_cm=src.height_cm,
            is_active=False,
            is_archived=False,
            is_featured=False,
            is_bestseller=False,
            is_seasonal=src.is_seasonal,
            is_customizable=src.is_customizable,
            is_demo=False,
            seo_title=src.seo_title,
            seo_description=src.seo_description,
        )
        clone.occasions.set(src.occasions.all())
        clone.packaging_options.set(src.packaging_options.all())
        log_admin_action(request, "PRODUCT_DUPLICATED", "Product", clone.id, f"Duplicated {src.sku} -> {clone.sku}")
        return Response(ProductDetailSerializer(clone, context={"request": request}).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="archive")
    def archive(self, request, pk=None):
        product = self.get_object()
        product.is_archived = not product.is_archived
        product.is_active = not product.is_archived
        product.save(update_fields=["is_archived", "is_active", "updated_at"])
        invalidate_catalogue_cache()
        log_admin_action(request, "PRODUCT_ARCHIVE_TOGGLED", "Product", product.id, f"Archived={product.is_archived}: {product.title}")
        return Response({"id": product.id, "is_archived": product.is_archived, "is_active": product.is_active})

    @action(detail=True, methods=["patch", "delete"], url_path=r"images/(?P<image_id>[0-9]+)")
    def manage_image(self, request, pk=None, image_id=None):
        product = self.get_object()
        img = product.images.filter(pk=image_id).first()
        if not img:
            return Response({"message": "Image not found."}, status=status.HTTP_404_NOT_FOUND)
        if request.method == "PATCH":
            alt_text = str(request.data.get("alt_text", "")).strip()[:220]
            img.alt_text = alt_text or product.title
            img.save(update_fields=["alt_text"])
            invalidate_catalogue_cache()
            log_admin_action(request, "PRODUCT_IMAGE_UPDATED", "Product", product.id, f"Updated alt text on image #{image_id}")
            return Response(ProductImageSerializer(img, context={"request": request}).data)
        if img.image:
            img.image.delete(save=False)
        img.delete()
        invalidate_catalogue_cache()
        log_admin_action(request, "PRODUCT_IMAGE_DELETED", "Product", product.id, f"Deleted image #{image_id} from {product.title}")
        return Response({"deleted": True, "image_id": int(image_id)})

    @action(detail=False, methods=["post"], url_path="bulk-action")
    def bulk_action(self, request):
        ids = request.data.get("product_ids") or []
        act = (request.data.get("action") or "").lower()
        qs = Product.objects.filter(id__in=ids)
        count = qs.count()
        if act == "publish":
            qs.update(is_active=True, is_archived=False)
        elif act == "unpublish":
            qs.update(is_active=False)
        elif act == "archive":
            qs.update(is_archived=True, is_active=False)
        elif act == "restore":
            qs.update(is_archived=False)
        else:
            return Response({"message": "Unsupported bulk action."}, status=status.HTTP_400_BAD_REQUEST)
        invalidate_catalogue_cache()
        log_admin_action(request, f"PRODUCT_BULK_{act.upper()}", "Product", "bulk", f"Bulk {act} on {count} products")
        return Response({"updated": count, "action": act})

    @action(detail=True, methods=["post"], url_path="images", parser_classes=[MultiPartParser, FormParser])
    def upload_image(self, request, pk=None):
        product = self.get_object()
        raw_file = request.FILES.get("image")
        if not raw_file:
            return Response({"message": "Please select an image file to upload."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            clean_image = optimize_and_strip_image(raw_file)
        except DjangoValidationError as exc:
            msg = exc.messages[0] if getattr(exc, "messages", None) else str(exc)
            return Response({"message": msg}, status=status.HTTP_400_BAD_REQUEST)
        is_featured = str(request.data.get("is_featured", "")).lower() in ("true", "1", "yes")
        alt_text = (request.data.get("alt_text") or product.title).strip()[:200]
        if is_featured:
            product.images.update(is_featured=False)
        next_order = product.images.count()
        img = ProductImage.objects.create(
            product=product,
            image=clean_image,
            alt_text=alt_text,
            is_featured=is_featured or next_order == 0,
            display_order=next_order,
        )
        invalidate_catalogue_cache()
        log_admin_action(request, "PRODUCT_IMAGE_UPLOADED", "Product", product.id, f"Uploaded optimized image for {product.title}")
        return Response(ProductImageSerializer(img, context={"request": request}).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="images/reorder")
    def reorder_images(self, request, pk=None):
        product = self.get_object()
        order_ids = request.data.get("image_ids") or []
        featured_id = request.data.get("featured_id")
        for idx, img_id in enumerate(order_ids):
            product.images.filter(pk=img_id).update(display_order=idx)
        if featured_id:
            product.images.update(is_featured=False)
            product.images.filter(pk=featured_id).update(is_featured=True)
        invalidate_catalogue_cache()
        return Response(ProductImageSerializer(product.images.all(), many=True, context={"request": request}).data)

    @action(detail=False, methods=["get"], url_path="export-csv")
    def export_csv(self, request):
        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="mrida_products.csv"'
        writer = csv.writer(response)
        writer.writerow(["SKU", "Title", "Category", "Regular Price", "Discount Price", "Stock", "Active", "Featured", "Bestseller"])
        for p in Product.objects.select_related("category").all():
            writer.writerow([
                sanitize_csv_cell(p.sku),
                sanitize_csv_cell(p.title),
                sanitize_csv_cell(p.category.slug),
                "On Request" if p.is_quotation_only else str(p.regular_price or ""),
                str(p.discount_price or ""),
                str(p.stock_quantity),
                "Yes" if p.is_active else "No",
                "Yes" if p.is_featured else "No",
                "Yes" if p.is_bestseller else "No",
            ])
        return response

    @action(detail=False, methods=["post"], url_path="import-csv", parser_classes=[MultiPartParser, FormParser])
    def import_csv(self, request):
        csv_file = request.FILES.get("file")
        if not csv_file:
            return Response({"message": "Please upload a CSV file."}, status=status.HTTP_400_BAD_REQUEST)
        if csv_file.size > 2 * 1024 * 1024:
            return Response({"message": "CSV file exceeds 2 MB limit."}, status=status.HTTP_400_BAD_REQUEST)
        decoded = csv_file.read().decode("utf-8-sig")
        reader = csv.DictReader(StringIO(decoded))
        created, updated, errors = 0, 0, []
        for idx, row in enumerate(reader, start=2):
            try:
                sku = (row.get("SKU") or "").strip()
                title = (row.get("Title") or "").strip()
                cat_slug = (row.get("Category") or "").strip()
                reg_price = Decimal((row.get("Regular Price") or "0").strip())
                if not sku or not title or reg_price <= 0:
                    raise ValueError("Missing SKU, Title, or valid Regular Price.")
                cat = Category.objects.filter(slug=cat_slug).first() or Category.objects.first()
                disc_raw = (row.get("Discount Price") or "").strip()
                disc_price = Decimal(disc_raw) if disc_raw else None
                stock = max(0, int((row.get("Stock") or "0").strip()))
                obj, is_new = Product.objects.update_or_create(
                    sku=sku,
                    defaults={
                        "title": title,
                        "slug": slugify(f"{title}-{sku}")[:230],
                        "category": cat,
                        "description": row.get("Description") or title,
                        "regular_price": reg_price,
                        "discount_price": disc_price,
                        "stock_quantity": stock,
                    },
                )
                if is_new:
                    created += 1
                else:
                    updated += 1
            except Exception as exc:
                errors.append(f"Row {idx}: {exc}")
        invalidate_catalogue_cache()
        log_admin_action(request, "PRODUCTS_CSV_IMPORTED", "Product", "bulk", f"Imported CSV: {created} created, {updated} updated")
        return Response({"created": created, "updated": updated, "errors": errors})


class AdminInventoryView(APIView):
    permission_classes = [capability_permission("can_manage_catalogue")]

    def get(self, request):
        release_expired_reservations()
        products = Product.objects.filter(is_archived=False).select_related("category").order_by("stock_quantity")
        movements = InventoryMovement.objects.select_related("product", "variant", "actor")[:50]
        return Response({
            "items": [
                {
                    "id": p.id,
                    "title": p.title,
                    "sku": p.sku,
                    "category": p.category.name,
                    "stock_quantity": p.stock_quantity,
                    "low_stock_threshold": p.low_stock_threshold,
                    "is_low_stock": p.stock_quantity <= p.low_stock_threshold,
                }
                for p in products
            ],
            "movements": [
                {
                    "id": m.id,
                    "product": m.product.title if m.product else (m.hamper_component.name if m.hamper_component else ""),
                    "movement_type": m.movement_type,
                    "quantity_delta": m.quantity_delta,
                    "reference": m.reference,
                    "note": m.note,
                    "created_at": m.created_at,
                }
                for m in movements
            ],
        })

    def post(self, request):
        product_id = request.data.get("product_id")
        delta = int(request.data.get("quantity_delta", 0))
        note = (request.data.get("note") or "Manual inventory adjustment").strip()
        product = Product.objects.filter(pk=product_id).first()
        if not product:
            return Response({"message": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        new_qty = max(0, product.stock_quantity + delta)
        actual_delta = new_qty - product.stock_quantity
        product.stock_quantity = new_qty
        product.save(update_fields=["stock_quantity", "updated_at"])
        invalidate_catalogue_cache()
        InventoryMovement.objects.create(
            product=product,
            movement_type="RESTOCK" if actual_delta > 0 else "ADJUSTMENT",
            quantity_delta=actual_delta,
            note=note,
            actor=request.user,
        )
        log_admin_action(request, "INVENTORY_ADJUSTED", "Product", product.id, f"Adjusted {product.sku} by {actual_delta} (now {new_qty})")
        return Response({"product_id": product.id, "stock_quantity": new_qty})
