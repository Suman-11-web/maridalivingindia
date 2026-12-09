from decimal import Decimal
import re
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from apps.inventory.services import reconcile_and_commit_order_reservations
from apps.orders.models import Order, OrderStatusHistory
from apps.payments.models import Payment, PaymentAudit, PaymentSubmission, RefundRecord

UTR_PATTERN = re.compile(r"^[A-Za-z0-9\-_]{8,40}$")


@transaction.atomic
def submit_upi_payment_proof(order: Order, utr_number: str, payer_vpa: str = "", screenshot=None, customer_note: str = "") -> PaymentSubmission:
    """
    Records a customer's manual UPI UTR + optional screenshot and moves payment to
    PAYMENT_UNDER_REVIEW. Never marks an order PAID automatically.
    """
    payment = Payment.objects.select_for_update().get(order=order)
    if payment.method != "UPI_QR":
        raise ValueError("UTR submission is only applicable to UPI orders.")
    if payment.status in ("PAID", "REFUNDED"):
        raise ValueError("Payment has already been verified for this order.")
    if order.fulfilment_status == "CANCELLED":
        raise ValueError("Cannot submit payment for a cancelled order.")

    clean_utr = (utr_number or "").strip().upper()
    if not UTR_PATTERN.match(clean_utr):
        raise ValueError("Please enter a valid 8–40 character alphanumeric UTR / transaction reference number.")

    # Prevent reuse of any already-approved UTR across all orders
    if Payment.objects.filter(approved_utr=clean_utr).exclude(pk=payment.pk).exists():
        raise ValueError("This UTR / transaction reference has already been used for another verified order.")

    submission = PaymentSubmission.objects.create(
        payment=payment,
        utr_number=clean_utr,
        payer_vpa=(payer_vpa or "").strip()[:120],
        screenshot=screenshot,
        customer_note=(customer_note or "").strip()[:255],
    )

    prev = payment.status
    payment.status = "PAYMENT_UNDER_REVIEW"
    payment.rejection_reason = ""
    payment.save(update_fields=["status", "rejection_reason", "updated_at"])

    order.payment_status = "PAYMENT_UNDER_REVIEW"
    order.save(update_fields=["payment_status", "updated_at"])

    PaymentAudit.objects.create(
        payment=payment,
        action="SUBMITTED",
        previous_status=prev,
        new_status="PAYMENT_UNDER_REVIEW",
        utr_reference=clean_utr,
        notes=customer_note or "Customer submitted UPI UTR for manual bank verification.",
    )
    OrderStatusHistory.objects.create(
        order=order,
        previous_status=prev,
        new_status="PAYMENT_UNDER_REVIEW",
        category="PAYMENT",
        note=f"UTR {clean_utr} submitted by customer for review.",
    )
    def _on_utr_commit():
        from apps.notifications.services import notify_utr_submitted
        notify_utr_submitted(order, submission)
    transaction.on_commit(_on_utr_commit)
    return submission


@transaction.atomic
def approve_upi_payment(payment: Payment, actor, received_amount: Decimal, verified_utr: str, notes: str = "") -> Payment:
    payment = Payment.objects.select_for_update().select_related("order").get(pk=payment.pk)
    order = Order.objects.select_for_update().get(pk=payment.order_id)
    if payment.method != "UPI_QR":
        raise ValueError("Only UPI payments can be approved via UPI verification.")
    if order.fulfilment_status == "CANCELLED":
        raise ValueError("Cannot approve payment for a cancelled order.")
    if payment.status in ("PAID", "REFUNDED", "PARTIALLY_REFUNDED"):
        raise ValueError(f"Payment cannot be approved from {payment.status} status.")

    clean_utr = (verified_utr or "").strip().upper()
    if not UTR_PATTERN.match(clean_utr):
        raise ValueError("A valid verified bank UTR is required to approve payment.")
    if Payment.objects.filter(approved_utr=clean_utr).exclude(pk=payment.pk).exists():
        raise ValueError("This UTR is already approved on another order and cannot be reused.")

    if received_amount < payment.expected_amount:
        raise ValueError(
            f"Received amount (₹{received_amount}) is less than expected order amount (₹{payment.expected_amount})."
        )

    reconcile_and_commit_order_reservations(order, actor=actor)

    prev = payment.status
    payment.status = "PAID"
    payment.approved_utr = clean_utr
    payment.verified_amount = received_amount
    payment.verified_by = actor
    payment.verified_at = timezone.now()
    payment.rejection_reason = ""
    payment.save()

    order.payment_status = "PAID"
    if order.fulfilment_status == "PENDING_CONFIRMATION":
        order.fulfilment_status = "CONFIRMED"
    order.save(update_fields=["payment_status", "fulfilment_status", "updated_at"])

    PaymentAudit.objects.create(
        payment=payment,
        action="APPROVED",
        previous_status=prev,
        new_status="PAID",
        utr_reference=clean_utr,
        received_amount=received_amount,
        notes=notes or "Bank transfer verified and approved by staff.",
        actor=actor,
        actor_email=getattr(actor, "email", ""),
    )
    OrderStatusHistory.objects.create(
        order=order,
        previous_status=prev,
        new_status="PAID",
        category="PAYMENT",
        note=f"Approved by {actor.email} (UTR: {clean_utr}, Amount: ₹{received_amount}).",
        changed_by=actor,
    )
    def _on_approve_commit():
        from apps.notifications.services import notify_customer_order_event
        notify_customer_order_event(order, "CUSTOMER_PAYMENT_VERIFIED")
        notify_customer_order_event(order, "CUSTOMER_ORDER_CONFIRMED")
    transaction.on_commit(_on_approve_commit)
    return payment


@transaction.atomic
def reject_upi_payment(payment: Payment, actor, reason: str) -> Payment:
    payment = Payment.objects.select_for_update().select_related("order").get(pk=payment.pk)
    if payment.status == "PAID":
        raise ValueError("Cannot reject an already verified payment. Record a refund instead.")
    if not (reason or "").strip():
        raise ValueError("Please provide a clear rejection reason for the customer.")

    prev = payment.status
    payment.status = "PAYMENT_REJECTED"
    payment.rejection_reason = reason.strip()
    payment.save(update_fields=["status", "rejection_reason", "updated_at"])

    order = payment.order
    order.payment_status = "PAYMENT_REJECTED"
    order.save(update_fields=["payment_status", "updated_at"])

    PaymentAudit.objects.create(
        payment=payment,
        action="REJECTED",
        previous_status=prev,
        new_status="PAYMENT_REJECTED",
        notes=reason.strip(),
        actor=actor,
        actor_email=getattr(actor, "email", ""),
    )
    OrderStatusHistory.objects.create(
        order=order,
        previous_status=prev,
        new_status="PAYMENT_REJECTED",
        category="PAYMENT",
        note=f"Payment rejected: {reason.strip()}",
        changed_by=actor,
    )
    rejection_note = reason.strip()
    def _on_reject_commit():
        from apps.notifications.services import notify_customer_order_event
        notify_customer_order_event(
            order,
            "CUSTOMER_PAYMENT_REJECTED",
            dedupe_suffix=str(int(timezone.now().timestamp() // 60)),
            extra={"reason": rejection_note},
        )
    transaction.on_commit(_on_reject_commit)
    return payment


@transaction.atomic
def record_cod_collection(payment: Payment, actor, collected_amount: Decimal, notes: str = "") -> Payment:
    payment = Payment.objects.select_for_update().select_related("order").get(pk=payment.pk)
    order = Order.objects.select_for_update().get(pk=payment.order_id)
    if payment.method != "COD":
        raise ValueError("COD collection applies only to Cash on Delivery orders.")
    if order.fulfilment_status == "CANCELLED":
        raise ValueError("Cannot record COD collection for a cancelled order.")
    if payment.status in ("COD_COLLECTED", "REFUNDED", "PARTIALLY_REFUNDED"):
        raise ValueError(f"COD collection cannot be recorded from {payment.status} status.")
    if collected_amount < payment.expected_amount:
        raise ValueError(f"Collected amount (₹{collected_amount}) is less than order total (₹{payment.expected_amount}).")

    reconcile_and_commit_order_reservations(order, actor=actor)

    prev = payment.status
    payment.status = "COD_COLLECTED"
    payment.verified_amount = collected_amount
    payment.cod_collected_by = actor
    payment.cod_collected_at = timezone.now()
    payment.save()

    order.payment_status = "COD_COLLECTED"
    order.save(update_fields=["payment_status", "updated_at"])

    PaymentAudit.objects.create(
        payment=payment,
        action="COD_COLLECTED",
        previous_status=prev,
        new_status="COD_COLLECTED",
        received_amount=collected_amount,
        notes=notes or "COD cash collection confirmed.",
        actor=actor,
        actor_email=getattr(actor, "email", ""),
    )
    OrderStatusHistory.objects.create(
        order=order,
        previous_status=prev,
        new_status="COD_COLLECTED",
        category="PAYMENT",
        note=f"COD collected (₹{collected_amount}) recorded by {actor.email}.",
        changed_by=actor,
    )
    return payment


@transaction.atomic
def record_manual_refund(order: Order, actor, amount: Decimal, refund_reference: str, reason: str) -> RefundRecord:
    order = Order.objects.select_for_update().get(pk=order.pk)
    payment = Payment.objects.select_for_update().get(order=order)
    if payment.status not in ("PAID", "COD_COLLECTED", "PARTIALLY_REFUNDED"):
        raise ValueError("Refunds can only be recorded for orders with confirmed payment.")
    paid_basis = payment.verified_amount if payment.verified_amount > 0 else payment.expected_amount
    already_refunded = payment.refunds.aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
    remaining_refundable = paid_basis - already_refunded
    if amount <= 0 or amount > remaining_refundable:
        raise ValueError(
            f"Refund amount must be positive and cannot exceed remaining refundable balance (₹{remaining_refundable})."
        )
    if not (refund_reference or "").strip():
        raise ValueError("A manual bank/UPI refund transaction reference is required.")

    refund = RefundRecord.objects.create(
        order=order,
        payment=payment,
        amount=amount,
        refund_reference=refund_reference.strip(),
        reason=reason.strip(),
        refunded_by=actor,
    )
    new_total_refunded = already_refunded + amount
    next_status = "REFUNDED" if new_total_refunded >= paid_basis else "PARTIALLY_REFUNDED"
    prev = payment.status
    payment.status = next_status
    payment.save(update_fields=["status", "updated_at"])

    order.payment_status = next_status
    order.save(update_fields=["payment_status", "updated_at"])

    PaymentAudit.objects.create(
        payment=payment,
        action="REFUNDED",
        previous_status=prev,
        new_status=next_status,
        utr_reference=refund_reference.strip(),
        received_amount=-amount,
        notes=f"Manual refund ₹{amount} (Cumulative: ₹{new_total_refunded}/₹{paid_basis}): {reason.strip()}",
        actor=actor,
        actor_email=getattr(actor, "email", ""),
    )
    OrderStatusHistory.objects.create(
        order=order,
        previous_status=prev,
        new_status=next_status,
        category="PAYMENT",
        note=f"Manual refund ₹{amount} (Ref: {refund_reference.strip()}, Total refunded: ₹{new_total_refunded}) recorded by {actor.email}.",
        changed_by=actor,
    )
    return refund
