from decimal import Decimal
from django.db import models
from apps.core_utils import randomized_upload_path, validate_uploaded_image, validate_uploaded_pdf


class WebsiteSettings(models.Model):
    APPROVED_HEADING_FONTS = [
        ("Cormorant Garamond", "Cormorant Garamond"),
        ("Playfair Display", "Playfair Display"),
    ]
    APPROVED_BODY_FONTS = [
        ("Inter", "Inter"),
        ("DM Sans", "DM Sans"),
    ]

    brand_name = models.CharField(max_length=140, default="Mrida Living India")
    tagline = models.CharField(max_length=220, default="Your Vision, Beautifully Curated.")
    announcement_bar_text = models.CharField(
        max_length=240,
        default="Your Vision, Beautifully Curated. · Bespoke Wedding & Corporate Gifting Hampers",
    )
    announcement_bar_enabled = models.BooleanField(default=True)
    maintenance_mode = models.BooleanField(default=False)
    maintenance_message = models.TextField(
        default="Our atelier is curating new seasonal collections. Please check back shortly."
    )

    logo = models.ImageField(
        upload_to=randomized_upload_path("branding"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    favicon = models.ImageField(
        upload_to=randomized_upload_path("branding"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )

    color_primary_olive = models.CharField(max_length=20, default="#39451F")
    color_deep_forest = models.CharField(max_length=20, default="#252E17")
    color_champagne_gold = models.CharField(max_length=20, default="#C6A46B")
    color_warm_ivory = models.CharField(max_length=20, default="#FAF6ED")
    color_soft_beige = models.CharField(max_length=20, default="#EDE2D2")
    color_muted_sage = models.CharField(max_length=20, default="#929D79")
    color_dark_text = models.CharField(max_length=20, default="#29251F")
    heading_font = models.CharField(max_length=60, choices=APPROVED_HEADING_FONTS, default="Cormorant Garamond")
    body_font = models.CharField(max_length=60, choices=APPROVED_BODY_FONTS, default="Inter")

    contact_email = models.EmailField(blank=True, default="")
    contact_phone = models.CharField(max_length=40, blank=True, default="")
    whatsapp_number = models.CharField(max_length=30, blank=True, default="")
    studio_address = models.TextField(
        blank=True,
        default="Bengaluru, Karnataka, India",
    )
    business_hours = models.CharField(max_length=140, default="Mon – Sat, 10:00 AM – 7:00 PM IST")
    instagram_url = models.URLField(blank=True, default="")
    facebook_url = models.URLField(blank=True, default="")
    linkedin_url = models.URLField(blank=True, default="")
    pinterest_url = models.URLField(blank=True, default="")

    legal_business_name = models.CharField(max_length=180, default="Mrida Living India")
    gst_number = models.CharField(max_length=40, blank=True, default="")
    tax_enabled = models.BooleanField(default=False)
    tax_rate_percent = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("0.00"))
    invoice_footer_note = models.TextField(
        default="Thank you for celebrating with Mrida Living India. This is a computer-generated invoice."
    )

    footer_about = models.TextField(
        default="Luxury gifting atelier crafting bespoke wedding hampers, corporate ensembles, artisanal soy candles, and thoughtful return gifts."
    )
    shipping_info_summary = models.TextField(
        default="Handcrafted to order and dispatched within 2–4 business days in signature protective packaging."
    )
    default_seo_title = models.CharField(
        max_length=180, default="Mrida Living India | Premium Gift Hampers & Personalized Gifting"
    )
    default_seo_description = models.CharField(
        max_length=320,
        default="Discover thoughtfully curated gift hampers, customized wedding return gifts, corporate gifting in Bengaluru, and artisanal candles from Mrida Living India. Pan-India delivery.",
    )
    social_share_image = models.ImageField(
        upload_to=randomized_upload_path("seo"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    google_site_verification = models.CharField(
        max_length=120,
        blank=True,
        default="",
        help_text="Google Search Console HTML meta tag verification token (content value only).",
    )
    show_wedding_catalogue = models.BooleanField(default=True)
    show_corporate_catalogue = models.BooleanField(default=True)
    show_event_hospitality_segment = models.BooleanField(default=False)
    wedding_catalogue_pdf = models.FileField(
        upload_to=randomized_upload_path("catalogues"),
        validators=[validate_uploaded_pdf],
        null=True,
        blank=True,
    )
    corporate_catalogue_pdf = models.FileField(
        upload_to=randomized_upload_path("catalogues"),
        validators=[validate_uploaded_pdf],
        null=True,
        blank=True,
    )
    navigation_links = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Banner(models.Model):
    PLACEMENT_CHOICES = [
        ("HERO", "Homepage Hero"),
        ("HAMPER_PROMO", "Build Your Own Hamper Banner"),
        ("WEDDING_FEATURE", "Wedding Gifting Feature"),
        ("CORPORATE_FEATURE", "Corporate Gifting Feature"),
        ("SEASONAL", "Seasonal Campaign"),
    ]
    title = models.CharField(max_length=180)
    subtitle = models.CharField(max_length=300, blank=True)
    eyebrow = models.CharField(max_length=100, blank=True)
    placement = models.CharField(max_length=30, choices=PLACEMENT_CHOICES, default="HERO", db_index=True)
    desktop_image = models.ImageField(
        upload_to=randomized_upload_path("banners"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    mobile_image = models.ImageField(
        upload_to=randomized_upload_path("banners"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    desktop_static_url = models.CharField(max_length=300, blank=True)
    mobile_static_url = models.CharField(max_length=300, blank=True)
    cta_primary_label = models.CharField(max_length=80, blank=True)
    cta_primary_url = models.CharField(max_length=220, blank=True)
    cta_secondary_label = models.CharField(max_length=80, blank=True)
    cta_secondary_url = models.CharField(max_length=220, blank=True)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["placement", "display_order", "id"]


class HomepageSection(models.Model):
    section_key = models.SlugField(max_length=80, unique=True)
    eyebrow = models.CharField(max_length=100, blank=True)
    heading = models.CharField(max_length=180)
    subheading = models.TextField(blank=True)
    is_visible = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)
    config = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["display_order", "section_key"]


class ContentPage(models.Model):
    slug = models.SlugField(max_length=100, unique=True, db_index=True)
    title = models.CharField(max_length=180)
    subtitle = models.CharField(max_length=280, blank=True)
    sections = models.JSONField(default=list, blank=True)
    is_draft_notice = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)
    seo_title = models.CharField(max_length=180, blank=True)
    seo_description = models.CharField(max_length=320, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["title"]


class Testimonial(models.Model):
    author_name = models.CharField(max_length=120)
    author_role = models.CharField(max_length=140, blank=True)
    occasion = models.CharField(max_length=120, blank=True)
    quote = models.TextField()
    is_sample_placeholder = models.BooleanField(default=True)
    is_visible = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["display_order", "-created_at"]
