from datetime import timedelta
from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from apps.inventory.models import InventoryMovement, StockReservation


@transaction.atomic
def release_expired_reservations() -> int:
    """
    Request-time cleanup of expired stock reservations (PythonAnywhere free-tier friendly:
    requires no Celery/cron worker). Only releases reservations for orders still in
    PAYMENT_PENDING so orders under manual review or paid are never released prematurely.
    """
    now = timezone.now()
    expired_qs = (
        StockReservation.objects.select_for_update()
        .select_related("order", "product", "variant", "hamper_component")
        .filter(status="ACTIVE", expires_at__lte=now, order__payment_status="PAYMENT_PENDING")
    )
    released = 0
    for res in expired_qs:
        _restore_stock_target(res, reason="EXPIRED")
        res.status = "EXPIRED"
        res.save(update_fields=["status", "updated_at"])
        released += 1
    return released


def _restore_stock_target(res: StockReservation, reason: str = "RELEASED", actor=None):
    if res.variant_id:
        res.variant.__class__.objects.filter(pk=res.variant_id).update(
            stock_quantity=F("stock_quantity") + res.quantity
        )
    elif res.product_id:
        res.product.__class__.objects.filter(pk=res.product_id).update(
            stock_quantity=F("stock_quantity") + res.quantity
        )
    elif res.hamper_component_id:
        res.hamper_component.__class__.objects.filter(pk=res.hamper_component_id).update(
            stock_quantity=F("stock_quantity") + res.quantity
        )
    InventoryMovement.objects.create(
        product=res.product,
        variant=res.variant,
        hamper_component=res.hamper_component,
        movement_type="RELEASE",
        quantity_delta=res.quantity,
        reference=res.order.order_number,
        note=f"Stock released ({reason})",
        actor=actor,
    )


@transaction.atomic
def reserve_stock_for_order(order, product=None, variant=None, hamper_component=None, quantity: int = 1):
    ttl = getattr(settings, "STOCK_RESERVATION_TTL_MINUTES", 30)
    expires_at = timezone.now() + timedelta(minutes=ttl)

    if variant is not None:
        locked = variant.__class__.objects.select_for_update().get(pk=variant.pk)
        if locked.stock_quantity < quantity:
            raise ValueError(f"Insufficient stock for {locked.product.title} ({locked.name}). Only {locked.stock_quantity} left.")
        locked.stock_quantity = F("stock_quantity") - quantity
        locked.save(update_fields=["stock_quantity"])
    elif product is not None:
        locked = product.__class__.objects.select_for_update().get(pk=product.pk)
        if locked.stock_quantity < quantity:
            raise ValueError(f"Insufficient stock for {locked.title}. Only {locked.stock_quantity} left.")
        locked.stock_quantity = F("stock_quantity") - quantity
        locked.save(update_fields=["stock_quantity"])
    elif hamper_component is not None:
        locked = hamper_component.__class__.objects.select_for_update().get(pk=hamper_component.pk)
        if locked.stock_quantity < quantity:
            raise ValueError(f"Insufficient stock for hamper item {locked.name}. Only {locked.stock_quantity} left.")
        locked.stock_quantity = F("stock_quantity") - quantity
        locked.save(update_fields=["stock_quantity"])

    reservation = StockReservation.objects.create(
        order=order,
        product=product,
        variant=variant,
        hamper_component=hamper_component,
        quantity=quantity,
        status="ACTIVE",
        expires_at=expires_at,
    )
    InventoryMovement.objects.create(
        product=product,
        variant=variant,
        hamper_component=hamper_component,
        movement_type="RESERVE",
        quantity_delta=-quantity,
        reference=order.order_number,
        note="Reserved during checkout",
    )
    return reservation


@transaction.atomic
def commit_order_reservations(order, actor=None):
    for res in order.stock_reservations.select_for_update().filter(status="ACTIVE"):
        res.status = "COMMITTED"
        res.save(update_fields=["status", "updated_at"])
        InventoryMovement.objects.create(
            product=res.product,
            variant=res.variant,
            hamper_component=res.hamper_component,
            movement_type="DEDUCT",
            quantity_delta=0,
            reference=order.order_number,
            note="Reservation committed upon payment/confirmation",
            actor=actor,
        )


@transaction.atomic
def release_order_reservations(order, reason: str = "CANCELLED", actor=None):
    for res in order.stock_reservations.select_for_update().filter(status__in=["ACTIVE", "COMMITTED"]):
        _restore_stock_target(res, reason=reason, actor=actor)
        res.status = "RELEASED"
        res.save(update_fields=["status", "updated_at"])
