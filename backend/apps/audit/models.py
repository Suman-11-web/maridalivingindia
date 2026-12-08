from django.conf import settings
from django.db import models


class AdminActivityLog(models.Model):
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_logs",
    )
    actor_email = models.EmailField(blank=True)
    action = models.CharField(max_length=120, db_index=True)
    entity_type = models.CharField(max_length=80, db_index=True)
    entity_id = models.CharField(max_length=64, blank=True)
    summary = models.CharField(max_length=255)
    metadata = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.action} ({self.entity_type}:{self.entity_id})"


def log_admin_action(request, action: str, entity_type: str, entity_id: str, summary: str, metadata=None):
    user = getattr(request, "user", None)
    actor = user if (user and user.is_authenticated) else None
    ip = None
    if request:
        xff = request.META.get("HTTP_X_FORWARDED_FOR")
        ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR")
    AdminActivityLog.objects.create(
        actor=actor,
        actor_email=getattr(actor, "email", "") if actor else "",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        summary=summary[:255],
        metadata=metadata or {},
        ip_address=ip,
    )
