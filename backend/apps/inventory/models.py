from django.conf import settings
from django.db import models
from django.utils import timezone


class InventoryMovement(models.Model):
    MOVEMENT_CHOICES = [
        ("RESTOCK", "Restock"),
        ("ADJUSTMENT", "Manual Adjustment"),
        ("RESERVE", "Order Reservation"),
        ("RELEASE", "Reservation Released"),
        ("DEDUCT", "Order Fulfilled / Paid"),
        ("RETURN", "Order Returned"),
    ]
    product = models.ForeignKey(
        "catalogue.Product", on_delete=models.CASCADE, related_name="inventory_movements", null=True, blank=True
    )
    variant = models.ForeignKey(
        "catalogue.ProductVariant", on_delete=models.CASCADE, related_name="inventory_movements", null=True, blank=True
    )
    hamper_component = models.ForeignKey(
        "hampers.HamperComponent", on_delete=models.CASCADE, related_name="inventory_movements", null=True, blank=True
    )
    movement_type = models.CharField(max_length=20, choices=MOVEMENT_CHOICES, db_index=True)
    quantity_delta = models.IntegerField()
    reference = models.CharField(max_length=120, blank=True)
    note = models.CharField(max_length=255, blank=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class StockReservation(models.Model):
    STATUS_CHOICES = [
        ("ACTIVE", "Active"),
        ("COMMITTED", "Committed"),
        ("RELEASED", "Released"),
        ("EXPIRED", "Expired"),
    ]
    order = models.ForeignKey("orders.Order", on_delete=models.CASCADE, related_name="stock_reservations")
    product = models.ForeignKey(
        "catalogue.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="reservations"
    )
    variant = models.ForeignKey(
        "catalogue.ProductVariant", on_delete=models.CASCADE, null=True, blank=True, related_name="reservations"
    )
    hamper_component = models.ForeignKey(
        "hampers.HamperComponent", on_delete=models.CASCADE, null=True, blank=True, related_name="reservations"
    )
    quantity = models.PositiveIntegerField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="ACTIVE", db_index=True)
    expires_at = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def is_expired(self) -> bool:
        return self.status == "ACTIVE" and timezone.now() >= self.expires_at
