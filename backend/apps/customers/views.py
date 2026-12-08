from decimal import Decimal
from django.db.models import Count, Q, Sum
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.customers.models import Customer


class AdminCustomerSerializer(serializers.ModelSerializer):
    order_count = serializers.SerializerMethodField()
    confirmed_spend = serializers.SerializerMethodField()
    recent_orders = serializers.SerializerMethodField()

    class Meta:
        model = Customer
        fields = [
            "id", "full_name", "email", "phone", "notes", "is_anonymized",
            "created_at", "order_count", "confirmed_spend", "recent_orders",
        ]

    def get_order_count(self, obj):
        return obj.orders.count()

    def get_confirmed_spend(self, obj):
        total = (
            obj.orders.filter(payment_status__in=["PAID", "COD_COLLECTED"])
            .exclude(fulfilment_status="CANCELLED")
            .aggregate(s=Sum("total_amount"))["s"]
            or Decimal("0.00")
        )
        return str(total)

    def get_recent_orders(self, obj):
        return [
            {
                "id": o.id,
                "order_number": o.order_number,
                "total_amount": str(o.total_amount),
                "payment_status": o.payment_status,
                "fulfilment_status": o.fulfilment_status,
                "created_at": o.created_at,
            }
            for o in obj.orders.order_by("-created_at")[:5]
        ]


class AdminCustomerViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_customers")]
    serializer_class = AdminCustomerSerializer
    http_method_names = ["get", "patch", "post", "head", "options"]

    def get_queryset(self):
        qs = (
            Customer.objects.prefetch_related("orders")
            .annotate(total_orders=Count("orders"))
            .order_by("-created_at", "-id")
        )
        q = (self.request.query_params.get("search") or "").strip()
        if q:
            qs = qs.filter(Q(full_name__icontains=q) | Q(email__icontains=q) | Q(phone__icontains=q))
        return qs

    @action(detail=True, methods=["post"], url_path="anonymize")
    def anonymize(self, request, pk=None):
        customer = self.get_object()
        customer.full_name = f"Anonymized Customer #{customer.id}"
        customer.email = f"anonymized-{customer.id}@redacted.local"
        customer.phone = "REDACTED"
        customer.notes = ""
        customer.is_anonymized = True
        customer.save()
        log_admin_action(request, "CUSTOMER_ANONYMIZED", "Customer", customer.id, f"Anonymized customer record #{customer.id}")
        return Response(self.get_serializer(customer).data)
