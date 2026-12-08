from rest_framework import generics, serializers, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.cms.models import Banner, ContentPage, HomepageSection, Testimonial, WebsiteSettings
from apps.payments.models import PaymentSettings


class PublicWebsiteSettingsSerializer(serializers.ModelSerializer):
    """Exposes ONLY explicitly approved public settings — never internal secrets or private business fields."""
    logo_url = serializers.SerializerMethodField()
    favicon_url = serializers.SerializerMethodField()
    upi_enabled = serializers.SerializerMethodField()
    cod_enabled = serializers.SerializerMethodField()

    class Meta:
        model = WebsiteSettings
        fields = [
            "brand_name", "tagline", "announcement_bar_text", "announcement_bar_enabled",
            "maintenance_mode", "maintenance_message", "logo_url", "favicon_url",
            "color_primary_olive", "color_deep_forest", "color_champagne_gold",
            "color_warm_ivory", "color_soft_beige", "color_muted_sage", "color_dark_text",
            "heading_font", "body_font", "contact_email", "contact_phone", "whatsapp_number",
            "studio_address", "business_hours", "instagram_url", "facebook_url",
            "linkedin_url", "pinterest_url", "footer_about", "shipping_info_summary",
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

    def get_upi_enabled(self, obj):
        return PaymentSettings.get_solo().upi_enabled

    def get_cod_enabled(self, obj):
        return PaymentSettings.get_solo().cod_enabled


class AdminWebsiteSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebsiteSettings
        fields = "__all__"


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
        ws = WebsiteSettings.get_solo()
        sections = HomepageSection.objects.filter(is_visible=True)
        testimonials = Testimonial.objects.filter(is_visible=True)
        return Response({
            "settings": PublicWebsiteSettingsSerializer(ws, context={"request": request}).data,
            "sections": HomepageSectionSerializer(sections, many=True).data,
            "testimonials": TestimonialSerializer(testimonials, many=True).data,
        })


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
        ser = AdminWebsiteSettingsSerializer(ws, data=request.data, partial=True, context={"request": request})
        ser.is_valid(raise_exception=True)
        ser.save()
        log_admin_action(request, "WEBSITE_SETTINGS_UPDATED", "WebsiteSettings", ws.id, "Updated storefront branding/CMS settings")
        return Response(ser.data)


class AdminBannerViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_cms")]
    serializer_class = BannerSerializer
    queryset = Banner.objects.all()
    pagination_class = None


class AdminHomepageSectionViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_cms")]
    serializer_class = HomepageSectionSerializer
    queryset = HomepageSection.objects.all()
    pagination_class = None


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
