from rest_framework import generics, serializers, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.throttling import ScopedRateThrottle
from apps.accounts.permissions import capability_permission
from apps.enquiries.models import ContactEnquiry, CorporateEnquiry, WeddingEnquiry


class CorporateEnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = CorporateEnquiry
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]


class PublicCorporateEnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = CorporateEnquiry
        fields = [
            "id", "customer_name", "company_name", "email", "phone",
            "selected_collection", "required_quantity", "estimated_budget", "required_delivery_date",
            "gifting_occasion", "custom_branding_requirements", "additional_message",
        ]


class WeddingEnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = WeddingEnquiry
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]


class PublicWeddingEnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = WeddingEnquiry
        fields = [
            "id", "customer_name", "couple_or_family_name", "email", "phone",
            "selected_collection", "event_type", "event_date", "event_city", "required_quantity",
            "estimated_budget", "preferred_color_theme", "packaging_preferences",
            "greeting_card_requirements", "customisation_preferences", "additional_message",
        ]


class ContactEnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactEnquiry
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]


class PublicContactEnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactEnquiry
        fields = ["id", "full_name", "email", "phone", "subject", "message"]


class PublicCorporateEnquiryCreateView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "enquiry"
    serializer_class = PublicCorporateEnquirySerializer
    queryset = CorporateEnquiry.objects.all()


class PublicWeddingEnquiryCreateView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "enquiry"
    serializer_class = PublicWeddingEnquirySerializer
    queryset = WeddingEnquiry.objects.all()


class PublicContactCreateView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "enquiry"
    serializer_class = PublicContactEnquirySerializer
    queryset = ContactEnquiry.objects.all()


class AdminCorporateEnquiryViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = CorporateEnquirySerializer
    queryset = CorporateEnquiry.objects.all()


class AdminWeddingEnquiryViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = WeddingEnquirySerializer
    queryset = WeddingEnquiry.objects.all()


class AdminContactEnquiryViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = ContactEnquirySerializer
    queryset = ContactEnquiry.objects.all()
