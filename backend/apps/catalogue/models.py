from decimal import Decimal
from django.core.validators import MinValueValidator
from django.db import models
from apps.core_utils import randomized_upload_path, validate_uploaded_image


class Category(models.Model):
    name = models.CharField(max_length=140, unique=True)
    slug = models.SlugField(max_length=150, unique=True, db_index=True)
    subtitle = models.CharField(max_length=220, blank=True)
    description = models.TextField(blank=True)
    banner_image = models.ImageField(
        upload_to=randomized_upload_path("categories"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    banner_static_url = models.CharField(max_length=300, blank=True)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    is_featured = models.BooleanField(default=False)
    seo_title = models.CharField(max_length=180, blank=True)
    seo_description = models.CharField(max_length=320, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Categories"
        ordering = ["display_order", "name"]

    def __str__(self):
        return self.name


class Occasion(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=110, unique=True)
    description = models.TextField(blank=True)
    image_static_url = models.CharField(max_length=300, blank=True)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["display_order", "name"]

    def __str__(self):
        return self.name


class GiftPackaging(models.Model):
    name = models.CharField(max_length=140)
    slug = models.SlugField(max_length=150, unique=True)
    description = models.TextField(blank=True)
    price = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00"), validators=[MinValueValidator(0)]
    )
    color_theme = models.CharField(max_length=80, blank=True)
    ribbon_style = models.CharField(max_length=100, blank=True)
    image = models.ImageField(
        upload_to=randomized_upload_path("packaging"),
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
        ordering = ["display_order", "price"]

    def __str__(self):
        return f"{self.name} (+₹{self.price})"


class Product(models.Model):
    title = models.CharField(max_length=220)
    slug = models.SlugField(max_length=240, unique=True, db_index=True)
    sku = models.CharField(max_length=80, unique=True, db_index=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    occasions = models.ManyToManyField(Occasion, blank=True, related_name="products")
    packaging_options = models.ManyToManyField(GiftPackaging, blank=True, related_name="products")
    short_description = models.CharField(max_length=360, blank=True)
    description = models.TextField()
    whats_included = models.JSONField(default=list, blank=True)
    CATALOGUE_SEGMENT_CHOICES = [
        ("STANDARD", "Standard Storefront"),
        ("WEDDING", "Wedding Catalogue"),
        ("CORPORATE", "Corporate Catalogue"),
        ("EVENT_HOSPITALITY", "Event & Hospitality Catalogue"),
    ]
    delivery_info = models.TextField(
        blank=True,
        default="Handcrafted with care in India. Dispatched within 2–4 business days in signature protective packaging.",
    )
    regular_price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(Decimal("0.01"))]
    )
    discount_price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(Decimal("0.01"))]
    )
    is_quotation_only = models.BooleanField(default=False, db_index=True)
    catalogue_segment = models.CharField(
        max_length=20, choices=CATALOGUE_SEGMENT_CHOICES, default="STANDARD", db_index=True
    )
    catalogue_source_key = models.CharField(max_length=120, blank=True, db_index=True)
    stock_quantity = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    weight_grams = models.PositiveIntegerField(default=850, help_text="Package weight in grams for shipping/Shiprocket")
    length_cm = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("30.00"))
    breadth_cm = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("25.00"))
    height_cm = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("12.00"))
    is_active = models.BooleanField(default=True, db_index=True)
    is_archived = models.BooleanField(default=False, db_index=True)
    is_featured = models.BooleanField(default=False, db_index=True)
    is_bestseller = models.BooleanField(default=False, db_index=True)
    is_seasonal = models.BooleanField(default=False, db_index=True)
    is_customizable = models.BooleanField(default=True)
    is_demo = models.BooleanField(default=False)
    popularity_score = models.PositiveIntegerField(default=0)
    seo_title = models.CharField(max_length=180, blank=True)
    seo_description = models.CharField(max_length=320, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_featured", "-popularity_score", "-created_at"]
        indexes = [
            models.Index(fields=["category", "is_active", "is_archived"]),
            models.Index(fields=["is_featured", "is_bestseller"]),
        ]

    @property
    def effective_price(self):
        if self.is_quotation_only or self.regular_price is None:
            return None
        if self.discount_price is not None and self.discount_price < self.regular_price:
            return self.discount_price
        return self.regular_price

    @property
    def discount_percent(self) -> int:
        if self.is_quotation_only or self.regular_price is None:
            return 0
        if self.discount_price is not None and self.discount_price < self.regular_price and self.regular_price > 0:
            return int(round((1 - (self.discount_price / self.regular_price)) * 100))
        return 0

    def __str__(self):
        return self.title


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(
        upload_to=randomized_upload_path("products"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    static_url = models.CharField(max_length=300, blank=True)
    alt_text = models.CharField(max_length=220, blank=True)
    is_featured = models.BooleanField(default=False)
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_featured", "display_order", "id"]

    def __str__(self):
        return f"Image for {self.product.title}"


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    name = models.CharField(max_length=140)
    sku = models.CharField(max_length=80, unique=True)
    size_label = models.CharField(max_length=80, blank=True)
    regular_price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))]
    )
    discount_price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(Decimal("0.01"))]
    )
    stock_quantity = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["regular_price", "name"]

    @property
    def effective_price(self) -> Decimal:
        if self.discount_price is not None and self.discount_price < self.regular_price:
            return self.discount_price
        return self.regular_price

    def __str__(self):
        return f"{self.product.title} — {self.name}"
