from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from apps.core_utils import get_private_storage, randomized_upload_path, validate_uploaded_image


def private_payment_proof_upload(instance, filename):
    return randomized_upload_path("payment_proofs")(instance, filename)


class PaymentSettings(models.Model):
    merchant_upi_id = models.CharField(max_length=120, blank=True, default="")
    merchant_display_name = models.CharField(max_length=140, default="Mrida Living India")
    static_qr_image = models.ImageField(
        upload_to=randomized_upload_path("upi_qr"),
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    static_qr_fallback_url = models.CharField(max_length=300, blank=True)
    payment_instructions = models.TextField(
        default=(
            "1. Scan the official Mrida Living India UPI QR code or tap 'Pay via UPI App'.\n"
            "2. Complete payment for the exact order amount.\n"
            "3. Enter the 12-digit UTR / transaction reference number below and optionally upload a screenshot.\n"
            "4. Our team manually verifies every transfer against our bank statement before confirming your order."
        )
    )
    upi_enabled = models.BooleanField(default=True)
    payment_expiry_minutes = models.PositiveIntegerField(default=30)

    cod_enabled = models.BooleanField(default=False)
    cod_charge = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("99.00"), validators=[MinValueValidator(0)]
    )
    cod_min_order_value = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("500.00"), validators=[MinValueValidator(0)]
    )
    cod_max_order_value = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("15000.00"), validators=[MinValueValidator(0)]
    )
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Payment(models.Model):
    STATUS_CHOICES = [
        ("PAYMENT_PENDING", "Payment Pending"),
        ("PAYMENT_UNDER_REVIEW", "Payment Under Review"),
        ("PAID", "Paid"),
        ("PAYMENT_REJECTED", "Payment Rejected"),
        ("COD_PENDING", "COD Pending Collection"),
        ("COD_COLLECTED", "COD Collected"),
        ("REFUNDED", "Refunded"),
    ]
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="payment")
    method = models.CharField(max_length=20)
    expected_amount = models.DecimalField(max_digits=12, decimal_places=2)
    verified_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default="PAYMENT_PENDING", db_index=True)
    approved_utr = models.CharField(max_length=100, unique=True, null=True, blank=True, db_index=True)
    rejection_reason = models.TextField(blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="verified_payments"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    cod_collected_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="cod_collections"
    )
    cod_collected_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Payment {self.order.order_number} ({self.status})"


class PaymentSubmission(models.Model):
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="submissions")
    utr_number = models.CharField(max_length=100, db_index=True)
    payer_vpa = models.CharField(max_length=120, blank=True)
    screenshot = models.FileField(
        storage=get_private_storage,
        upload_to=private_payment_proof_upload,
        validators=[validate_uploaded_image],
        null=True,
        blank=True,
    )
    customer_note = models.CharField(max_length=255, blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-submitted_at"]


class PaymentAudit(models.Model):
    """Immutable audit trail for every payment verification, approval, rejection, COD collection, or refund."""
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="audit_records")
    action = models.CharField(max_length=40)  # SUBMITTED, APPROVED, REJECTED, COD_COLLECTED, REFUNDED
    previous_status = models.CharField(max_length=30, blank=True)
    new_status = models.CharField(max_length=30)
    utr_reference = models.CharField(max_length=100, blank=True)
    received_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    notes = models.TextField(blank=True)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    actor_email = models.EmailField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class RefundRecord(models.Model):
    order = models.ForeignKey("orders.Order", on_delete=models.CASCADE, related_name="refunds")
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="refunds")
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    refund_reference = models.CharField(max_length=120)
    reason = models.TextField()
    refunded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    refunded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-refunded_at"]
