from rest_framework import serializers
from apps.orders.models import Order, OrderItem, OrderStatusHistory
from apps.payments.models import Payment, PaymentAudit, PaymentSubmission, RefundRecord
from apps.shipping.models import Shipment


class OrderItemSerializer(serializers.ModelSerializer):
    hamper_details = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id", "item_type", "title_snapshot", "sku_snapshot", "variant_snapshot",
            "packaging_snapshot", "gift_message", "image_url_snapshot",
            "unit_price", "packaging_price", "quantity", "line_total", "hamper_details",
        ]

    def get_hamper_details(self, obj):
        cfg = obj.hamper_configuration
        if not cfg:
            return None
        return {
            "box_size": cfg.box_size.name,
            "ribbon_color": cfg.ribbon_color,
            "wrapping_style": cfg.wrapping_style,
            "recipient_name": cfg.recipient_name,
            "gift_message": cfg.gift_message,
            "box_price": str(cfg.box_price_snapshot),
            "packaging_price": str(cfg.packaging_price_snapshot),
            "components": [
                {
                    "name": item.component_name_snapshot,
                    "unit_price": str(item.unit_price_snapshot),
                    "quantity": item.quantity,
                    "line_total": str(item.line_total),
                }
                for item in cfg.items.all()
            ],
        }


class ShipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shipment
        fields = [
            "provider", "shipment_status", "courier_name", "tracking_number", "tracking_url",
            "shiprocket_order_id", "shiprocket_shipment_id", "awb_code",
            "shipment_date", "label_url", "pickup_scheduled_at", "shiprocket_status",
            "estimated_delivery_date", "dispatched_at", "delivered_at", "notes",
        ]


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ["id", "previous_status", "new_status", "category", "note", "created_at"]


class PublicOrderDetailSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    shipment = ShipmentSerializer(read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    payment_info = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "order_number", "access_token", "customer_name", "customer_email", "customer_phone",
            "shipping_house_number", "shipping_street", "shipping_landmark",
            "shipping_city", "shipping_state", "shipping_pincode", "shipping_country",
            "payment_method", "payment_status", "fulfilment_status",
            "coupon_code_snapshot", "subtotal", "discount_amount", "shipping_charge",
            "cod_charge", "tax_amount", "total_amount", "estimated_delivery_text",
            "created_at", "items", "shipment", "status_history", "payment_info",
        ]

    def get_payment_info(self, obj):
        if not hasattr(obj, "payment"):
            return None
        p = obj.payment
        latest_sub = p.submissions.first()
        return {
            "status": p.status,
            "expected_amount": str(p.expected_amount),
            "verified_amount": str(p.verified_amount) if p.verified_amount is not None else None,
            "approved_utr": p.approved_utr,
            "rejection_reason": p.rejection_reason,
            "expires_at": p.expires_at,
            "latest_submitted_utr": latest_sub.utr_number if latest_sub else None,
            "has_screenshot": bool(latest_sub and latest_sub.screenshot),
        }


class AdminPaymentSubmissionSerializer(serializers.ModelSerializer):
    has_screenshot = serializers.SerializerMethodField()

    class Meta:
        model = PaymentSubmission
        fields = ["id", "utr_number", "payer_vpa", "customer_note", "has_screenshot", "submitted_at"]

    def get_has_screenshot(self, obj):
        return bool(obj.screenshot)


class AdminPaymentAuditSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentAudit
        fields = ["id", "action", "previous_status", "new_status", "utr_reference", "received_amount", "notes", "actor_email", "created_at"]


class AdminRefundSerializer(serializers.ModelSerializer):
    class Meta:
        model = RefundRecord
        fields = ["id", "amount", "refund_reference", "reason", "refunded_at"]


class AdminOrderDetailSerializer(PublicOrderDetailSerializer):
    payment_submissions = serializers.SerializerMethodField()
    payment_audits = serializers.SerializerMethodField()
    refunds = AdminRefundSerializer(many=True, read_only=True)
    payment_id = serializers.IntegerField(source="payment.id", read_only=True)

    class Meta(PublicOrderDetailSerializer.Meta):
        fields = PublicOrderDetailSerializer.Meta.fields + [
            "id", "internal_notes", "customer_notes", "payment_id",
            "payment_submissions", "payment_audits", "refunds",
        ]

    def get_payment_submissions(self, obj):
        if not hasattr(obj, "payment"):
            return []
        return AdminPaymentSubmissionSerializer(obj.payment.submissions.all(), many=True).data

    def get_payment_audits(self, obj):
        if not hasattr(obj, "payment"):
            return []
        return AdminPaymentAuditSerializer(obj.payment.audit_records.all(), many=True).data


class GuestCheckoutInputSerializer(serializers.Serializer):
    idempotency_key = serializers.CharField(max_length=120, required=False, allow_blank=True)
    customer_name = serializers.CharField(max_length=160)
    customer_email = serializers.EmailField()
    customer_phone = serializers.CharField(max_length=20)
    shipping_house_number = serializers.CharField(max_length=120)
    shipping_street = serializers.CharField(max_length=255)
    shipping_landmark = serializers.CharField(max_length=200, required=False, allow_blank=True)
    shipping_city = serializers.CharField(max_length=100)
    shipping_state = serializers.CharField(max_length=100)
    shipping_pincode = serializers.CharField(max_length=12)
    shipping_country = serializers.CharField(max_length=80, required=False, default="India")
    payment_method = serializers.ChoiceField(choices=["UPI_QR", "COD"])
    coupon_code = serializers.CharField(max_length=40, required=False, allow_blank=True)
    preferred_delivery_date = serializers.DateField(required=False, allow_null=True)
    customer_notes = serializers.CharField(max_length=500, required=False, allow_blank=True)
    terms_accepted = serializers.BooleanField()
    items = serializers.ListField(child=serializers.DictField(), min_length=1)
