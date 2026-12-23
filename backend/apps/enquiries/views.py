import csv
import hashlib
import re
from datetime import timedelta
from decimal import Decimal
from django.db.models import Avg, Count, Q
from django.http import HttpResponse
from django.utils import timezone
from django.utils.html import strip_tags
from rest_framework import generics, mixins, serializers, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.core_utils import sanitize_csv_cell
from apps.enquiries.models import ContactEnquiry, CorporateEnquiry, CustomerFeedback, WeddingEnquiry


def _validate_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if len(digits) < 10 or len(digits) > 15:
        raise serializers.ValidationError("Please enter a valid 10–15 digit phone or WhatsApp number.")
    return value.strip()


def _validate_quantity(value: int) -> int:
    if value is None or value < 10:
        raise serializers.ValidationError("Minimum bulk order quantity is 10 hampers.")
    if value > 100000:
        raise serializers.ValidationError("Please enter a quantity up to 100,000 hampers.")
    return value


def _validate_budget_per_hamper(value):
    if value is None:
        return value
    if value < Decimal("100.00"):
        raise serializers.ValidationError("Budget per hamper must be at least ₹100.")
    if value > Decimal("500000.00"):
        raise serializers.ValidationError("Budget per hamper cannot exceed ₹5,00,000.")
    return value


def _validate_future_or_today(value):
    if value is not None and value < timezone.localdate():
        raise serializers.ValidationError("Preferred delivery date cannot be in the past.")
    return value


class CorporateEnquirySerializer(serializers.ModelSerializer):
    estimated_total_budget = serializers.SerializerMethodField()

    class Meta:
        model = CorporateEnquiry
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at", "estimated_total_budget"]

    def get_estimated_total_budget(self, obj):
        val = obj.estimated_total_budget
        return str(val) if val is not None else None


class PublicCorporateEnquirySerializer(serializers.ModelSerializer):
    estimated_total_budget = serializers.SerializerMethodField()

    class Meta:
        model = CorporateEnquiry
        fields = [
            "id", "gifting_segment", "customer_name", "company_name", "email", "phone",
            "selected_collection", "required_quantity", "budget_per_hamper",
            "estimated_budget", "estimated_total_budget", "required_delivery_date",
            "gifting_occasion", "custom_branding_requirements",
            "logo_customization_requirements", "packaging_preferences",
            "preferred_color_theme", "additional_message",
        ]
        read_only_fields = ["id", "estimated_total_budget"]

    def get_estimated_total_budget(self, obj):
        val = obj.estimated_total_budget
        return str(val) if val is not None else None

    def validate_phone(self, value):
        return _validate_phone(value)

    def validate_required_quantity(self, value):
        return _validate_quantity(value)

    def validate_budget_per_hamper(self, value):
        return _validate_budget_per_hamper(value)

    def validate_required_delivery_date(self, value):
        return _validate_future_or_today(value)

    def validate(self, attrs):
        attrs["gifting_segment"] = "CORPORATE"
        budget = attrs.get("budget_per_hamper")
        if budget is not None and not (attrs.get("estimated_budget") or "").strip():
            attrs["estimated_budget"] = f"₹{int(budget):,} per hamper"
        if not (attrs.get("estimated_budget") or "").strip() and budget is None:
            raise serializers.ValidationError({"budget_per_hamper": "Please provide your estimated budget per hamper."})
        if not (attrs.get("gifting_occasion") or "").strip():
            attrs["gifting_occasion"] = "Corporate Gifting"
        return attrs


class WeddingEnquirySerializer(serializers.ModelSerializer):
    estimated_total_budget = serializers.SerializerMethodField()

    class Meta:
        model = WeddingEnquiry
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at", "estimated_total_budget"]

    def get_estimated_total_budget(self, obj):
        val = obj.estimated_total_budget
        return str(val) if val is not None else None


class PublicWeddingEnquirySerializer(serializers.ModelSerializer):
    estimated_total_budget = serializers.SerializerMethodField()

    class Meta:
        model = WeddingEnquiry
        fields = [
            "id", "gifting_segment", "customer_name", "couple_or_family_name", "email", "phone",
            "selected_collection", "event_type", "event_date", "required_delivery_date", "event_city",
            "required_quantity", "budget_per_hamper", "estimated_budget", "estimated_total_budget",
            "preferred_color_theme", "packaging_preferences",
            "greeting_card_requirements", "customisation_preferences", "additional_message",
        ]
        read_only_fields = ["id", "estimated_total_budget"]

    def get_estimated_total_budget(self, obj):
        val = obj.estimated_total_budget
        return str(val) if val is not None else None

    def validate_phone(self, value):
        return _validate_phone(value)

    def validate_required_quantity(self, value):
        return _validate_quantity(value)

    def validate_budget_per_hamper(self, value):
        return _validate_budget_per_hamper(value)

    def validate_required_delivery_date(self, value):
        return _validate_future_or_today(value)

    def validate_event_date(self, value):
        return _validate_future_or_today(value)

    def validate(self, attrs):
        attrs["gifting_segment"] = "WEDDING"
        if attrs.get("required_delivery_date") and not attrs.get("event_date"):
            attrs["event_date"] = attrs["required_delivery_date"]
        elif attrs.get("event_date") and not attrs.get("required_delivery_date"):
            attrs["required_delivery_date"] = attrs["event_date"]
        budget = attrs.get("budget_per_hamper")
        if budget is not None and not (attrs.get("estimated_budget") or "").strip():
            attrs["estimated_budget"] = f"₹{int(budget):,} per hamper"
        if not (attrs.get("estimated_budget") or "").strip() and budget is None:
            raise serializers.ValidationError({"budget_per_hamper": "Please provide your estimated budget per hamper."})
        return attrs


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

    def perform_create(self, serializer):
        instance = serializer.save()
        from apps.notifications.services import notify_corporate_enquiry

        notify_corporate_enquiry(instance)


class PublicWeddingEnquiryCreateView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "enquiry"
    serializer_class = PublicWeddingEnquirySerializer
    queryset = WeddingEnquiry.objects.all()

    def perform_create(self, serializer):
        instance = serializer.save()
        from apps.notifications.services import notify_wedding_enquiry

        notify_wedding_enquiry(instance)


class PublicContactCreateView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "enquiry"
    serializer_class = PublicContactEnquirySerializer
    queryset = ContactEnquiry.objects.all()

    def perform_create(self, serializer):
        instance = serializer.save()
        from apps.notifications.services import notify_contact_enquiry

        notify_contact_enquiry(instance)


class AdminCorporateEnquiryViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = CorporateEnquirySerializer

    def get_queryset(self):
        qs = CorporateEnquiry.objects.all()
        status_val = (self.request.query_params.get("status") or "").strip().upper()
        if status_val:
            qs = qs.filter(status=status_val)
        q = (self.request.query_params.get("search") or "").strip()
        if q:
            qs = qs.filter(
                Q(customer_name__icontains=q)
                | Q(company_name__icontains=q)
                | Q(email__icontains=q)
                | Q(phone__icontains=q)
                | Q(selected_collection__icontains=q)
            )
        return qs

    def perform_update(self, serializer):
        obj = serializer.save()
        log_admin_action(
            self.request,
            "CORPORATE_ENQUIRY_UPDATED",
            "CorporateEnquiry",
            obj.id,
            f"Updated corporate enquiry #{obj.id} ({obj.company_name}) -> status={obj.status}",
        )


class AdminWeddingEnquiryViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = WeddingEnquirySerializer

    def get_queryset(self):
        qs = WeddingEnquiry.objects.all()
        status_val = (self.request.query_params.get("status") or "").strip().upper()
        if status_val:
            qs = qs.filter(status=status_val)
        q = (self.request.query_params.get("search") or "").strip()
        if q:
            qs = qs.filter(
                Q(customer_name__icontains=q)
                | Q(couple_or_family_name__icontains=q)
                | Q(email__icontains=q)
                | Q(phone__icontains=q)
                | Q(event_city__icontains=q)
                | Q(selected_collection__icontains=q)
            )
        return qs

    def perform_update(self, serializer):
        obj = serializer.save()
        log_admin_action(
            self.request,
            "WEDDING_ENQUIRY_UPDATED",
            "WeddingEnquiry",
            obj.id,
            f"Updated wedding enquiry #{obj.id} ({obj.customer_name}) -> status={obj.status}",
        )


class AdminContactEnquiryViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = ContactEnquirySerializer
    queryset = ContactEnquiry.objects.all()


def _serialize_unified_bulk_enquiries(segment: str = "ALL", status_val: str = "", search: str = "") -> list[dict]:
    seg = (segment or "ALL").strip().upper()
    st = (status_val or "").strip().upper()
    q = (search or "").strip()
    rows: list[dict] = []

    if seg in ("ALL", "CORPORATE", "EVENT_HOSPITALITY"):
        cqs = CorporateEnquiry.objects.all()
        if seg == "EVENT_HOSPITALITY":
            cqs = cqs.filter(gifting_segment="EVENT_HOSPITALITY")
        elif seg == "CORPORATE":
            cqs = cqs.filter(gifting_segment="CORPORATE")
        if st:
            cqs = cqs.filter(status=st)
        if q:
            cqs = cqs.filter(
                Q(customer_name__icontains=q)
                | Q(company_name__icontains=q)
                | Q(email__icontains=q)
                | Q(phone__icontains=q)
                | Q(selected_collection__icontains=q)
            )
        for obj in cqs:
            rows.append({
                "uid": f"corporate-{obj.id}",
                "id": obj.id,
                "resource": "corporate",
                "gifting_segment": obj.gifting_segment,
                "customer_name": obj.customer_name,
                "company_or_family": obj.company_name,
                "email": obj.email,
                "phone": obj.phone,
                "selected_collection": obj.selected_collection,
                "required_quantity": obj.required_quantity,
                "budget_per_hamper": str(obj.budget_per_hamper) if obj.budget_per_hamper is not None else None,
                "estimated_budget": obj.estimated_budget,
                "estimated_total_budget": str(obj.estimated_total_budget) if obj.estimated_total_budget is not None else None,
                "preferred_delivery_date": obj.required_delivery_date.isoformat() if obj.required_delivery_date else None,
                "occasion_or_event": obj.gifting_occasion,
                "event_city": "",
                "preferred_color_theme": obj.preferred_color_theme,
                "packaging_preferences": obj.packaging_preferences,
                "custom_branding_requirements": obj.custom_branding_requirements,
                "logo_customization_requirements": obj.logo_customization_requirements,
                "greeting_card_requirements": "",
                "customisation_preferences": "",
                "additional_message": obj.additional_message,
                "status": obj.status,
                "quotation_amount": str(obj.quotation_amount) if obj.quotation_amount is not None else None,
                "quotation_reference": obj.quotation_reference,
                "admin_notes": obj.admin_notes,
                "created_at": obj.created_at.isoformat(),
                "updated_at": obj.updated_at.isoformat(),
            })

    if seg in ("ALL", "WEDDING"):
        wqs = WeddingEnquiry.objects.all()
        if st:
            wqs = wqs.filter(status=st)
        if q:
            wqs = wqs.filter(
                Q(customer_name__icontains=q)
                | Q(couple_or_family_name__icontains=q)
                | Q(email__icontains=q)
                | Q(phone__icontains=q)
                | Q(event_city__icontains=q)
                | Q(selected_collection__icontains=q)
            )
        for obj in wqs:
            delivery_dt = obj.required_delivery_date or obj.event_date
            rows.append({
                "uid": f"wedding-{obj.id}",
                "id": obj.id,
                "resource": "wedding",
                "gifting_segment": obj.gifting_segment,
                "customer_name": obj.customer_name,
                "company_or_family": obj.couple_or_family_name,
                "email": obj.email,
                "phone": obj.phone,
                "selected_collection": obj.selected_collection,
                "required_quantity": obj.required_quantity,
                "budget_per_hamper": str(obj.budget_per_hamper) if obj.budget_per_hamper is not None else None,
                "estimated_budget": obj.estimated_budget,
                "estimated_total_budget": str(obj.estimated_total_budget) if obj.estimated_total_budget is not None else None,
                "preferred_delivery_date": delivery_dt.isoformat() if delivery_dt else None,
                "occasion_or_event": obj.event_type,
                "event_city": obj.event_city,
                "preferred_color_theme": obj.preferred_color_theme,
                "packaging_preferences": obj.packaging_preferences,
                "custom_branding_requirements": "",
                "logo_customization_requirements": "",
                "greeting_card_requirements": obj.greeting_card_requirements,
                "customisation_preferences": obj.customisation_preferences,
                "additional_message": obj.additional_message,
                "status": obj.status,
                "quotation_amount": str(obj.quotation_amount) if obj.quotation_amount is not None else None,
                "quotation_reference": obj.quotation_reference,
                "admin_notes": obj.admin_notes,
                "created_at": obj.created_at.isoformat(),
                "updated_at": obj.updated_at.isoformat(),
            })

    rows.sort(key=lambda r: r["created_at"], reverse=True)
    return rows


class AdminBulkEnquiryListView(APIView):
    permission_classes = [capability_permission("can_manage_orders")]

    def get(self, request):
        segment = request.query_params.get("segment", "ALL")
        status_val = request.query_params.get("status", "")
        search = request.query_params.get("search", "")
        rows = _serialize_unified_bulk_enquiries(segment=segment, status_val=status_val, search=search)
        counts = {
            "total": len(rows),
            "wedding": sum(1 for r in rows if r["gifting_segment"] == "WEDDING"),
            "corporate": sum(1 for r in rows if r["gifting_segment"] == "CORPORATE"),
            "event_hospitality": sum(1 for r in rows if r["gifting_segment"] == "EVENT_HOSPITALITY"),
            "new": sum(1 for r in rows if r["status"] == "NEW"),
        }
        return Response({"counts": counts, "results": rows})


class AdminBulkEnquiryExportCSVView(APIView):
    permission_classes = [capability_permission("can_manage_orders")]

    def get(self, request):
        segment = request.query_params.get("segment", "ALL")
        status_val = request.query_params.get("status", "")
        search = request.query_params.get("search", "")
        rows = _serialize_unified_bulk_enquiries(segment=segment, status_val=status_val, search=search)

        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="mrida_bulk_enquiries.csv"'
        writer = csv.writer(response)
        writer.writerow([
            "Segment", "Customer Name", "Company / Family", "Email", "Phone",
            "Selected Collection", "Quantity", "Budget Per Hamper (INR)",
            "Estimated Total Budget (INR)", "Budget Summary", "Preferred Delivery Date",
            "Occasion / Event", "Event City", "Colour Theme", "Packaging Preferences",
            "Branding / Customisation", "Logo Requirements", "Greeting Card",
            "Additional Instructions", "Status", "Quotation Amount (INR)", "Admin Notes", "Submitted At",
        ])
        for r in rows:
            writer.writerow([
                sanitize_csv_cell(r["gifting_segment"]),
                sanitize_csv_cell(r["customer_name"]),
                sanitize_csv_cell(r["company_or_family"]),
                sanitize_csv_cell(r["email"]),
                sanitize_csv_cell(r["phone"]),
                sanitize_csv_cell(r["selected_collection"]),
                sanitize_csv_cell(str(r["required_quantity"])),
                sanitize_csv_cell(r["budget_per_hamper"] or ""),
                sanitize_csv_cell(r["estimated_total_budget"] or ""),
                sanitize_csv_cell(r["estimated_budget"]),
                sanitize_csv_cell(r["preferred_delivery_date"] or ""),
                sanitize_csv_cell(r["occasion_or_event"]),
                sanitize_csv_cell(r["event_city"]),
                sanitize_csv_cell(r["preferred_color_theme"]),
                sanitize_csv_cell(r["packaging_preferences"]),
                sanitize_csv_cell(r["custom_branding_requirements"] or r["customisation_preferences"]),
                sanitize_csv_cell(r["logo_customization_requirements"]),
                sanitize_csv_cell(r["greeting_card_requirements"]),
                sanitize_csv_cell(r["additional_message"]),
                sanitize_csv_cell(r["status"]),
                sanitize_csv_cell(r["quotation_amount"] or ""),
                sanitize_csv_cell(r["admin_notes"]),
                sanitize_csv_cell(r["created_at"]),
            ])
        return response


def _sanitize_feedback_text(value: str, *, preserve_newlines: bool = False) -> str:
    cleaned = strip_tags(value or "")
    if preserve_newlines:
        cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", cleaned)
        cleaned = re.sub(r"\r\n?", "\n", cleaned)
        cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    else:
        cleaned = re.sub(r"[\x00-\x1f\x7f]", " ", cleaned)
        cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def _client_ip_hash(request) -> str:
    forwarded = (request.META.get("HTTP_X_FORWARDED_FOR") or "").split(",")[0].strip()
    raw_ip = forwarded or (request.META.get("REMOTE_ADDR") or "unknown")
    return hashlib.sha256(f"mrida-feedback:{raw_ip}".encode("utf-8")).hexdigest()


class PublicCustomerFeedbackSerializer(serializers.ModelSerializer):
    # Honeypot field to trap automated spam bots; must always remain empty
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = CustomerFeedback
        fields = ["id", "customer_name", "phone", "rating", "category", "category_label", "message", "website", "created_at"]
        read_only_fields = ["id", "category_label", "created_at"]

    def validate_website(self, value):
        if (value or "").strip():
            raise serializers.ValidationError("Invalid submission detected.")
        return ""

    def validate_customer_name(self, value):
        cleaned = _sanitize_feedback_text(value)
        if len(cleaned) < 2:
            raise serializers.ValidationError("Please enter your name (at least 2 characters).")
        if len(cleaned) > 120:
            raise serializers.ValidationError("Name must be 120 characters or fewer.")
        return cleaned

    def validate_phone(self, value):
        cleaned = _sanitize_feedback_text(value)
        if not cleaned:
            return ""
        return _validate_phone(cleaned)

    def validate_rating(self, value):
        if value is None or not isinstance(value, int) or value < 1 or value > 5:
            raise serializers.ValidationError("Please select an overall rating between 1 and 5 stars.")
        return value

    def validate_message(self, value):
        cleaned = _sanitize_feedback_text(value, preserve_newlines=True)
        if len(cleaned) < 10:
            raise serializers.ValidationError("Please share at least 10 characters of feedback.")
        if len(cleaned) > 2000:
            raise serializers.ValidationError("Feedback message must be 2,000 characters or fewer.")
        return cleaned

    def create(self, validated_data):
        validated_data.pop("website", None)
        return super().create(validated_data)


class AdminCustomerFeedbackSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = CustomerFeedback
        fields = ["id", "customer_name", "phone", "rating", "category", "category_label", "message", "is_public", "created_at"]
        read_only_fields = ["id", "customer_name", "phone", "rating", "category", "category_label", "message", "created_at"]


class PublicApprovedFeedbackSerializer(serializers.ModelSerializer):
    """Public read-only serializer for admin-approved feedback (never exposes phone numbers)."""
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = CustomerFeedback
        fields = ["id", "customer_name", "rating", "category", "category_label", "message", "created_at"]
        read_only_fields = fields


class PublicCustomerFeedbackListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = CustomerFeedback.objects.filter(is_public=True)
        agg = qs.aggregate(avg=Avg("rating"), total=Count("id"))
        avg_rating = round(float(agg["avg"]), 2) if agg["avg"] is not None else 0.0
        serialized = PublicApprovedFeedbackSerializer(qs[:30], many=True).data
        return Response({
            "summary": {
                "total_count": agg["total"] or 0,
                "average_rating": avg_rating,
            },
            "results": serialized,
        })


class PublicCustomerFeedbackCreateView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "feedback"
    serializer_class = PublicCustomerFeedbackSerializer
    queryset = CustomerFeedback.objects.all()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        normalized_sig = f"{data['customer_name'].lower()}|{data['rating']}|{data['category']}|{data['message'].lower()}"
        sub_hash = hashlib.sha256(normalized_sig.encode("utf-8")).hexdigest()
        ip_hash = _client_ip_hash(request)
        now = timezone.now()

        # Duplicate submission guard (same content within 10 minutes)
        if CustomerFeedback.objects.filter(
            submission_hash=sub_hash,
            created_at__gte=now - timedelta(minutes=10),
        ).exists():
            return Response(
                {"detail": "We already received this feedback recently. Thank you for sharing!"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Burst spam guard (max 5 submissions per IP hash in 15 minutes)
        if CustomerFeedback.objects.filter(
            ip_hash=ip_hash,
            created_at__gte=now - timedelta(minutes=15),
        ).count() >= 5:
            return Response(
                {"detail": "Too many feedback submissions from this connection. Please try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        instance = serializer.save(submission_hash=sub_hash, ip_hash=ip_hash)
        from apps.notifications.services import notify_customer_feedback

        notify_customer_feedback(instance)

        return Response(
            {
                "id": instance.id,
                "customer_name": instance.customer_name,
                "rating": instance.rating,
                "category": instance.category,
                "category_label": instance.get_category_display(),
                "created_at": instance.created_at.isoformat(),
                "message": "Thank you! Your feedback has been submitted successfully.",
            },
            status=status.HTTP_201_CREATED,
        )


class AdminCustomerFeedbackViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = AdminCustomerFeedbackSerializer

    def get_queryset(self):
        qs = CustomerFeedback.objects.all()
        rating_val = (self.request.query_params.get("rating") or "").strip()
        if rating_val.isdigit() and 1 <= int(rating_val) <= 5:
            qs = qs.filter(rating=int(rating_val))
        category_val = (self.request.query_params.get("category") or "").strip().upper()
        valid_categories = {c[0] for c in CustomerFeedback.CATEGORY_CHOICES}
        if category_val in valid_categories:
            qs = qs.filter(category=category_val)
        q = (self.request.query_params.get("search") or "").strip()
        if q:
            qs = qs.filter(
                Q(customer_name__icontains=q)
                | Q(phone__icontains=q)
                | Q(message__icontains=q)
            )
        return qs

    def list(self, request, *args, **kwargs):
        all_qs = CustomerFeedback.objects.all()
        agg = all_qs.aggregate(avg=Avg("rating"), total=Count("id"))
        public_count = all_qs.filter(is_public=True).count()
        rating_counts = {str(star): 0 for star in range(1, 6)}
        for row in all_qs.values("rating").annotate(c=Count("id")):
            rating_counts[str(row["rating"])] = row["c"]

        filtered_qs = self.get_queryset()
        serialized = self.get_serializer(filtered_qs, many=True).data
        avg_rating = round(float(agg["avg"]), 2) if agg["avg"] is not None else 0.0

        return Response({
            "summary": {
                "total_count": agg["total"] or 0,
                "public_count": public_count,
                "filtered_count": len(serialized),
                "average_rating": avg_rating,
                "rating_breakdown": rating_counts,
            },
            "results": serialized,
        })

    def perform_update(self, serializer):
        obj = serializer.save()
        log_admin_action(
            self.request,
            "CUSTOMER_FEEDBACK_VISIBILITY_UPDATED",
            "CustomerFeedback",
            obj.id,
            f"Set customer feedback #{obj.id} ({obj.customer_name}) visibility to {'Public' if obj.is_public else 'Private'}",
        )

    def perform_destroy(self, instance):
        fid = instance.id
        cname = instance.customer_name
        rating = instance.rating
        instance.delete()
        log_admin_action(
            self.request,
            "CUSTOMER_FEEDBACK_DELETED",
            "CustomerFeedback",
            fid,
            f"Deleted customer feedback #{fid} from {cname} ({rating}★)",
        )
