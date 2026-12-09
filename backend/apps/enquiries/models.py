from django.db import models


class CorporateEnquiry(models.Model):
    STATUS_CHOICES = [
        ("NEW", "New"),
        ("CONTACTED", "Contacted"),
        ("QUOTATION_SENT", "Quotation Sent"),
        ("NEGOTIATION", "Negotiation"),
        ("CONFIRMED", "Confirmed"),
        ("CLOSED", "Closed"),
    ]
    customer_name = models.CharField(max_length=160)
    company_name = models.CharField(max_length=180)
    email = models.EmailField()
    phone = models.CharField(max_length=25)
    selected_collection = models.CharField(max_length=180, blank=True, default="")
    required_quantity = models.PositiveIntegerField()
    estimated_budget = models.CharField(max_length=120)
    required_delivery_date = models.DateField(null=True, blank=True)
    gifting_occasion = models.CharField(max_length=140)
    custom_branding_requirements = models.TextField(blank=True)
    additional_message = models.TextField(blank=True)

    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default="NEW", db_index=True)
    admin_notes = models.TextField(blank=True)
    quotation_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    quotation_reference = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.company_name} — {self.customer_name} ({self.required_quantity} units)"


class WeddingEnquiry(models.Model):
    STATUS_CHOICES = CorporateEnquiry.STATUS_CHOICES
    customer_name = models.CharField(max_length=160)
    couple_or_family_name = models.CharField(max_length=180, blank=True)
    email = models.EmailField()
    phone = models.CharField(max_length=25)
    selected_collection = models.CharField(max_length=180, blank=True, default="")
    event_type = models.CharField(max_length=140, default="Wedding Hampers")
    event_date = models.DateField(null=True, blank=True)
    event_city = models.CharField(max_length=120, blank=True, default="")
    required_quantity = models.PositiveIntegerField()
    estimated_budget = models.CharField(max_length=120)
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
