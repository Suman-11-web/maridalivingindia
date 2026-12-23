from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from apps.accounts.permissions import IsAdminStaff, capability_permission
from apps.audit.models import log_admin_action
from apps.notifications.crypto import (
    CredentialEncryptionError,
    encrypt_secret,
    is_encryption_key_explicitly_configured,
)
from apps.notifications.models import EmailNotificationLog, EmailNotificationSettings
from apps.notifications.services import (
    TRUSTED_SMTP_PROVIDERS,
    retry_notification_log,
    send_admin_test_email,
)


class IsSuperAdmin(IsAdminStaff):
    """Restricts sensitive SMTP credential configuration strictly to Super Administrators."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        user = request.user
        if user.is_superuser:
            return True
        return bool(user.role and user.role.slug == "super-admin" and user.has_capability("can_manage_settings"))


def _validate_email_list(raw: str) -> str:
    if not raw or not raw.strip():
        return ""
    cleaned: list[str] = []
    for chunk in raw.replace("\n", ",").split(","):
        addr = chunk.strip()
        if not addr:
            continue
        try:
            validate_email(addr)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(f"Invalid email address: {addr}") from exc
        if addr.lower() not in [c.lower() for c in cleaned]:
            cleaned.append(addr.lower())
    if len(cleaned) > 10:
        raise serializers.ValidationError("You may configure at most 10 additional recipient email addresses.")
    return ", ".join(cleaned)


class EmailNotificationSettingsReadSerializer(serializers.ModelSerializer):
    """
    Strictly read-only representation of email settings.
    NEVER exposes `encrypted_app_password` or plaintext passwords.
    """

    has_app_password = serializers.SerializerMethodField()
    encryption_key_configured = serializers.SerializerMethodField()
    smtp_host = serializers.SerializerMethodField()
    smtp_port = serializers.SerializerMethodField()
    smtp_use_tls = serializers.SerializerMethodField()

    class Meta:
        model = EmailNotificationSettings
        fields = [
            "enabled",
            "smtp_provider",
            "smtp_host",
            "smtp_port",
            "smtp_use_tls",
            "sender_name",
            "sender_email",
            "has_app_password",
            "app_password_updated_at",
            "encryption_key_configured",
            "recipient_email",
            "additional_recipients",
            "reply_to_email",
            "notify_wedding_enquiries",
            "notify_corporate_enquiries",
            "notify_event_hospitality_enquiries",
            "notify_contact_enquiries",
            "notify_customer_feedback",
            "notify_merchant_new_order",
            "notify_merchant_utr_submitted",
            "notify_merchant_low_stock",
            "notify_customer_order_confirmed",
            "notify_customer_payment_verified",
            "notify_customer_payment_rejected",
            "notify_customer_shipment_dispatched",
            "notify_customer_tracking_updated",
            "notify_customer_order_delivered",
            "last_test_status",
            "last_test_message",
            "last_test_at",
            "updated_at",
        ]

    def get_has_app_password(self, obj) -> bool:
        return obj.has_app_password

    def get_encryption_key_configured(self, obj) -> bool:
        return is_encryption_key_explicitly_configured()

    def get_smtp_host(self, obj) -> str:
        return TRUSTED_SMTP_PROVIDERS.get(obj.smtp_provider, {}).get("host", "smtp.gmail.com")

    def get_smtp_port(self, obj) -> int:
        return TRUSTED_SMTP_PROVIDERS.get(obj.smtp_provider, {}).get("port", 587)

    def get_smtp_use_tls(self, obj) -> bool:
        return TRUSTED_SMTP_PROVIDERS.get(obj.smtp_provider, {}).get("use_tls", True)


class EmailNotificationSettingsUpdateSerializer(serializers.ModelSerializer):
    app_password = serializers.CharField(
        write_only=True, required=False, allow_blank=True, max_length=128
    )
    remove_app_password = serializers.BooleanField(write_only=True, required=False, default=False)
    current_admin_password = serializers.CharField(
        write_only=True, required=False, allow_blank=True, max_length=128
    )

    class Meta:
        model = EmailNotificationSettings
        fields = [
            "enabled",
            "smtp_provider",
            "sender_name",
            "sender_email",
            "app_password",
            "remove_app_password",
            "current_admin_password",
            "recipient_email",
            "additional_recipients",
            "reply_to_email",
            "notify_wedding_enquiries",
            "notify_corporate_enquiries",
            "notify_event_hospitality_enquiries",
            "notify_contact_enquiries",
            "notify_customer_feedback",
            "notify_merchant_new_order",
            "notify_merchant_utr_submitted",
            "notify_merchant_low_stock",
            "notify_customer_order_confirmed",
            "notify_customer_payment_verified",
            "notify_customer_payment_rejected",
            "notify_customer_shipment_dispatched",
            "notify_customer_tracking_updated",
            "notify_customer_order_delivered",
        ]

    def validate_smtp_provider(self, value: str) -> str:
        if value not in TRUSTED_SMTP_PROVIDERS:
            raise serializers.ValidationError("Only trusted SMTP providers (Gmail SMTP) are permitted.")
        return value

    def validate_additional_recipients(self, value: str) -> str:
        return _validate_email_list(value)

    def validate_app_password(self, value: str) -> str:
        if not value:
            return ""
        # Gmail App Passwords are 16 chars (often copied with spaces like "abcd efgh ijkl mnop")
        compact = "".join(value.split())
        if len(compact) < 8:
            raise serializers.ValidationError(
                "Please enter a valid Gmail App Password (16 characters generated in Google Account Security)."
            )
        return compact


class EmailNotificationLogSerializer(serializers.ModelSerializer):
    notification_type_label = serializers.CharField(source="get_notification_type_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    can_retry = serializers.SerializerMethodField()

    class Meta:
        model = EmailNotificationLog
        fields = [
            "id",
            "notification_type",
            "notification_type_label",
            "audience",
            "reference_code",
            "recipient_email",
            "subject",
            "status",
            "status_label",
            "attempt_count",
            "max_attempts",
            "last_attempted_at",
            "sent_at",
            "sanitized_error",
            "can_retry",
            "created_at",
        ]

    def get_can_retry(self, obj) -> bool:
        return obj.status in ("FAILED", "PENDING") and obj.attempt_count < 5 and obj.notification_type != "TEST_EMAIL"


class AdminEmailSettingsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        cfg = EmailNotificationSettings.get_solo()
        return Response(EmailNotificationSettingsReadSerializer(cfg).data)

    def patch(self, request):
        cfg = EmailNotificationSettings.get_solo()
        ser = EmailNotificationSettingsUpdateSerializer(cfg, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)

        new_app_password = data.pop("app_password", "")
        remove_app_password = data.pop("remove_app_password", False)
        current_admin_password = data.pop("current_admin_password", "")

        # Determine whether sensitive credential or recipient fields are being changed
        sensitive_change = False
        if new_app_password or remove_app_password:
            sensitive_change = True
        for field in ("sender_email", "recipient_email", "additional_recipients"):
            if field in data and (data[field] or "").strip().lower() != (getattr(cfg, field) or "").strip().lower():
                sensitive_change = True

        if sensitive_change:
            if not current_admin_password:
                return Response(
                    {
                        "success": False,
                        "message": "Please enter your current Admin password to confirm sensitive email credential or recipient changes.",
                        "errors": {"current_admin_password": ["Admin password reauthentication is required."]},
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not request.user.check_password(current_admin_password):
                return Response(
                    {
                        "success": False,
                        "message": "Admin password verification failed. No changes were saved.",
                        "errors": {"current_admin_password": ["Incorrect admin password."]},
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

        # Apply non-secret updates
        changed_fields: list[str] = []
        for attr, val in data.items():
            if getattr(cfg, attr) != val:
                setattr(cfg, attr, val)
                changed_fields.append(attr)

        # Handle password replacement / removal / preservation
        if remove_app_password:
            cfg.encrypted_app_password = ""
            cfg.app_password_updated_at = None
            cfg.last_test_status = "NOT_CONFIGURED"
            cfg.last_test_message = "App Password removed."
            changed_fields.append("app_password_removed")
        elif new_app_password:
            try:
                cfg.encrypted_app_password = encrypt_secret(new_app_password)
            except CredentialEncryptionError as exc:
                return Response(
                    {
                        "success": False,
                        "message": str(exc),
                        "errors": {"app_password": [str(exc)]},
                    },
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )
            cfg.app_password_updated_at = timezone.now()
            cfg.last_test_status = "CONFIGURATION_SAVED"
            cfg.last_test_message = "Configuration saved. Run Send Test Email to verify SMTP connectivity."
            changed_fields.append("app_password_updated")
        elif cfg.sender_email and cfg.has_app_password and cfg.last_test_status == "NOT_CONFIGURED":
            cfg.last_test_status = "CONFIGURATION_SAVED"
            cfg.last_test_message = "Configuration saved. Run Send Test Email to verify SMTP connectivity."

        cfg.updated_by = request.user
        cfg.save()

        # Audit log strictly without secret values
        summary = (
            f"Updated email notification settings ({', '.join(changed_fields) or 'no changes'})"
        )
        log_admin_action(
            request,
            "EMAIL_SETTINGS_UPDATED",
            "EmailNotificationSettings",
            cfg.id,
            summary,
            metadata={"changed_fields": changed_fields, "has_app_password": cfg.has_app_password},
        )
        return Response(EmailNotificationSettingsReadSerializer(cfg).data)


class AdminSendTestEmailView(APIView):
    permission_classes = [IsSuperAdmin]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email_test"

    def post(self, request):
        override_recipient = (request.data.get("recipient_email") or "").strip()
        if override_recipient:
            try:
                validate_email(override_recipient)
            except DjangoValidationError:
                return Response(
                    {"success": False, "message": "Please enter a valid test recipient email address."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        ok, status_code, message, log_entry = send_admin_test_email(
            request.user, override_recipient=override_recipient
        )
        log_admin_action(
            request,
            "EMAIL_TEST_SENT",
            "EmailNotificationLog",
            log_entry.id,
            f"Test email attempt ({status_code}) to {log_entry.recipient_email}",
        )
        return Response(
            {
                "success": ok,
                "status_code": status_code,
                "message": message,
                "log_id": log_entry.id,
                "settings": EmailNotificationSettingsReadSerializer(EmailNotificationSettings.get_solo()).data,
            },
            status=status.HTTP_200_OK if ok else status.HTTP_400_BAD_REQUEST,
        )


class AdminEmailNotificationLogListView(APIView):
    permission_classes = [capability_permission("can_manage_settings")]

    def get(self, request):
        qs = EmailNotificationLog.objects.all()
        status_val = (request.query_params.get("status") or "").strip().upper()
        if status_val in ("PENDING", "SENT", "FAILED"):
            qs = qs.filter(status=status_val)
        notif_type = (request.query_params.get("notification_type") or "").strip().upper()
        if notif_type:
            qs = qs.filter(notification_type=notif_type)
        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(reference_code__icontains=search)
                | Q(recipient_email__icontains=search)
                | Q(subject__icontains=search)
            )
        all_qs = EmailNotificationLog.objects.all()
        counts = {
            "total": all_qs.count(),
            "sent": all_qs.filter(status="SENT").count(),
            "failed": all_qs.filter(status="FAILED").count(),
            "pending": all_qs.filter(status="PENDING").count(),
        }
        rows = EmailNotificationLogSerializer(qs[:100], many=True).data
        return Response({"counts": counts, "results": rows})


class AdminEmailNotificationRetryView(APIView):
    permission_classes = [capability_permission("can_manage_settings")]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email_retry"

    def post(self, request, pk: int):
        log_entry = EmailNotificationLog.objects.filter(pk=pk).first()
        if not log_entry:
            return Response({"success": False, "message": "Notification log entry not found."}, status=404)
        ok, status_code, message = retry_notification_log(log_entry)
        log_admin_action(
            request,
            "EMAIL_NOTIFICATION_RETRIED",
            "EmailNotificationLog",
            log_entry.id,
            f"Manual retry for {log_entry.notification_type} ({log_entry.reference_code}) -> {status_code}",
        )
        return Response(
            {
                "success": ok,
                "status_code": status_code,
                "message": message,
                "log": EmailNotificationLogSerializer(log_entry).data,
            },
            status=status.HTTP_200_OK if ok else status.HTTP_400_BAD_REQUEST,
        )
