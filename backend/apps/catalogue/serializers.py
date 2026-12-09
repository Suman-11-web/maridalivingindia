from rest_framework import serializers
from apps.catalogue.models import Category, GiftPackaging, Occasion, Product, ProductImage, ProductVariant


class CategorySerializer(serializers.ModelSerializer):
    banner_url = serializers.SerializerMethodField()
    product_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = [
            "id", "name", "slug", "subtitle", "description", "banner_image",
            "banner_static_url", "banner_url", "display_order", "is_active",
            "is_featured", "seo_title", "seo_description", "product_count",
        ]

    def get_banner_url(self, obj):
        if obj.banner_image:
            request = self.context.get("request")
            return request.build_absolute_uri(obj.banner_image.url) if request else obj.banner_image.url
        return obj.banner_static_url

    def get_product_count(self, obj):
        annotated = getattr(obj, "active_product_count", None)
        if annotated is not None:
            return annotated
        return obj.products.filter(is_active=True, is_archived=False).count()


class OccasionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Occasion
        fields = ["id", "name", "slug", "description", "image_static_url", "display_order", "is_active"]


class GiftPackagingSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = GiftPackaging
        fields = [
            "id", "name", "slug", "description", "price", "color_theme",
            "ribbon_style", "image", "image_static_url", "image_url", "is_active", "display_order",
        ]

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get("request")
            return request.build_absolute_uri(obj.image.url) if request else obj.image.url
        return obj.image_static_url


class ProductImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ["id", "image", "static_url", "url", "alt_text", "is_featured", "display_order"]

    def get_url(self, obj):
        if obj.image:
            request = self.context.get("request")
            return request.build_absolute_uri(obj.image.url) if request else obj.image.url
        return obj.static_url


class ProductVariantSerializer(serializers.ModelSerializer):
    effective_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = ProductVariant
        fields = [
            "id", "product", "name", "sku", "size_label",
            "regular_price", "discount_price", "effective_price",
            "stock_quantity", "is_active",
        ]
        extra_kwargs = {"product": {"required": False}}


class ProductListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    effective_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True, allow_null=True)
    discount_percent = serializers.IntegerField(read_only=True)
    primary_image = serializers.SerializerMethodField()
    occasions = OccasionSerializer(many=True, read_only=True)
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "title", "slug", "sku", "category", "category_name", "category_slug",
            "short_description", "whats_included", "regular_price", "discount_price", "effective_price",
            "discount_percent", "is_quotation_only", "catalogue_segment", "catalogue_source_key",
            "stock_quantity", "low_stock_threshold", "in_stock",
            "is_active", "is_archived", "is_featured", "is_bestseller", "is_seasonal",
            "is_customizable", "is_demo", "popularity_score", "primary_image", "occasions",
            "created_at",
        ]

    def get_primary_image(self, obj) -> str:
        images = list(obj.images.all())
        if not images:
            return ""
        img = next((i for i in images if i.is_featured), images[0])
        if img.image:
            request = self.context.get("request")
            return request.build_absolute_uri(img.image.url) if request else img.image.url
        return img.static_url

    def get_in_stock(self, obj) -> bool:
        if obj.is_quotation_only or obj.regular_price is None:
            return False
        active_variants = [v for v in obj.variants.all() if v.is_active]
        if active_variants:
            return any(v.stock_quantity > 0 for v in active_variants)
        return obj.stock_quantity > 0


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    packaging_options = GiftPackagingSerializer(many=True, read_only=True)
    related_products = serializers.SerializerMethodField()

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            "description", "whats_included", "delivery_info",
            "seo_title", "seo_description", "images", "variants",
            "packaging_options", "related_products",
        ]

    def get_related_products(self, obj):
        qs = (
            Product.objects.filter(category=obj.category, is_active=True, is_archived=False)
            .exclude(pk=obj.pk)
            .prefetch_related("images", "occasions", "variants")[:4]
        )
        return ProductListSerializer(qs, many=True, context=self.context).data


class AdminProductWriteSerializer(serializers.ModelSerializer):
    occasion_ids = serializers.PrimaryKeyRelatedField(
        queryset=Occasion.objects.all(), many=True, required=False, source="occasions"
    )
    packaging_ids = serializers.PrimaryKeyRelatedField(
        queryset=GiftPackaging.objects.all(), many=True, required=False, source="packaging_options"
    )

    class Meta:
        model = Product
        fields = [
            "id", "title", "slug", "sku", "category", "short_description", "description",
            "whats_included", "delivery_info", "regular_price", "discount_price",
            "is_quotation_only", "catalogue_segment", "catalogue_source_key",
            "stock_quantity", "low_stock_threshold",
            "weight_grams", "length_cm", "breadth_cm", "height_cm",
            "is_active", "is_archived",
            "is_featured", "is_bestseller", "is_seasonal", "is_customizable", "is_demo",
            "seo_title", "seo_description", "occasion_ids", "packaging_ids",
        ]

    def validate(self, attrs):
        is_quotation = attrs.get("is_quotation_only", getattr(self.instance, "is_quotation_only", False))
        regular_price = attrs.get("regular_price", getattr(self.instance, "regular_price", None))
        if is_quotation:
            attrs["regular_price"] = None
            attrs["discount_price"] = None
        elif regular_price is None:
            raise serializers.ValidationError(
                {"regular_price": "Regular price is required unless the product is marked as quotation-only."}
            )
        return attrs
