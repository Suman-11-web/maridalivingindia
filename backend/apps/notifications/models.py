from django.conf import settings
from django.db import models


class EmailNotificationSettings(models.Model):
    """
    Singleton configuration for Mrida Living India email notifications.
    SMTP host/port/TLS are locked to trusted provider presets (Gmail SMTP)
    to prevent arbitrary outbound SSRF/relay connections.
    """

    PROVIDER_CHOICES = [
        ("GMAIL_SMTP", "Gmail SMTP (smtp.gmail.com · Port 587 · TLS)"),
    ]

    TEST_STATUS_CHOICES = [
        ("NOT_CONFIGURED", "Not configured"),
        ("CONFIGURATION_SAVED", "Configuration saved"),
        ("TEST_ACCEPTED", "Test email accepted by SMTP server"),
        ("AUTH_FAILED", "Authentication failed"),
        ("TIMEOUT", "Connection timeout"),
        ("DELIVERY_FAILED", "Delivery attempt failed"),
    ]

    enabled = models.BooleanField(default=False)
    smtp_provider = models.CharField(
        max_length=40,
        choices=PROVIDER_CHOICES,
        default="GMAIL_SMTP",
    )
    sender_name = models.CharField(max_length=120, default="Mrida Living India")
    sender_email = models.EmailField(blank=True, default="")
    encrypted_app_password = models.TextField(blank=True, default="")
    app_password_updated_at = models.DateTimeField(null=True, blank=True)

    recipient_email = models.EmailField(default="mridaliving11@gmail.com")
    additional_recipients = models.TextField(
        blank=True,
        default="",
        help_text="Optional comma or newline separated additional business recipient emails.",
    )
    reply_to_email = models.EmailField(blank=True, default="mridaliving11@gmail.com")

    # Customer enquiry notifications (Merchant alerts)
    notify_wedding_enquiries = models.BooleanField(default=True)
    notify_corporate_enquiries = models.BooleanField(default=True)
    notify_event_hospitality_enquiries = models.BooleanField(default=True)
    notify_contact_enquiries = models.BooleanField(default=True)
    notify_customer_feedback = models.BooleanField(default=True)

    # Optional merchant order & inventory notifications (disabled by default)
    notify_merchant_new_order = models.BooleanField(default=False)
    notify_merchant_utr_submitted = models.BooleanField(default=False)
    notify_merchant_low_stock = models.BooleanField(default=False)

    # Optional customer-facing order & shipping emails (disabled by default)
    notify_customer_order_confirmed = models.BooleanField(default=False)
    notify_customer_payment_verified = models.BooleanField(default=False)
    notify_customer_payment_rejected = models.BooleanField(default=False)
    notify_customer_shipment_dispatched = models.BooleanField(default=False)
    notify_customer_tracking_updated = models.BooleanField(default=False)
    notify_customer_order_delivered = models.BooleanField(default=False)

    last_test_status = models.CharField(
        max_length=40,
        choices=TEST_STATUS_CHOICES,
        default="NOT_CONFIGURED",
    )
    last_test_message = models.CharField(max_length=255, blank=True, default="")
    last_test_at = models.DateTimeField(null=True, blank=True)

    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="email_settings_updates",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Email & Notification Settings"
        verbose_name_plural = "Email & Notification Settings"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    @property
    def has_app_password(self) -> bool:
        return bool((self.encrypted_app_password or "").strip())

    def get_business_recipients(self) -> list[str]:
        recipients: list[str] = []
        if self.recipient_email:
            recipients.append(self.recipient_email.strip().lower())
        if self.additional_recipients:
            for chunk in self.additional_recipients.replace("\n", ",").split(","):
                addr = chunk.strip().lower()
                if addr and addr not in recipients:
                    recipients.append(addr)
        return recipients

    def __str__(self):
        return f"EmailNotificationSettings (enabled={self.enabled}, sender={self.sender_email or 'unset'})"


class EmailNotificationLog(models.Model):
    """
    Persistent delivery record for every outbound notification attempt.
    Supports duplicate prevention via unique `dedupe_key`, controlled retries,
    and sanitized error visibility without duplicating customer PII.
    """

    NOTIFICATION_TYPES = [
        ("WEDDING_ENQUIRY", "Wedding Bulk Enquiry"),
        ("CORPORATE_ENQUIRY", "Corporate Bulk Enquiry"),
        ("EVENT_HOSPITALITY_ENQUIRY", "Event & Hospitality Enquiry"),
        ("CONTACT_ENQUIRY", "General Contact Enquiry"),
        ("CUSTOMER_FEEDBACK", "Customer Feedback"),
        ("MERCHANT_NEW_ORDER", "Merchant · New Order"),
        ("MERCHANT_UTR_SUBMITTED", "Merchant · UTR Submitted"),
        ("MERCHANT_LOW_STOCK", "Merchant · Low Stock Alert"),
        ("CUSTOMER_ORDER_CONFIRMED", "Customer · Order Confirmed"),
        ("CUSTOMER_PAYMENT_VERIFIED", "Customer · Payment Verified"),
        ("CUSTOMER_PAYMENT_REJECTED", "Customer · Payment Rejected"),
        ("CUSTOMER_SHIPMENT_DISPATCHED", "Customer · Shipment Dispatched"),
        ("CUSTOMER_TRACKING_UPDATED", "Customer · Tracking Updated"),
        ("CUSTOMER_ORDER_DELIVERED", "Customer · Order Delivered"),
        ("TEST_EMAIL", "Admin Test Email"),
    ]

    AUDIENCE_CHOICES = [
        ("MERCHANT", "Merchant"),
        ("CUSTOMER", "Customer"),
        ("ADMIN_TEST", "Admin Test"),
    ]

    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("SENT", "Sent"),
        ("FAILED", "Failed"),
    ]

    notification_type = models.CharField(max_length=50, choices=NOTIFICATION_TYPES, db_index=True)
    audience = models.CharField(max_length=20, choices=AUDIENCE_CHOICES, default="MERCHANT", db_index=True)
    dedupe_key = models.CharField(max_length=160, unique=True, null=True, blank=True)
    reference_code = models.CharField(max_length=80, blank=True, default="", db_index=True)
    recipient_email = models.CharField(max_length=255)
    subject = models.CharField(max_length=240)
    reply_to = models.EmailField(blank=True, default="")

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING", db_index=True)
    attempt_count = models.PositiveIntegerField(default=0)
    max_attempts = models.PositiveIntegerField(default=3)
    last_attempted_at = models.DateTimeField(null=True, blank=True, db_index=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    sanitized_error = models.CharField(max_length=255, blank=True, default="")

    # Stores ONLY minimal entity lookup keys (e.g. {"entity_type": "wedding_enquiry", "entity_id": 5})
    # so retries re-render fresh content from DB without duplicating customer PII in logs.
    context_snapshot = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["notification_type", "status"]),
        ]

    def __str__(self):
        return f"[{self.status}] {self.notification_type} -> {self.recipient_email} ({self.reference_code})"
