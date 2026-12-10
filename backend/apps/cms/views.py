import os
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape
from django.conf import settings
from django.core.cache import cache
from django.http import FileResponse, Http404, HttpResponse
from rest_framework import generics, serializers, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.cms.models import Banner, ContentPage, HomepageSection, Testimonial, WebsiteSettings
from apps.payments.models import PaymentSettings

CMS_CACHE_VERSION_KEY = "mrida:cms:v"
CMS_CACHE_TTL = 60

CATALOGUE_PDF_FILES = {
    "wedding": (
        "Mrida_Living_Wedding_Catalogue_Visual.pdf",
        "Mrida-Living-Wedding-Catalogue.pdf",
    ),
    "corporate": (
        "Mrida_Living_Corporate_Gifting_Collection_Updated.pdf",
        "Mrida-Living-Corporate-Gifting-Catalogue.pdf",
    ),
}


def _candidate_catalogue_paths(bundled_name: str) -> list[Path]:
    """Cross-platform, PythonAnywhere-compatible lookup paths for fallback catalogue PDFs."""
    base_dir = Path(settings.BASE_DIR)
    media_root = Path(settings.MEDIA_ROOT)
    catalogue_dir = Path(getattr(settings, "CATALOGUE_PDF_DIR", base_dir / "catalogues"))
    return [
        catalogue_dir / bundled_name,
        media_root / "catalogues" / bundled_name,
        base_dir / "catalogues" / bundled_name,
        base_dir.parent / bundled_name,
    ]


def _resolve_catalogue_pdf_status(ws: WebsiteSettings, segment: str) -> dict:
    bundled_name, friendly_name = CATALOGUE_PDF_FILES[segment]
    uploaded = ws.wedding_catalogue_pdf if segment == "wedding" else ws.corporate_catalogue_pdf
    if uploaded and uploaded.name:
        try:
            if uploaded.storage.exists(uploaded.name):
                return {
                    "available": True,
                    "source": "uploaded",
                    "filename": friendly_name,
                    "storage_name": uploaded.name,
                    "size_bytes": uploaded.size,
                }
        except OSError:
            pass

    for candidate in _candidate_catalogue_paths(bundled_name):
        try:
            if candidate.is_file():
                return {
                    "available": True,
                    "source": "bundled",
                    "filename": friendly_name,
                    "storage_name": bundled_name,
                    "size_bytes": candidate.stat().st_size,
                }
        except OSError:
            continue

    return {
        "available": False,
        "source": "missing",
        "filename": friendly_name,
        "storage_name": "",
        "size_bytes": None,
    }


def _cms_cache_version() -> int:
    ver = cache.get(CMS_CACHE_VERSION_KEY)
    if ver is None:
        cache.set(CMS_CACHE_VERSION_KEY, 1, None)
        return 1
    return int(ver)


def invalidate_cms_cache() -> None:
    ver = _cms_cache_version()
    cache.set(CMS_CACHE_VERSION_KEY, ver + 1, None)


class PublicWebsiteSettingsSerializer(serializers.ModelSerializer):
    """Exposes ONLY explicitly approved public settings — never internal secrets or private business fields."""
    logo_url = serializers.SerializerMethodField()
    favicon_url = serializers.SerializerMethodField()
    social_share_image_url = serializers.SerializerMethodField()
    upi_enabled = serializers.SerializerMethodField()
    cod_enabled = serializers.SerializerMethodField()
    wedding_catalogue_url = serializers.SerializerMethodField()
    corporate_catalogue_url = serializers.SerializerMethodField()

    class Meta:
        model = WebsiteSettings
        fields = [
            "brand_name", "tagline", "announcement_bar_text", "announcement_bar_enabled",
            "maintenance_mode", "maintenance_message", "logo_url", "favicon_url",
            "social_share_image_url", "google_site_verification",
            "color_primary_olive", "color_deep_forest", "color_champagne_gold",
            "color_warm_ivory", "color_soft_beige", "color_muted_sage", "color_dark_text",
            "heading_font", "body_font", "contact_email", "contact_phone", "whatsapp_number",
            "studio_address", "business_hours", "instagram_url", "facebook_url",
            "linkedin_url", "pinterest_url", "footer_about", "shipping_info_summary",
            "show_wedding_catalogue", "show_corporate_catalogue", "show_event_hospitality_segment",
            "wedding_catalogue_url", "corporate_catalogue_url",
            "default_seo_title", "default_seo_description", "navigation_links",
            "upi_enabled", "cod_enabled",
        ]

    def get_logo_url(self, obj):
        if obj.logo:
            req = self.context.get("request")
            return req.build_absolute_uri(obj.logo.url) if req else obj.logo.url
        return ""

    def get_favicon_url(self, obj):
        if obj.favicon:
            req = self.context.get("request")
            return req.build_absolute_uri(obj.favicon.url) if req else obj.favicon.url
        return ""

    def get_social_share_image_url(self, obj):
        if obj.social_share_image:
            req = self.context.get("request")
            return req.build_absolute_uri(obj.social_share_image.url) if req else obj.social_share_image.url
        return ""

    def get_wedding_catalogue_url(self, obj):
        if not obj.show_wedding_catalogue:
            return ""
        req = self.context.get("request")
        path = "/api/v1/catalogues/wedding/"
        return req.build_absolute_uri(path) if req else path

    def get_corporate_catalogue_url(self, obj):
        if not obj.show_corporate_catalogue:
            return ""
        req = self.context.get("request")
        path = "/api/v1/catalogues/corporate/"
        return req.build_absolute_uri(path) if req else path

    def get_upi_enabled(self, obj):
        return PaymentSettings.get_solo().upi_enabled

    def get_cod_enabled(self, obj):
        return PaymentSettings.get_solo().cod_enabled


class AdminWebsiteSettingsSerializer(serializers.ModelSerializer):
    wedding_catalogue_status = serializers.SerializerMethodField()
    corporate_catalogue_status = serializers.SerializerMethodField()
    wedding_catalogue_url = serializers.SerializerMethodField()
    corporate_catalogue_url = serializers.SerializerMethodField()
    social_share_image_url = serializers.SerializerMethodField()

    class Meta:
        model = WebsiteSettings
        fields = "__all__"

    def get_social_share_image_url(self, obj):
        if obj.social_share_image:
            req = self.context.get("request")
            return req.build_absolute_uri(obj.social_share_image.url) if req else obj.social_share_image.url
        return ""

    def get_wedding_catalogue_status(self, obj):
        return _resolve_catalogue_pdf_status(obj, "wedding")

    def get_corporate_catalogue_status(self, obj):
        return _resolve_catalogue_pdf_status(obj, "corporate")

    def get_wedding_catalogue_url(self, obj):
        req = self.context.get("request")
        path = "/api/v1/catalogues/wedding/"
        return req.build_absolute_uri(path) if req else path

    def get_corporate_catalogue_url(self, obj):
        req = self.context.get("request")
        path = "/api/v1/catalogues/corporate/"
        return req.build_absolute_uri(path) if req else path


class BannerSerializer(serializers.ModelSerializer):
    desktop_url = serializers.SerializerMethodField()
    mobile_url = serializers.SerializerMethodField()

    class Meta:
        model = Banner
        fields = [
            "id", "title", "subtitle", "eyebrow", "placement",
            "desktop_image", "mobile_image", "desktop_static_url", "mobile_static_url",
            "desktop_url", "mobile_url", "cta_primary_label", "cta_primary_url",
            "cta_secondary_label", "cta_secondary_url", "display_order", "is_active",
        ]

    def get_desktop_url(self, obj):
        if obj.desktop_image:
            req = self.context.get("request")
            return req.build_absolute_uri(obj.desktop_image.url) if req else obj.desktop_image.url
        return obj.desktop_static_url

    def get_mobile_url(self, obj):
        if obj.mobile_image:
            req = self.context.get("request")
            return req.build_absolute_uri(obj.mobile_image.url) if req else obj.mobile_image.url
        return obj.mobile_static_url or obj.desktop_static_url


class HomepageSectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = HomepageSection
        fields = "__all__"


class ContentPageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContentPage
        fields = "__all__"


class TestimonialSerializer(serializers.ModelSerializer):
    class Meta:
        model = Testimonial
        fields = "__all__"


class PublicWebsiteSettingsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        cache_key = f"mrida:pub:ws:v{_cms_cache_version()}:{request.get_host()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp
        ws = WebsiteSettings.get_solo()
        sections = HomepageSection.objects.filter(is_visible=True)
        testimonials = Testimonial.objects.filter(is_visible=True)
        payload = {
            "settings": PublicWebsiteSettingsSerializer(ws, context={"request": request}).data,
            "sections": HomepageSectionSerializer(sections, many=True).data,
            "testimonials": TestimonialSerializer(testimonials, many=True).data,
        }
        cache.set(cache_key, payload, CMS_CACHE_TTL)
        resp = Response(payload)
        resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return resp


class PublicCataloguePDFView(APIView):
    """On-demand streaming of Wedding or Corporate PDF catalogues (never preloaded on page load)."""
    permission_classes = [AllowAny]

    BUNDLED_FILES = CATALOGUE_PDF_FILES

    @staticmethod
    def _build_pdf_response(file_handle, friendly_name: str, download: bool) -> FileResponse:
        disposition = "attachment" if download else "inline"
        resp = FileResponse(file_handle, content_type="application/pdf", as_attachment=download, filename=friendly_name)
        resp["Content-Disposition"] = f'{disposition}; filename="{friendly_name}"'
        resp["X-Content-Type-Options"] = "nosniff"
        resp["Cache-Control"] = "public, max-age=3600"
        return resp

    def get(self, request, segment: str):
        seg = (segment or "").strip().lower()
        if seg not in self.BUNDLED_FILES:
            raise Http404("Catalogue not found.")
        ws = WebsiteSettings.get_solo()
        enabled = ws.show_wedding_catalogue if seg == "wedding" else ws.show_corporate_catalogue
        if not enabled:
            raise Http404("This catalogue is currently disabled.")

        uploaded = ws.wedding_catalogue_pdf if seg == "wedding" else ws.corporate_catalogue_pdf
        download = str(request.query_params.get("download", "")).lower() in ("1", "true", "yes")
        bundled_name, friendly_name = self.BUNDLED_FILES[seg]

        if uploaded and uploaded.name:
            try:
                if uploaded.storage.exists(uploaded.name):
                    return self._build_pdf_response(uploaded.open("rb"), friendly_name, download)
            except OSError:
                pass

        for candidate in _candidate_catalogue_paths(bundled_name):
            try:
                if candidate.is_file():
                    return self._build_pdf_response(open(candidate, "rb"), friendly_name, download)
            except OSError:
                continue

        raise Http404("Catalogue PDF is not available.")


class PublicBannerListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = BannerSerializer
    pagination_class = None

    def get_queryset(self):
        qs = Banner.objects.filter(is_active=True)
        placement = self.request.query_params.get("placement")
        if placement:
            qs = qs.filter(placement=placement.upper())
        return qs

    def list(self, request, *args, **kwargs):
        cache_key = f"mrida:pub:banners:v{_cms_cache_version()}:{request.get_full_path()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp
        resp = super().list(request, *args, **kwargs)
        cache.set(cache_key, resp.data, CMS_CACHE_TTL)
        resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return resp


class PublicContentPageDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = ContentPageSerializer
    lookup_field = "slug"
    queryset = ContentPage.objects.filter(is_published=True)


class AdminWebsiteSettingsView(APIView):
    permission_classes = [capability_permission("can_manage_cms")]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        ws = WebsiteSettings.get_solo()
        return Response(AdminWebsiteSettingsSerializer(ws, context={"request": request}).data)

    def patch(self, request):
        ws = WebsiteSettings.get_solo()
        old_wedding_name = ws.wedding_catalogue_pdf.name if ws.wedding_catalogue_pdf else ""
        old_corporate_name = ws.corporate_catalogue_pdf.name if ws.corporate_catalogue_pdf else ""
        ser = AdminWebsiteSettingsSerializer(ws, data=request.data, partial=True, context={"request": request})
        ser.is_valid(raise_exception=True)
        updated = ser.save()

        # Clean up replaced PDF files from persistent storage so disk usage stays bounded
        if old_wedding_name and updated.wedding_catalogue_pdf.name != old_wedding_name:
            try:
                updated.wedding_catalogue_pdf.storage.delete(old_wedding_name)
            except OSError:
                pass
        if old_corporate_name and updated.corporate_catalogue_pdf.name != old_corporate_name:
            try:
                updated.corporate_catalogue_pdf.storage.delete(old_corporate_name)
            except OSError:
                pass

        invalidate_cms_cache()
        log_admin_action(request, "WEBSITE_SETTINGS_UPDATED", "WebsiteSettings", ws.id, "Updated storefront branding/CMS settings")
        return Response(AdminWebsiteSettingsSerializer(updated, context={"request": request}).data)


class AdminBannerViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_cms")]
    serializer_class = BannerSerializer
    queryset = Banner.objects.all()
    pagination_class = None

    def perform_create(self, serializer):
        serializer.save()
        invalidate_cms_cache()

    def perform_update(self, serializer):
        serializer.save()
        invalidate_cms_cache()

    def perform_destroy(self, instance):
        instance.delete()
        invalidate_cms_cache()


class AdminHomepageSectionViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_cms")]
    serializer_class = HomepageSectionSerializer
    queryset = HomepageSection.objects.all()
    pagination_class = None

    def perform_create(self, serializer):
        serializer.save()
        invalidate_cms_cache()

    def perform_update(self, serializer):
        serializer.save()
        invalidate_cms_cache()

    def perform_destroy(self, instance):
        instance.delete()
        invalidate_cms_cache()


class AdminContentPageViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_cms")]
    serializer_class = ContentPageSerializer
    queryset = ContentPage.objects.all()
    pagination_class = None


class AdminTestimonialViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_cms")]
    serializer_class = TestimonialSerializer
    queryset = Testimonial.objects.all()
    pagination_class = None
