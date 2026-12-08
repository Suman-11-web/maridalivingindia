from decimal import Decimal
from django.core.validators import MinValueValidator
from django.db import models
from apps.core_utils import randomized_upload_path, validate_uploaded_image


class HamperBoxSize(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=130, unique=True)
    description = models.TextField(blank=True)
    base_price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(0)]
    )
    min_items = models.PositiveIntegerField(default=2)
    max_items = models.PositiveIntegerField(default=8)
    dimensions_label = models.CharField(max_length=100, blank=True)
    image = models.ImageField(
        upload_to=randomized_upload_path("hamper_boxes"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    image_static_url = models.CharField(max_length=300, blank=True)
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["display_order", "base_price"]

    def __str__(self):
        return f"{self.name} (₹{self.base_price})"


class HamperComponent(models.Model):
    CATEGORY_CHOICES = [
        ("CANDLES", "Candles"),
        ("CHOCOLATES", "Chocolates"),
        ("DRY_FRUITS", "Dry Fruits"),
        ("ACCESSORIES", "Accessories"),
        ("SELF_CARE", "Self-Care Products"),
        ("DECORATIVE", "Decorative Products"),
        ("GIFT_ITEMS", "Gift Items"),
    ]
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=170, unique=True)
    sku = models.CharField(max_length=80, unique=True)
    component_category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, db_index=True)
    description = models.TextField(blank=True)
    price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))]
    )
    stock_quantity = models.PositiveIntegerField(default=0)
    max_per_hamper = models.PositiveIntegerField(default=3)
    image = models.ImageField(
        upload_to=randomized_upload_path("hamper_components"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    image_static_url = models.CharField(max_length=300, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_demo = models.BooleanField(default=False)
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["component_category", "display_order", "name"]

    def __str__(self):
        return f"{self.name} ({self.get_component_category_display()})"


class HamperConfiguration(models.Model):
    box_size = models.ForeignKey(HamperBoxSize, on_delete=models.PROTECT, related_name="configurations")
    packaging = models.ForeignKey(
        "catalogue.GiftPackaging", on_delete=models.SET_NULL, null=True, blank=True, related_name="hamper_configs"
    )
    ribbon_color = models.CharField(max_length=80, blank=True, default="Champagne Gold Satin")
    wrapping_style = models.CharField(max_length=100, blank=True, default="Signature Olive Linen")
    gift_message = models.TextField(blank=True)
    recipient_name = models.CharField(max_length=140, blank=True)
    box_price_snapshot = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    packaging_price_snapshot = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    components_subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    total_price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Custom Hamper #{self.pk} ({self.box_size.name})"


class HamperConfigurationItem(models.Model):
    configuration = models.ForeignKey(
        HamperConfiguration, on_delete=models.CASCADE, related_name="items"
    )
    component = models.ForeignKey(HamperComponent, on_delete=models.PROTECT)
    component_name_snapshot = models.CharField(max_length=160)
    unit_price_snapshot = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    @property
    def line_total(self) -> Decimal:
        return self.unit_price_snapshot * self.quantity
