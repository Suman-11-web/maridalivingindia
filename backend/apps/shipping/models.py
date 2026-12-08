from decimal import Decimal
from django.core.validators import MinValueValidator
from django.db import models
from apps.core_utils import get_private_storage, randomized_upload_path


class ShippingSettings(models.Model):
    """Private backend-only shipping, pickup address, courier preference, and Shiprocket mode settings."""
    MODE_CHOICES = [
        ("MANUAL_DIRECT_COURIER", "Manual Direct Courier (Delhivery / Other)"),
        ("MANUAL_SHIPROCKET", "Manual Shiprocket Dashboard"),
        ("SHIPROCKET_API", "Automated Shiprocket API"),
    ]

    shipping_mode = models.CharField(
        max_length=32, choices=MODE_CHOICES, default="MANUAL_DIRECT_COURIER"
    )
    preferred_courier = models.CharField(max_length=80, default="Delhivery")
    alternative_couriers = models.JSONField(
        default=list,
        blank=True,
    )
    tracking_url_template = models.CharField(
        max_length=255,
        blank=True,
        default="https://www.delhivery.com/track/package/{awb}",
    )

    # Private pickup address — NEVER exposed to public storefront APIs
    pickup_contact_name = models.CharField(max_length=140, blank=True, default="")
    pickup_contact_phone = models.CharField(max_length=25, blank=True, default="")
    pickup_address = models.TextField(blank=True, default="")
    pickup_city = models.CharField(max_length=100, blank=True, default="Bangalore")
    pickup_state = models.CharField(max_length=100, blank=True, default="Karnataka")
    pickup_pincode = models.CharField(max_length=12, blank=True, default="560064")
    pickup_country = models.CharField(max_length=80, blank=True, default="India")

    # Shiprocket optional future API metadata (credentials stay in env vars only)
    shiprocket_enabled = models.BooleanField(default=False)
    shiprocket_pickup_location = models.CharField(max_length=120, blank=True, default="Primary")
    shiprocket_last_connected_at = models.DateTimeField(null=True, blank=True)
    shiprocket_last_error = models.TextField(blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, created = cls.objects.get_or_create(pk=1)
        if created and not obj.alternative_couriers:
            obj.alternative_couriers = ["BlueDart", "DTDC", "Xpressbees", "India Post", "Shiprocket Manual"]
            obj.save(update_fields=["alternative_couriers"])
        return obj

    @classmethod
    def get_solo_readonly(cls):
        obj = cls.objects.filter(pk=1).first()
        if obj is not None:
            return obj
        return cls(
            pk=1,
            alternative_couriers=["BlueDart", "DTDC", "Xpressbees", "India Post", "Shiprocket Manual"],
        )


class ShippingZone(models.Model):
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField(blank=True)
    flat_rate = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("150.00"), validators=[MinValueValidator(0)]
    )
    free_shipping_threshold = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("1499.00"), validators=[MinValueValidator(0)]
    )
    per_kg_rate = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00"), validators=[MinValueValidator(0)]
    )
    estimated_days_min = models.PositiveIntegerField(default=2)
    estimated_days_max = models.PositiveIntegerField(default=5)
    cod_available = models.BooleanField(default=False)
    is_default = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "name"]

    def __str__(self):
        return self.name


class PincodeRule(models.Model):
    pincode = models.CharField(max_length=10, unique=True, db_index=True)
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    zone = models.ForeignKey(ShippingZone, on_delete=models.SET_NULL, null=True, blank=True, related_name="pincodes")
    is_serviceable = models.BooleanField(default=True)
    shipping_charge_override = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)]
    )
    cod_available = models.BooleanField(default=False)
    estimated_days_min = models.PositiveIntegerField(null=True, blank=True)
    estimated_days_max = models.PositiveIntegerField(null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["pincode"]

    def __str__(self):
        return f"{self.pincode} ({self.city or 'India'})"


class Shipment(models.Model):
    PROVIDER_CHOICES = [
        ("MANUAL_DIRECT_COURIER", "Manual Direct Courier"),
        ("MANUAL_SHIPROCKET", "Manual Shiprocket"),
        ("SHIPROCKET", "Automated Shiprocket API"),
        ("MANUAL", "Manual Courier"),
    ]
    STATUS_CHOICES = [
        ("AWAITING_SHIPMENT", "Awaiting Shipment"),
        ("PACKED", "Packed"),
        ("SHIPPED", "Shipped"),
        ("IN_TRANSIT", "In Transit"),
        ("DELIVERED", "Delivered"),
        ("FAILED_DELIVERY", "Failed Delivery"),
        ("RETURNED", "Returned"),
        ("CANCELLED", "Cancelled"),
    ]

    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="shipment")
    provider = models.CharField(max_length=32, choices=PROVIDER_CHOICES, default="MANUAL_DIRECT_COURIER", db_index=True)
    shipment_status = models.CharField(max_length=30, choices=STATUS_CHOICES, default="AWAITING_SHIPMENT", db_index=True)
    courier_name = models.CharField(max_length=120, blank=True, default="Delhivery")
    courier_company_id = models.IntegerField(null=True, blank=True)
    tracking_number = models.CharField(max_length=120, blank=True, db_index=True)
    tracking_url = models.URLField(blank=True)
    shiprocket_order_id = models.CharField(max_length=80, blank=True, db_index=True)
    shiprocket_shipment_id = models.CharField(max_length=80, blank=True, db_index=True)
    awb_code = models.CharField(max_length=80, blank=True, db_index=True)
    shipping_charge_actual = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    weight_grams = models.PositiveIntegerField(default=850)
    length_cm = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("30.00"))
    breadth_cm = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("25.00"))
    height_cm = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("12.00"))
    shipment_date = models.DateField(null=True, blank=True)
    label_url = models.URLField(blank=True)
    label_file = models.FileField(
        storage=get_private_storage,
        upload_to=randomized_upload_path("shipping_labels"),
        null=True,
        blank=True,
    )
    pickup_scheduled_at = models.DateTimeField(null=True, blank=True)
    shiprocket_status = models.CharField(max_length=80, blank=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    error_message = models.TextField(blank=True)
    estimated_delivery_date = models.DateField(null=True, blank=True)
    dispatched_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Shipment ({self.provider}) for {self.order.order_number}"
