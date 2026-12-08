from decimal import Decimal
from django.conf import settings
from django.db import models
from apps.core_utils import generate_secure_token


class Order(models.Model):
    PAYMENT_METHOD_CHOICES = [
        ("UPI_QR", "UPI QR / App Payment"),
        ("COD", "Cash on Delivery"),
    ]
    PAYMENT_STATUS_CHOICES = [
        ("PAYMENT_PENDING", "Payment Pending"),
        ("PAYMENT_UNDER_REVIEW", "Payment Under Review"),
        ("PAID", "Paid"),
        ("PAYMENT_REJECTED", "Payment Rejected"),
        ("COD_PENDING", "COD Pending Collection"),
        ("COD_COLLECTED", "COD Collected"),
        ("REFUNDED", "Refunded"),
    ]
    FULFILMENT_STATUS_CHOICES = [
        ("PENDING_CONFIRMATION", "Pending Confirmation"),
        ("CONFIRMED", "Confirmed"),
        ("PROCESSING", "Processing"),
        ("PACKED", "Packed"),
        ("SHIPPED", "Shipped"),
        ("OUT_FOR_DELIVERY", "Out for Delivery"),
        ("DELIVERED", "Delivered"),
        ("CANCELLED", "Cancelled"),
        ("RETURNED", "Returned"),
    ]

    ALLOWED_FULFILMENT_TRANSITIONS = {
        "PENDING_CONFIRMATION": {"CONFIRMED", "CANCELLED"},
        "CONFIRMED": {"PROCESSING", "CANCELLED"},
        "PROCESSING": {"PACKED", "CANCELLED"},
        "PACKED": {"SHIPPED", "CANCELLED"},
        "SHIPPED": {"OUT_FOR_DELIVERY", "DELIVERED", "RETURNED"},
        "OUT_FOR_DELIVERY": {"DELIVERED", "RETURNED"},
        "DELIVERED": {"RETURNED"},
        "CANCELLED": set(),
        "RETURNED": set(),
    }

    order_number = models.CharField(max_length=32, unique=True, db_index=True)
    access_token = models.CharField(max_length=64, unique=True, db_index=True, default=generate_secure_token)
    idempotency_key = models.CharField(max_length=120, unique=True, null=True, blank=True, db_index=True)

    customer = models.ForeignKey("customers.Customer", on_delete=models.PROTECT, related_name="orders")
    customer_name = models.CharField(max_length=160)
    customer_email = models.EmailField(db_index=True)
    customer_phone = models.CharField(max_length=20)

    shipping_house_number = models.CharField(max_length=120)
    shipping_street = models.CharField(max_length=255)
    shipping_landmark = models.CharField(max_length=200, blank=True)
    shipping_city = models.CharField(max_length=100)
    shipping_state = models.CharField(max_length=100)
    shipping_pincode = models.CharField(max_length=12, db_index=True)
    shipping_country = models.CharField(max_length=80, default="India")

    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHOD_CHOICES, db_index=True)
    payment_status = models.CharField(
        max_length=30, choices=PAYMENT_STATUS_CHOICES, default="PAYMENT_PENDING", db_index=True
    )
    fulfilment_status = models.CharField(
        max_length=30, choices=FULFILMENT_STATUS_CHOICES, default="PENDING_CONFIRMATION", db_index=True
    )

    coupon = models.ForeignKey("coupons.Coupon", on_delete=models.SET_NULL, null=True, blank=True)
    coupon_code_snapshot = models.CharField(max_length=40, blank=True)

    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    shipping_charge = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    cod_charge = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    tax_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))

    customer_notes = models.TextField(blank=True)
    internal_notes = models.TextField(blank=True)
    preferred_delivery_date = models.DateField(null=True, blank=True)
    terms_accepted = models.BooleanField(default=True)
    estimated_delivery_text = models.CharField(max_length=120, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["payment_status", "fulfilment_status"]),
            models.Index(fields=["created_at", "payment_status"]),
        ]

    def can_transition_fulfilment(self, new_status: str) -> bool:
        if new_status == self.fulfilment_status:
            return True
        return new_status in self.ALLOWED_FULFILMENT_TRANSITIONS.get(self.fulfilment_status, set())

    def __str__(self):
        return self.order_number


class OrderItem(models.Model):
    ITEM_TYPE_CHOICES = [
        ("PRODUCT", "Catalogue Product"),
        ("CUSTOM_HAMPER", "Custom Built Hamper"),
    ]
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    item_type = models.CharField(max_length=20, choices=ITEM_TYPE_CHOICES, default="PRODUCT")
    product = models.ForeignKey("catalogue.Product", on_delete=models.SET_NULL, null=True, blank=True)
    variant = models.ForeignKey("catalogue.ProductVariant", on_delete=models.SET_NULL, null=True, blank=True)
    packaging = models.ForeignKey("catalogue.GiftPackaging", on_delete=models.SET_NULL, null=True, blank=True)
    hamper_configuration = models.ForeignKey(
        "hampers.HamperConfiguration", on_delete=models.SET_NULL, null=True, blank=True
    )

    title_snapshot = models.CharField(max_length=240)
    sku_snapshot = models.CharField(max_length=80, blank=True)
    variant_snapshot = models.CharField(max_length=140, blank=True)
    packaging_snapshot = models.CharField(max_length=140, blank=True)
    gift_message = models.TextField(blank=True)
    image_url_snapshot = models.CharField(max_length=350, blank=True)

    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    packaging_price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    quantity = models.PositiveIntegerField(default=1)
    line_total = models.DecimalField(max_digits=12, decimal_places=2)

    def __str__(self):
        return f"{self.title_snapshot} x {self.quantity}"


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_history")
    previous_status = models.CharField(max_length=40, blank=True)
    new_status = models.CharField(max_length=40)
    category = models.CharField(max_length=20, default="FULFILMENT")  # FULFILMENT or PAYMENT
    note = models.TextField(blank=True)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
