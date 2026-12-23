from decimal import Decimal
from django.db import models


class CorporateEnquiry(models.Model):
    STATUS_CHOICES = [
        ("NEW", "New"),
        ("CONTACTED", "Contacted"),
        ("QUOTATION_SENT", "Quotation Sent"),
        ("NEGOTIATION", "Negotiation"),
        ("CONFIRMED", "Confirmed"),
        ("COMPLETED", "Completed"),
        ("CANCELLED", "Cancelled"),
        ("CLOSED", "Closed"),
    ]
    SEGMENT_CHOICES = [
        ("CORPORATE", "Corporate Gifting"),
        ("WEDDING", "Wedding Gifting"),
        ("EVENT_HOSPITALITY", "Event & Hospitality Gifting"),
    ]
    gifting_segment = models.CharField(max_length=30, choices=SEGMENT_CHOICES, default="CORPORATE", db_index=True)
    customer_name = models.CharField(max_length=160)
    company_name = models.CharField(max_length=180)
    email = models.EmailField()
    phone = models.CharField(max_length=25)
    selected_collection = models.CharField(max_length=180, blank=True, default="")
    required_quantity = models.PositiveIntegerField()
    budget_per_hamper = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    estimated_budget = models.CharField(max_length=120, blank=True, default="")
    required_delivery_date = models.DateField(null=True, blank=True)
    gifting_occasion = models.CharField(max_length=140, blank=True, default="Corporate Gifting")
    custom_branding_requirements = models.TextField(blank=True)
    logo_customization_requirements = models.TextField(blank=True, default="")
    packaging_preferences = models.CharField(max_length=180, blank=True, default="")
    preferred_color_theme = models.CharField(max_length=140, blank=True, default="")
    additional_message = models.TextField(blank=True)

    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default="NEW", db_index=True)
    admin_notes = models.TextField(blank=True)
    quotation_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    quotation_reference = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def estimated_total_budget(self):
        if self.budget_per_hamper is not None and self.required_quantity:
            return (Decimal(self.budget_per_hamper) * Decimal(self.required_quantity)).quantize(Decimal("0.01"))
        return None

    def __str__(self):
        return f"{self.company_name} — {self.customer_name} ({self.required_quantity} units)"


class WeddingEnquiry(models.Model):
    STATUS_CHOICES = CorporateEnquiry.STATUS_CHOICES
    SEGMENT_CHOICES = CorporateEnquiry.SEGMENT_CHOICES
    gifting_segment = models.CharField(max_length=30, choices=SEGMENT_CHOICES, default="WEDDING", db_index=True)
    customer_name = models.CharField(max_length=160)
    couple_or_family_name = models.CharField(max_length=180, blank=True)
    email = models.EmailField()
    phone = models.CharField(max_length=25)
    selected_collection = models.CharField(max_length=180, blank=True, default="")
    event_type = models.CharField(max_length=140, default="Wedding Hampers")
    event_date = models.DateField(null=True, blank=True)
    required_delivery_date = models.DateField(null=True, blank=True)
    event_city = models.CharField(max_length=120, blank=True, default="")
    required_quantity = models.PositiveIntegerField()
    budget_per_hamper = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    estimated_budget = models.CharField(max_length=120, blank=True, default="")
    preferred_color_theme = models.CharField(max_length=140, blank=True, default="")
    packaging_preferences = models.CharField(max_length=180, blank=True, default="")
    greeting_card_requirements = models.CharField(max_length=220, blank=True, default="")
    customisation_preferences = models.TextField(blank=True)
    additional_message = models.TextField(blank=True)

    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default="NEW", db_index=True)
    admin_notes = models.TextField(blank=True)
    quotation_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    quotation_reference = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def estimated_total_budget(self):
        if self.budget_per_hamper is not None and self.required_quantity:
            return (Decimal(self.budget_per_hamper) * Decimal(self.required_quantity)).quantize(Decimal("0.01"))
        return None

    def __str__(self):
        return f"Wedding Enquiry — {self.customer_name} ({self.required_quantity} hampers)"


class ContactEnquiry(models.Model):
    STATUS_CHOICES = [
        ("NEW", "New"),
        ("REPLIED", "Replied"),
        ("RESOLVED", "Resolved"),
    ]
    full_name = models.CharField(max_length=160)
    email = models.EmailField()
    phone = models.CharField(max_length=25, blank=True)
    subject = models.CharField(max_length=200)
    message = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="NEW", db_index=True)
    admin_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class CustomerFeedback(models.Model):
    CATEGORY_CHOICES = [
        ("PRODUCT", "Product"),
        ("WEBSITE", "Website"),
        ("DELIVERY", "Delivery"),
        ("CUSTOMER_SERVICE", "Customer Service"),
        ("OTHER", "Other"),
    ]

    customer_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=25, blank=True, default="")
    rating = models.PositiveSmallIntegerField(db_index=True)
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, default="PRODUCT", db_index=True)
    message = models.TextField()
    is_public = models.BooleanField(default=False, db_index=True)
    submission_hash = models.CharField(max_length=64, db_index=True, blank=True, default="")
    ip_hash = models.CharField(max_length=64, db_index=True, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.customer_name} — {self.rating}★ ({self.get_category_display()})"
