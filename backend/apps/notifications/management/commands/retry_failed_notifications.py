"""
PythonAnywhere-compatible management command to retry pending/failed email notifications
without requiring Celery, Redis, or always-on background workers.

Usage (or PythonAnywhere Scheduled Task):
    python manage.py retry_failed_notifications --limit 20
"""
from django.core.management.base import BaseCommand
from apps.notifications.models import EmailNotificationLog
from apps.notifications.services import retry_notification_log


class Command(BaseCommand):
    help = "Retry pending or failed email notifications (up to max_attempts)."

    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=20, help="Maximum notifications to retry per run.")

    def handle(self, *args, **options):
        limit = max(1, min(int(options["limit"]), 100))
        qs = (
            EmailNotificationLog.objects.filter(status__in=["PENDING", "FAILED"])
            .exclude(notification_type="TEST_EMAIL")
            .order_by("created_at")[:limit]
        )
        attempted = 0
        succeeded = 0
        failed = 0
        for log_entry in qs:
            if log_entry.attempt_count >= log_entry.max_attempts:
                continue
            attempted += 1
            ok, code, msg = retry_notification_log(log_entry)
            if ok:
                succeeded += 1
                self.stdout.write(f"  SENT #{log_entry.id} ({log_entry.notification_type} · {log_entry.reference_code})")
            else:
                failed += 1
                self.stdout.write(
                    f"  FAILED #{log_entry.id} ({log_entry.notification_type} · {log_entry.reference_code}): {code} — {msg}"
                )
        self.stdout.write(
            f"[retry_failed_notifications] Done: attempted={attempted}, sent={succeeded}, failed={failed}"
        )
