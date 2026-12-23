"""
Reliable, PythonAnywhere-compatible email delivery service for Mrida Living India.

- Strictly locks outbound SMTP to trusted provider preset (`smtp.gmail.com`, port `587`, `use_tls=True`).
- Enforces a 10-second socket timeout so customer enquiries & orders never hang.
- Uses Django's configured test email backend (`locmem` / `dummy`) during automated tests so no real
  emails are ever sent in CI/local test runs.
- Persists every outbound attempt in `EmailNotificationLog` with unique `dedupe_key` duplicate
  prevention and sanitized error classification (never leaking credentials or raw SMTP secrets).
"""
import logging
import smtplib
import socket
from email.utils import formataddr
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import EmailMultiAlternatives, get_connection
from django.core.mail.backends.smtp import EmailBackend as DjangoSMTPEmailBackend
from django.core.validators import validate_email
from django.db import IntegrityError
from django.utils import timezone
from apps.notifications.crypto import CredentialEncryptionError, decrypt_secret
from apps.notifications.models import EmailNotificationLog, EmailNotificationSettings
from apps.notifications.templates_builder import (
    build_contact_enquiry_email,
    build_corporate_enquiry_email,
    build_customer_feedback_email,
    build_customer_order_email,
    build_low_stock_email,
    build_merchant_order_email,
    build_test_email,
    build_wedding_enquiry_email,
)

logger = logging.getLogger(__name__)

# Trusted provider presets only (prevents SSRF / arbitrary SMTP relay connections)
TRUSTED_SMTP_PROVIDERS = {
    "GMAIL_SMTP": {
        "host": "smtp.gmail.com",
        "port": 587,
        "use_tls": True,
        "timeout": 10,
    },
}


def _safe_email(addr: str) -> str:
    candidate = (addr or "").strip()
    if not candidate:
        return ""
    try:
        validate_email(candidate)
        return candidate
    except ValidationError:
        return ""


def _classify_delivery_exception(exc: Exception) -> tuple[str, str]:
    """Maps SMTP/network errors to safe status codes and sanitized human-readable messages."""
    if isinstance(exc, CredentialEncryptionError):
        return (
            "DELIVERY_FAILED",
            "Saved SMTP App Password could not be decrypted. Check EMAIL_CREDENTIALS_ENCRYPTION_KEY or re-save the App Password.",
        )
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return (
            "AUTH_FAILED",
            "Authentication failed. Verify your Gmail address and 16-character Gmail App Password.",
        )
    if isinstance(exc, (socket.timeout, TimeoutError)):
        return (
            "TIMEOUT",
            "Connection timed out while contacting smtp.gmail.com:587.",
        )
    if isinstance(exc, (smtplib.SMTPConnectError, socket.gaierror, ConnectionError, OSError)):
        return (
            "DELIVERY_FAILED",
            "Could not connect to Gmail SMTP (smtp.gmail.com:587). Check outbound SMTP access on your host.",
        )
    if isinstance(exc, smtplib.SMTPException):
        return (
            "DELIVERY_FAILED",
            "SMTP server rejected the delivery attempt. Verify sender and recipient addresses.",
        )
    return (
        "DELIVERY_FAILED",
        "Delivery attempt failed due to an unexpected mail transport error.",
    )


def _get_mail_connection(cfg: EmailNotificationSettings):
    """
    Returns Django's test/locmem backend when configured in tests; otherwise constructs
    a hardened Gmail SMTP connection locked to trusted host/port/TLS/timeout.
    """
    configured_backend = getattr(settings, "EMAIL_BACKEND", "")
    if configured_backend.endswith(("locmem.EmailBackend", "dummy.EmailBackend", "console.EmailBackend")):
        return get_connection(backend=configured_backend)

    preset = TRUSTED_SMTP_PROVIDERS.get(cfg.smtp_provider)
    if not preset:
        raise ValueError("Unsupported SMTP provider configuration.")
    if not cfg.sender_email or not cfg.has_app_password:
        raise ValueError("Sender Gmail address and App Password must be configured before sending.")

    app_password = decrypt_secret(cfg.encrypted_app_password)
    return DjangoSMTPEmailBackend(
        host=preset["host"],
        port=preset["port"],
        username=cfg.sender_email.strip(),
        password=app_password,
        use_tls=preset["use_tls"],
        use_ssl=False,
        timeout=preset["timeout"],
        fail_silently=False,
    )


def _deliver_log_entry(
    log_entry: EmailNotificationLog,
    cfg: EmailNotificationSettings,
    recipients: list[str],
    html_body: str,
    text_body: str,
) -> tuple[bool, str, str]:
    """
    Attempts delivery for a persisted EmailNotificationLog record.
    Never raises — always updates log status and returns (ok, status_code, message).
    """
    now = timezone.now()
    log_entry.attempt_count += 1
    log_entry.last_attempted_at = now

    if not cfg.sender_email or not cfg.has_app_password:
        log_entry.status = "FAILED"
        log_entry.sanitized_error = "SMTP sender email or App Password is not configured."
        log_entry.save(update_fields=["attempt_count", "last_attempted_at", "status", "sanitized_error", "updated_at"])
        return False, "NOT_CONFIGURED", log_entry.sanitized_error

    if not recipients:
        log_entry.status = "FAILED"
        log_entry.sanitized_error = "No valid notification recipient email is configured."
        log_entry.save(update_fields=["attempt_count", "last_attempted_at", "status", "sanitized_error", "updated_at"])
        return False, "DELIVERY_FAILED", log_entry.sanitized_error

    try:
        connection = _get_mail_connection(cfg)
        from_header = formataddr((cfg.sender_name or "Mrida Living India", cfg.sender_email.strip()))
        reply_to_list = [log_entry.reply_to] if _safe_email(log_entry.reply_to) else []
        msg = EmailMultiAlternatives(
            subject=log_entry.subject,
            body=text_body,
            from_email=from_header,
            to=recipients,
            reply_to=reply_to_list,
            connection=connection,
        )
        msg.attach_alternative(html_body, "text/html")
        sent_count = msg.send(fail_silently=False)
        if sent_count and sent_count > 0:
            log_entry.status = "SENT"
            log_entry.sent_at = timezone.now()
            log_entry.sanitized_error = ""
            log_entry.save(
                update_fields=["attempt_count", "last_attempted_at", "status", "sent_at", "sanitized_error", "updated_at"]
            )
            return (
                True,
                "TEST_ACCEPTED",
                "Accepted by SMTP server. Note: SMTP acceptance does not guarantee inbox placement.",
            )
        log_entry.status = "FAILED"
        log_entry.sanitized_error = "SMTP server did not accept the message."
        log_entry.save(update_fields=["attempt_count", "last_attempted_at", "status", "sanitized_error", "updated_at"])
        return False, "DELIVERY_FAILED", log_entry.sanitized_error
    except Exception as exc:
        code, safe_msg = _classify_delivery_exception(exc)
        logger.warning(
            "Email delivery failed for log #%s (%s): %s [%s]",
            log_entry.id,
            log_entry.notification_type,
            code,
            type(exc).__name__,
        )
        log_entry.status = "FAILED"
        log_entry.sanitized_error = safe_msg[:255]
        log_entry.save(update_fields=["attempt_count", "last_attempted_at", "status", "sanitized_error", "updated_at"])
        return False, code, safe_msg


def _dispatch_notification(
    *,
    notification_type: str,
    audience: str,
    dedupe_key: str | None,
    reference_code: str,
    recipients: list[str],
    subject: str,
    reply_to: str,
    html_body: str,
    text_body: str,
    context_snapshot: dict,
    cfg: EmailNotificationSettings,
) -> EmailNotificationLog | None:
    """Creates a deduped EmailNotificationLog record and attempts safe delivery."""
    clean_recipients = [r for r in recipients if _safe_email(r)]
    recipient_display = ", ".join(clean_recipients)[:255] if clean_recipients else "Unconfigured"

    if dedupe_key:
        existing = EmailNotificationLog.objects.filter(dedupe_key=dedupe_key).first()
        if existing:
            return existing

    try:
        log_entry = EmailNotificationLog.objects.create(
            notification_type=notification_type,
            audience=audience,
            dedupe_key=dedupe_key,
            reference_code=reference_code[:80],
            recipient_email=recipient_display,
            subject=subject[:240],
            reply_to=_safe_email(reply_to),
            status="PENDING",
            context_snapshot=context_snapshot,
        )
    except IntegrityError:
        # Concurrent duplicate request already logged this dedupe_key
        return EmailNotificationLog.objects.filter(dedupe_key=dedupe_key).first()

    _deliver_log_entry(log_entry, cfg, clean_recipients, html_body, text_body)
    return log_entry


# ---------------------------------------------------------------------------
# Enquiry Notification Dispatchers (never raise on SMTP failure)
# ---------------------------------------------------------------------------

def notify_wedding_enquiry(enquiry) -> EmailNotificationLog | None:
    try:
        cfg = EmailNotificationSettings.get_solo()
        if not cfg.enabled or not cfg.notify_wedding_enquiries:
            return None
        ref, subject, html_body, text_body = build_wedding_enquiry_email(enquiry)
        return _dispatch_notification(
            notification_type="WEDDING_ENQUIRY",
            audience="MERCHANT",
            dedupe_key=f"wedding_enquiry:{enquiry.id}",
            reference_code=ref,
            recipients=cfg.get_business_recipients(),
            subject=subject,
            reply_to=_safe_email(enquiry.email) or cfg.reply_to_email,
            html_body=html_body,
            text_body=text_body,
            context_snapshot={"entity_type": "wedding_enquiry", "entity_id": enquiry.id},
            cfg=cfg,
        )
    except Exception:
        logger.exception("Unexpected error dispatching wedding enquiry notification #%s", getattr(enquiry, "id", "?"))
        return None


def notify_corporate_enquiry(enquiry) -> EmailNotificationLog | None:
    try:
        cfg = EmailNotificationSettings.get_solo()
        is_event = getattr(enquiry, "gifting_segment", "CORPORATE") == "EVENT_HOSPITALITY"
        if not cfg.enabled:
            return None
        if is_event and not cfg.notify_event_hospitality_enquiries:
            return None
        if not is_event and not cfg.notify_corporate_enquiries:
            return None
        ref, subject, html_body, text_body = build_corporate_enquiry_email(enquiry)
        notif_type = "EVENT_HOSPITALITY_ENQUIRY" if is_event else "CORPORATE_ENQUIRY"
        return _dispatch_notification(
            notification_type=notif_type,
            audience="MERCHANT",
            dedupe_key=f"corporate_enquiry:{enquiry.id}",
            reference_code=ref,
            recipients=cfg.get_business_recipients(),
            subject=subject,
            reply_to=_safe_email(enquiry.email) or cfg.reply_to_email,
            html_body=html_body,
            text_body=text_body,
            context_snapshot={"entity_type": "corporate_enquiry", "entity_id": enquiry.id},
            cfg=cfg,
        )
    except Exception:
        logger.exception("Unexpected error dispatching corporate enquiry notification #%s", getattr(enquiry, "id", "?"))
        return None


def notify_contact_enquiry(enquiry) -> EmailNotificationLog | None:
    try:
        cfg = EmailNotificationSettings.get_solo()
        if not cfg.enabled or not cfg.notify_contact_enquiries:
            return None
        ref, subject, html_body, text_body = build_contact_enquiry_email(enquiry)
        return _dispatch_notification(
            notification_type="CONTACT_ENQUIRY",
            audience="MERCHANT",
            dedupe_key=f"contact_enquiry:{enquiry.id}",
            reference_code=ref,
            recipients=cfg.get_business_recipients(),
            subject=subject,
            reply_to=_safe_email(enquiry.email) or cfg.reply_to_email,
            html_body=html_body,
            text_body=text_body,
            context_snapshot={"entity_type": "contact_enquiry", "entity_id": enquiry.id},
            cfg=cfg,
        )
    except Exception:
        logger.exception("Unexpected error dispatching contact enquiry notification #%s", getattr(enquiry, "id", "?"))
        return None


def notify_customer_feedback(feedback) -> EmailNotificationLog | None:
    try:
        cfg = EmailNotificationSettings.get_solo()
        if not cfg.enabled or not cfg.notify_customer_feedback:
            return None
        ref, subject, html_body, text_body = build_customer_feedback_email(feedback)
        return _dispatch_notification(
            notification_type="CUSTOMER_FEEDBACK",
            audience="MERCHANT",
            dedupe_key=f"customer_feedback:{feedback.id}",
            reference_code=ref,
            recipients=cfg.get_business_recipients(),
            subject=subject,
            reply_to=cfg.reply_to_email,
            html_body=html_body,
            text_body=text_body,
            context_snapshot={"entity_type": "customer_feedback", "entity_id": feedback.id},
            cfg=cfg,
        )
    except Exception:
        logger.exception("Unexpected error dispatching customer feedback notification #%s", getattr(feedback, "id", "?"))
        return None


# ---------------------------------------------------------------------------
# Optional Order, Payment, Shipping & Inventory Dispatchers (all off by default)
# ---------------------------------------------------------------------------

def notify_new_order(order) -> EmailNotificationLog | None:
    try:
        cfg = EmailNotificationSettings.get_solo()
        if not cfg.enabled or not cfg.notify_merchant_new_order:
            return None
        subject, html_body, text_body = build_merchant_order_email(order, "MERCHANT_NEW_ORDER")
        return _dispatch_notification(
            notification_type="MERCHANT_NEW_ORDER",
            audience="MERCHANT",
            dedupe_key=f"merchant_new_order:{order.order_number}",
            reference_code=order.order_number,
            recipients=cfg.get_business_recipients(),
            subject=subject,
            reply_to=_safe_email(order.customer_email) or cfg.reply_to_email,
            html_body=html_body,
            text_body=text_body,
            context_snapshot={"entity_type": "order", "entity_id": order.id, "event": "MERCHANT_NEW_ORDER"},
            cfg=cfg,
        )
    except Exception:
        logger.exception("Unexpected error dispatching new order notification %s", getattr(order, "order_number", "?"))
        return None


def notify_utr_submitted(order, submission) -> EmailNotificationLog | None:
    try:
        cfg = EmailNotificationSettings.get_solo()
        if not cfg.enabled or not cfg.notify_merchant_utr_submitted:
            return None
        subject, html_body, text_body = build_merchant_order_email(
            order, "MERCHANT_UTR_SUBMITTED", extra={"utr_number": submission.utr_number}
        )
        return _dispatch_notification(
            notification_type="MERCHANT_UTR_SUBMITTED",
            audience="MERCHANT",
            dedupe_key=f"merchant_utr_submitted:{submission.id}",
            reference_code=order.order_number,
            recipients=cfg.get_business_recipients(),
            subject=subject,
            reply_to=cfg.reply_to_email,
            html_body=html_body,
            text_body=text_body,
            context_snapshot={
                "entity_type": "order",
                "entity_id": order.id,
                "event": "MERCHANT_UTR_SUBMITTED",
                "extra": {"utr_number": submission.utr_number},
            },
            cfg=cfg,
        )
    except Exception:
        logger.exception("Unexpected error dispatching UTR notification for %s", getattr(order, "order_number", "?"))
        return None


def notify_low_stock_products(order) -> None:
    try:
        cfg = EmailNotificationSettings.get_solo()
        if not cfg.enabled or not cfg.notify_merchant_low_stock:
            return
        for item in order.items.select_related("product").all():
            prod = item.product
            if prod and prod.stock_quantity <= prod.low_stock_threshold:
                day_bucket = timezone.localdate().isoformat()
                subject, html_body, text_body = build_low_stock_email(
                    prod.title, prod.sku, prod.stock_quantity, prod.low_stock_threshold
                )
                _dispatch_notification(
                    notification_type="MERCHANT_LOW_STOCK",
                    audience="MERCHANT",
                    dedupe_key=f"low_stock:{prod.id}:{day_bucket}",
                    reference_code=prod.sku,
                    recipients=cfg.get_business_recipients(),
                    subject=subject,
                    reply_to=cfg.reply_to_email,
                    html_body=html_body,
                    text_body=text_body,
                    context_snapshot={"entity_type": "product_low_stock", "entity_id": prod.id},
                    cfg=cfg,
                )
    except Exception:
        logger.exception("Unexpected error checking low-stock alerts for %s", getattr(order, "order_number", "?"))


def notify_customer_order_event(order, event_type: str, dedupe_suffix: str = "", extra: dict | None = None) -> EmailNotificationLog | None:
    toggle_map = {
        "CUSTOMER_ORDER_CONFIRMED": "notify_customer_order_confirmed",
        "CUSTOMER_PAYMENT_VERIFIED": "notify_customer_payment_verified",
        "CUSTOMER_PAYMENT_REJECTED": "notify_customer_payment_rejected",
        "CUSTOMER_SHIPMENT_DISPATCHED": "notify_customer_shipment_dispatched",
        "CUSTOMER_TRACKING_UPDATED": "notify_customer_tracking_updated",
        "CUSTOMER_ORDER_DELIVERED": "notify_customer_order_delivered",
    }
    try:
        cfg = EmailNotificationSettings.get_solo()
        toggle_attr = toggle_map.get(event_type)
        if not cfg.enabled or not toggle_attr or not getattr(cfg, toggle_attr, False):
            return None
        customer_email = _safe_email(order.customer_email)
        if not customer_email:
            return None
        subject, html_body, text_body = build_customer_order_email(order, event_type, extra=extra)
        dedupe = f"{event_type.lower()}:{order.order_number}"
        if dedupe_suffix:
            dedupe = f"{dedupe}:{dedupe_suffix}"
        return _dispatch_notification(
            notification_type=event_type,
            audience="CUSTOMER",
            dedupe_key=dedupe,
            reference_code=order.order_number,
            recipients=[customer_email],
            subject=subject,
            reply_to=cfg.reply_to_email or cfg.sender_email,
            html_body=html_body,
            text_body=text_body,
            context_snapshot={
                "entity_type": "order",
                "entity_id": order.id,
                "event": event_type,
                "extra": extra or {},
            },
            cfg=cfg,
        )
    except Exception:
        logger.exception("Unexpected error dispatching customer event %s for %s", event_type, getattr(order, "order_number", "?"))
        return None


# ---------------------------------------------------------------------------
# Test Email & Controlled Manual Retry
# ---------------------------------------------------------------------------

def send_admin_test_email(actor, override_recipient: str = "") -> tuple[bool, str, str, EmailNotificationLog]:
    cfg = EmailNotificationSettings.get_solo()
    target = _safe_email(override_recipient) if override_recipient else ""
    recipients = [target] if target else cfg.get_business_recipients()

    if not cfg.sender_email or not cfg.has_app_password:
        cfg.last_test_status = "NOT_CONFIGURED"
        cfg.last_test_message = "Configure your sender Gmail address and Gmail App Password before testing."
        cfg.last_test_at = timezone.now()
        cfg.save(update_fields=["last_test_status", "last_test_message", "last_test_at", "updated_at"])
        log_entry = EmailNotificationLog.objects.create(
            notification_type="TEST_EMAIL",
            audience="ADMIN_TEST",
            reference_code="TEST",
            recipient_email=", ".join(recipients)[:255] or "Unconfigured",
            subject="Mrida Living India — Test Email Configuration Verification",
            reply_to=cfg.reply_to_email,
            status="FAILED",
            attempt_count=1,
            last_attempted_at=timezone.now(),
            sanitized_error=cfg.last_test_message,
        )
        return False, "NOT_CONFIGURED", cfg.last_test_message, log_entry

    subject, html_body, text_body = build_test_email(
        ", ".join(recipients) or "Unconfigured", getattr(actor, "email", "")
    )
    log_entry = EmailNotificationLog.objects.create(
        notification_type="TEST_EMAIL",
        audience="ADMIN_TEST",
        reference_code="TEST",
        recipient_email=", ".join(recipients)[:255] or "Unconfigured",
        subject=subject,
        reply_to=cfg.reply_to_email or cfg.sender_email,
        status="PENDING",
        max_attempts=1,
        context_snapshot={"entity_type": "test_email"},
    )
    ok, status_code, message = _deliver_log_entry(log_entry, cfg, recipients, html_body, text_body)
    cfg.last_test_status = status_code
    cfg.last_test_message = message[:255]
    cfg.last_test_at = timezone.now()
    cfg.save(update_fields=["last_test_status", "last_test_message", "last_test_at", "updated_at"])
    return ok, status_code, message, log_entry


def retry_notification_log(log_entry: EmailNotificationLog) -> tuple[bool, str, str]:
    """Re-renders the notification from fresh DB state and attempts controlled redelivery."""
    if log_entry.status == "SENT":
        return True, "SENT", "Notification has already been delivered."
    if log_entry.attempt_count >= 5:
        return False, "MAX_RETRIES_EXCEEDED", "Maximum retry attempts (5) reached for this notification."

    cfg = EmailNotificationSettings.get_solo()
    snap = log_entry.context_snapshot or {}
    entity_type = snap.get("entity_type")
    entity_id = snap.get("entity_id")

    recipients: list[str] = []
    html_body = ""
    text_body = ""

    if entity_type == "wedding_enquiry":
        from apps.enquiries.models import WeddingEnquiry

        obj = WeddingEnquiry.objects.filter(pk=entity_id).first()
        if not obj:
            return False, "DELIVERY_FAILED", "Related wedding enquiry no longer exists."
        _, _, html_body, text_body = build_wedding_enquiry_email(obj)
        recipients = cfg.get_business_recipients()
    elif entity_type == "corporate_enquiry":
        from apps.enquiries.models import CorporateEnquiry

        obj = CorporateEnquiry.objects.filter(pk=entity_id).first()
        if not obj:
            return False, "DELIVERY_FAILED", "Related corporate enquiry no longer exists."
        _, _, html_body, text_body = build_corporate_enquiry_email(obj)
        recipients = cfg.get_business_recipients()
    elif entity_type == "contact_enquiry":
        from apps.enquiries.models import ContactEnquiry

        obj = ContactEnquiry.objects.filter(pk=entity_id).first()
        if not obj:
            return False, "DELIVERY_FAILED", "Related contact enquiry no longer exists."
        _, _, html_body, text_body = build_contact_enquiry_email(obj)
        recipients = cfg.get_business_recipients()
    elif entity_type == "customer_feedback":
        from apps.enquiries.models import CustomerFeedback

        obj = CustomerFeedback.objects.filter(pk=entity_id).first()
        if not obj:
            return False, "DELIVERY_FAILED", "Related customer feedback no longer exists."
        _, _, html_body, text_body = build_customer_feedback_email(obj)
        recipients = cfg.get_business_recipients()
    elif entity_type == "order":
        from apps.orders.models import Order

        obj = Order.objects.filter(pk=entity_id).first()
        if not obj:
            return False, "DELIVERY_FAILED", "Related order no longer exists."
        event = snap.get("event") or log_entry.notification_type
        extra = snap.get("extra") or {}
        if log_entry.audience == "CUSTOMER":
            _, html_body, text_body = build_customer_order_email(obj, event, extra=extra)
            recipients = [_safe_email(obj.customer_email)]
        else:
            _, html_body, text_body = build_merchant_order_email(obj, event, extra=extra)
            recipients = cfg.get_business_recipients()
    elif entity_type == "product_low_stock":
        from apps.catalogue.models import Product

        prod = Product.objects.filter(pk=entity_id).first()
        if not prod:
            return False, "DELIVERY_FAILED", "Related product no longer exists."
        _, html_body, text_body = build_low_stock_email(
            prod.title, prod.sku, prod.stock_quantity, prod.low_stock_threshold
        )
        recipients = cfg.get_business_recipients()
    else:
        return False, "DELIVERY_FAILED", "This notification type cannot be retried automatically."

    recipients = [r for r in recipients if _safe_email(r)]
    return _deliver_log_entry(log_entry, cfg, recipients, html_body, text_body)
