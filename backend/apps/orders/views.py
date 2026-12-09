import csv
from decimal import Decimal
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.core_utils import sanitize_csv_cell
from apps.invoices.services import render_invoice_pdf
from apps.orders.models import Order, OrderStatusHistory
from apps.orders.serializers import (
    AdminOrderDetailSerializer,
    GuestCheckoutInputSerializer,
    PublicOrderDetailSerializer,
)
from apps.orders.services import cancel_order, create_guest_order, preview_cart_totals
from apps.payments.services import record_manual_refund
from apps.shipping.models import Shipment


class PublicCartValidateView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            totals = preview_cart_totals(
                request.data.get("items") or [],
                pincode=request.data.get("pincode") or "",
                coupon_code=request.data.get("coupon_code") or "",
                payment_method=(request.data.get("payment_method") or "UPI_QR").upper(),
            )
        except ValueError as exc:
            return Response({"valid": False, "message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            "valid": True,
            "items": [
                {
                    "item_type": l["item_type"],
                    "title": l["title"],
                    "sku": l["sku"],
                    "variant_label": l["variant_label"],
                    "packaging_label": l["packaging_label"],
                    "unit_price": str(l["unit_price"]),
                    "packaging_price": str(l["packaging_price"]),
                    "quantity": l["quantity"],
                    "line_total": str(l["line_total"]),
                    "image_url": l["image_url"],
                }
                for l in totals["cart"]["lines"]
            ],
            "subtotal": str(totals["subtotal"]),
            "discount_amount": str(totals["discount_amount"]),
            "coupon_info": totals["coupon_info"],
            "shipping_charge": str(totals["shipping_charge"]),
            "cod_charge": str(totals["cod_charge"]),
            "tax_amount": str(totals["tax_amount"]),
            "total_amount": str(totals["total_amount"]),
            "shipping_info": {
                k: str(v) if isinstance(v, Decimal) else v
                for k, v in totals["shipping_info"].items()
            },
        })


class PublicGuestCheckoutView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "checkout"

    def post(self, request):
        ser = GuestCheckoutInputSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            order = create_guest_order(ser.validated_data)
        except ValueError as exc:
            return Response({"success": False, "message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(PublicOrderDetailSerializer(order).data, status=status.HTTP_201_CREATED)


class PublicGuestOrderTrackView(APIView):
    """
    Secure guest order lookup: requires the cryptographically random access_token
    (never exposes orders by predictable numeric ID or order_number alone).
    """
    permission_classes = [AllowAny]

    def get(self, request, order_number: str):
        token = (request.query_params.get("token") or "").strip()
        if not token:
            return Response(
                {"message": "Secure order access token is required to view order details."},
                status=status.HTTP_403_FORBIDDEN,
            )
        order = (
            Order.objects.select_related("payment", "shipment")
            .prefetch_related("items__hamper_configuration__items", "status_history", "payment__submissions")
            .filter(order_number=order_number, access_token=token)
            .first()
        )
        if not order:
            return Response({"message": "Order not found or invalid access token."}, status=status.HTTP_404_NOT_FOUND)
        return Response(PublicOrderDetailSerializer(order).data)


class PublicGuestInvoicePDFView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, order_number: str):
        token = (request.query_params.get("token") or "").strip()
        if not token:
            return Response({"message": "Secure order access token is required."}, status=status.HTTP_403_FORBIDDEN)
        order = Order.objects.prefetch_related("items").filter(order_number=order_number, access_token=token).first()
        if not order:
            return Response({"message": "Order not found or invalid access token."}, status=status.HTTP_404_NOT_FOUND)
        pdf_bytes = render_invoice_pdf(order)
        resp = HttpResponse(pdf_bytes, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="Mrida-Invoice-{order.order_number}.pdf"'
        return resp


class AdminOrderViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [capability_permission("can_manage_orders")]
    serializer_class = AdminOrderDetailSerializer

    def get_queryset(self):
        qs = (
            Order.objects.select_related("payment", "shipment", "customer")
            .prefetch_related("items__hamper_configuration__items", "status_history", "payment__submissions", "payment__audit_records", "refunds")
        )
        p = self.request.query_params
        q = (p.get("search") or "").strip()
        if q:
            qs = qs.filter(
                Q(order_number__icontains=q)
                | Q(customer_name__icontains=q)
                | Q(customer_email__icontains=q)
                | Q(customer_phone__icontains=q)
            )
        if p.get("payment_method"):
            qs = qs.filter(payment_method=p["payment_method"])
        if p.get("payment_status"):
            qs = qs.filter(payment_status=p["payment_status"])
        if p.get("fulfilment_status"):
            qs = qs.filter(fulfilment_status=p["fulfilment_status"])
        if p.get("date_from"):
            qs = qs.filter(created_at__date__gte=p["date_from"])
        if p.get("date_to"):
            qs = qs.filter(created_at__date__lte=p["date_to"])
        return qs

    @action(detail=True, methods=["post"], url_path="fulfilment")
    def update_fulfilment(self, request, pk=None):
        order = self.get_object()
        new_status = (request.data.get("fulfilment_status") or "").strip().upper()
        note = (request.data.get("note") or "").strip()
        if not order.can_transition_fulfilment(new_status):
            return Response(
                {"message": f"Invalid fulfilment transition from {order.fulfilment_status} to {new_status}."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if (
            order.payment_method == "UPI_QR"
            and order.payment_status != "PAID"
            and new_status in ("PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED")
        ):
            return Response(
                {"message": "Cannot pack or ship an unverified prepaid UPI order. Verify and approve payment first."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if new_status == "CANCELLED":
            cancel_order(order, actor=request.user, note=note or "Cancelled by admin")
            order = self.get_queryset().get(pk=order.pk)
        else:
            prev = order.fulfilment_status
            order.fulfilment_status = new_status
            if "internal_notes" in request.data:
                order.internal_notes = request.data["internal_notes"]
            order.save(update_fields=["fulfilment_status", "internal_notes", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order,
                previous_status=prev,
                new_status=new_status,
                category="FULFILMENT",
                note=note or f"Updated to {new_status}",
                changed_by=request.user,
            )
            if new_status == "SHIPPED" and hasattr(order, "shipment"):
                order.shipment.dispatched_at = timezone.now()
                order.shipment.save(update_fields=["dispatched_at", "updated_at"])
            if new_status == "DELIVERED" and hasattr(order, "shipment"):
                order.shipment.delivered_at = timezone.now()
                order.shipment.save(update_fields=["delivered_at", "updated_at"])
            from apps.notifications.services import notify_customer_order_event
            if new_status == "CONFIRMED":
                notify_customer_order_event(order, "CUSTOMER_ORDER_CONFIRMED")
            elif new_status == "SHIPPED":
                sh = getattr(order, "shipment", None)
                notify_customer_order_event(
                    order,
                    "CUSTOMER_SHIPMENT_DISPATCHED",
                    extra={
                        "courier_name": getattr(sh, "courier_name", ""),
                        "tracking_number": getattr(sh, "tracking_number", "") or getattr(sh, "awb_code", ""),
                        "tracking_url": getattr(sh, "tracking_url", ""),
                    },
                )
            elif new_status == "DELIVERED":
                notify_customer_order_event(order, "CUSTOMER_ORDER_DELIVERED")
        log_admin_action(request, "ORDER_FULFILMENT_UPDATED", "Order", order.id, f"{order.order_number} -> {new_status}")
        return Response(AdminOrderDetailSerializer(order).data)

    @action(detail=True, methods=["post"], url_path="tracking")
    def update_tracking(self, request, pk=None):
        order = self.get_object()
        shipment, _ = Shipment.objects.get_or_create(order=order)
        for field in ("courier_name", "tracking_number", "tracking_url", "estimated_delivery_date", "notes"):
            if field in request.data:
                setattr(shipment, field, request.data[field] or (None if field == "estimated_delivery_date" else ""))
        shipment.save()
        from apps.notifications.services import notify_customer_order_event
        notify_customer_order_event(
            order,
            "CUSTOMER_TRACKING_UPDATED",
            dedupe_suffix=shipment.tracking_number or str(int(timezone.now().timestamp() // 60)),
            extra={
                "courier_name": shipment.courier_name,
                "tracking_number": shipment.tracking_number or shipment.awb_code,
                "tracking_url": shipment.tracking_url,
                "shipment_status": shipment.shipment_status,
            },
        )
        log_admin_action(request, "ORDER_TRACKING_UPDATED", "Order", order.id, f"Updated tracking for {order.order_number}")
        return Response(AdminOrderDetailSerializer(order).data)

    @action(detail=True, methods=["post"], url_path="refund")
    def record_refund(self, request, pk=None):
        order = self.get_object()
        try:
            amount = Decimal(str(request.data.get("amount", "0")))
            refund = record_manual_refund(
                order=order,
                actor=request.user,
                amount=amount,
                refund_reference=request.data.get("refund_reference", ""),
                reason=request.data.get("reason", "Manual refund recorded by admin"),
            )
        except Exception as exc:
            return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        order = self.get_queryset().get(pk=order.pk)
        log_admin_action(request, "REFUND_RECORDED", "Order", order.id, f"Refund ₹{refund.amount} recorded for {order.order_number}")
        return Response(AdminOrderDetailSerializer(order).data)

    @action(detail=True, methods=["get"], url_path="invoice")
    def download_invoice(self, request, pk=None):
        order = self.get_object()
        pdf_bytes = render_invoice_pdf(order)
        resp = HttpResponse(pdf_bytes, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="Mrida-Invoice-{order.order_number}.pdf"'
        return resp

    @action(detail=False, methods=["get"], url_path="export-csv")
    def export_csv(self, request):
        resp = HttpResponse(content_type="text/csv")
        resp["Content-Disposition"] = 'attachment; filename="mrida_orders.csv"'
        writer = csv.writer(resp)
        writer.writerow(["Order Number", "Date", "Customer", "Email", "Phone", "City", "Pincode", "Payment Method", "Payment Status", "Fulfilment Status", "Total (INR)"])
        for o in self.get_queryset():
            writer.writerow([
                sanitize_csv_cell(o.order_number),
                o.created_at.strftime("%Y-%m-%d %H:%M"),
                sanitize_csv_cell(o.customer_name),
                sanitize_csv_cell(o.customer_email),
                sanitize_csv_cell(o.customer_phone),
                sanitize_csv_cell(o.shipping_city),
                sanitize_csv_cell(o.shipping_pincode),
                sanitize_csv_cell(o.payment_method),
                sanitize_csv_cell(o.payment_status),
                sanitize_csv_cell(o.fulfilment_status),
                str(o.total_amount),
            ])
        return resp
