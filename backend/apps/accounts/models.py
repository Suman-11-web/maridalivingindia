from django.contrib.auth.models import AbstractUser
from django.db import models


class StaffRole(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=80, unique=True)
    description = models.TextField(blank=True)
    can_manage_catalogue = models.BooleanField(default=False)
    can_manage_orders = models.BooleanField(default=False)
    can_verify_payments = models.BooleanField(default=False)
    can_manage_customers = models.BooleanField(default=False)
    can_manage_cms = models.BooleanField(default=False)
    can_manage_settings = models.BooleanField(default=False)
    can_view_reports = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class AdminUser(AbstractUser):
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20, blank=True)
    role = models.ForeignKey(
        StaffRole,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="staff_members",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def has_capability(self, capability: str) -> bool:
        if not self.is_authenticated or not self.is_active:
            return False
        if self.is_superuser:
            return True
        if not self.is_staff:
            return False
        if not self.role:
            return False
        return bool(getattr(self.role, capability, False))

    def __str__(self):
        return self.email or self.username
