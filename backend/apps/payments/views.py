from decimal import Decimal
import mimetypes
from urllib.parse import quote
from django.http import FileResponse, Http404
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.core_utils import validate_uploaded_image
from apps.orders.models import Order
from apps.payments.models import Payment, PaymentSettings, PaymentSubmission
from apps.payments.services import (
    approve_upi_payment,
    record_cod_collection,
    reject_upi_payment,
    submit_upi_payment_proof,
)


class PaymentSettingsSerializer(serializers.ModelSerializer):
    qr_image_url = serializers.SerializerMethodField()

    class Meta:
        model = PaymentSettings
        fields = [
            "merchant_upi_id", "merchant_display_name", "static_qr_image",
            "static_qr_fallback_url", "qr_image_url", "payment_instructions",
            "upi_enabled", "payment_expiry_minutes", "cod_enabled",
            "cod_charge", "cod_min_order_value", "cod_max_order_value", "updated_at",
        ]

    def get_qr_image_url(self, obj):
        if obj.static_qr_image:
            req = self.context.get("request")
            return req.build_absolute_uri(obj.static_qr_image.url) if req else obj.static_qr_image.url
        return obj.static_qr_fallback_url


class PublicPaymentConfigForOrderView(APIView):
    """Returns merchant UPI details + deep-link intent for a specific guest order (requires token)."""
    permission_classes = [AllowAny]

    def get(self, request, order_number: str):
        token = (request.query_params.get("token") or "").strip()
        if not token:
            return Response({"message": "Order access token is required."}, status=status.HTTP_403_FORBIDDEN)
        order = Order.objects.select_related("payment").filter(order_number=order_number, access_token=token).first()
        if not order:
            return Response({"message": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        ps = PaymentSettings.get_solo()
        qr_url = (
            request.build_absolute_uri(ps.static_qr_image.url)
            if ps.static_qr_image
            else ps.static_qr_fallback_url
        )
        upi_intent = ""
        if ps.merchant_upi_id and order.payment_method == "UPI_QR":
            pa = quote(ps.merchant_upi_id)
            pn = quote(ps.merchant_display_name or "Mrida Living India")
            am = f"{order.total_amount:.2f}"
            tn = quote(f"Order {order.order_number}")
            tr = quote(order.order_number)
            upi_intent = f"upi://pay?pa={pa}&pn={pn}&am={am}&cu=INR&tn={tn}&tr={tr}"

        latest = order.payment.submissions.first() if hasattr(order, "payment") else None
        return Response({
            "order_number": order.order_number,
            "payment_method": order.payment_method,
            "payment_status": order.payment_status,
            "payable_amount": str(order.total_amount),
            "merchant_upi_id": ps.merchant_upi_id,
            "merchant_display_name": ps.merchant_display_name,
            "qr_image_url": qr_url,
            "upi_intent_url": upi_intent,
            "payment_instructions": ps.payment_instructions,
            "expires_at": order.payment.expires_at if hasattr(order, "payment") else None,
            "rejection_reason": order.payment.rejection_reason if hasattr(order, "payment") else "",
            "latest_utr": latest.utr_number if latest else "",
        })


class PublicPaymentSubmitView(APIView):
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payment_submit"

    def post(self, request):
        order_number = (request.data.get("order_number") or "").strip()
        token = (request.data.get("access_token") or request.data.get("token") or "").strip()
        if not order_number or not token:
            return Response({"message": "Order number and access token are required."}, status=status.HTTP_403_FORBIDDEN)
        order = Order.objects.filter(order_number=order_number, access_token=token).first()
        if not order:
            return Response({"message": "Order not found or invalid access token."}, status=status.HTTP_404_NOT_FOUND)

        screenshot = request.FILES.get("screenshot")
        if screenshot:
            try:
                validate_uploaded_image(screenshot)
            except Exception as exc:
                return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        try:
            sub = submit_upi_payment_proof(
                order=order,
                utr_number=request.data.get("utr_number", ""),
                payer_vpa=request.data.get("payer_vpa", ""),
                screenshot=screenshot,
                customer_note=request.data.get("customer_note", ""),
            )
        except ValueError as exc:
            return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            "success": True,
            "order_number": order.order_number,
            "payment_status": "PAYMENT_UNDER_REVIEW",
            "utr_number": sub.utr_number,
            "message": "Payment reference submitted. Our team will verify it against our bank statement shortly.",
        }, status=status.HTTP_201_CREATED)


class AdminPaymentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [capability_permission("can_verify_payments")]

    def get_queryset(self):
        qs = Payment.objects.select_related("order", "verified_by", "cod_collected_by").prefetch_related("submissions", "audit_records")
        st = self.request.query_params.get("status")
        if st:
            qs = qs.filter(status=st)
        method = self.request.query_params.get("method")
        if method:
            qs = qs.filter(method=method)
        return qs.order_by("-updated_at")

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        page = self.paginate_queryset(qs)
        items = page if page is not None else qs
        data = [self._serialize_payment(p) for p in items]
        if page is not None:
            return self.get_paginated_response(data)
        return Response(data)

    def retrieve(self, request, *args, **kwargs):
        return Response(self._serialize_payment(self.get_object()))

    def _serialize_payment(self, p: Payment):
        return {
            "id": p.id,
            "order_id": p.order_id,
            "order_number": p.order.order_number,
            "customer_name": p.order.customer_name,
            "customer_email": p.order.customer_email,
            "customer_phone": p.order.customer_phone,
            "method": p.method,
            "status": p.status,
            "expected_amount": str(p.expected_amount),
            "verified_amount": str(p.verified_amount) if p.verified_amount is not None else None,
            "approved_utr": p.approved_utr,
            "rejection_reason": p.rejection_reason,
            "verified_by": p.verified_by.email if p.verified_by else None,
            "verified_at": p.verified_at,
            "cod_collected_at": p.cod_collected_at,
            "created_at": p.created_at,
            "submissions": [
                {
                    "id": s.id,
                    "utr_number": s.utr_number,
                    "payer_vpa": s.payer_vpa,
                    "customer_note": s.customer_note,
                    "has_screenshot": bool(s.screenshot),
                    "screenshot_endpoint": f"/api/v1/admin/payments/submissions/{s.id}/screenshot/" if s.screenshot else None,
                    "submitted_at": s.submitted_at,
                }
                for s in p.submissions.all()
            ],
            "audit_records": [
                {
                    "id": a.id,
                    "action": a.action,
                    "previous_status": a.previous_status,
                    "new_status": a.new_status,
                    "utr_reference": a.utr_reference,
                    "received_amount": str(a.received_amount) if a.received_amount is not None else None,
                    "notes": a.notes,
                    "actor_email": a.actor_email,
                    "created_at": a.created_at,
                }
                for a in p.audit_records.all()
            ],
        }

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        payment = self.get_object()
        try:
            received = Decimal(str(request.data.get("received_amount", payment.expected_amount)))
            verified_utr = request.data.get("verified_utr") or (
                payment.submissions.first().utr_number if payment.submissions.exists() else ""
            )
            updated = approve_upi_payment(
                payment=payment,
                actor=request.user,
                received_amount=received,
                verified_utr=verified_utr,
                notes=request.data.get("notes", ""),
            )
        except Exception as exc:
            return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        log_admin_action(request, "PAYMENT_APPROVED", "Payment", updated.id, f"Approved UPI payment for {updated.order.order_number} (UTR {updated.approved_utr})")
        return Response(self._serialize_payment(updated))

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        payment = self.get_object()
        try:
            updated = reject_upi_payment(
                payment=payment,
                actor=request.user,
                reason=request.data.get("reason", ""),
            )
        except Exception as exc:
            return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        log_admin_action(request, "PAYMENT_REJECTED", "Payment", updated.id, f"Rejected payment for {updated.order.order_number}")
        return Response(self._serialize_payment(updated))

    @action(detail=True, methods=["post"], url_path="collect-cod")
    def collect_cod(self, request, pk=None):
        payment = self.get_object()
        try:
            collected = Decimal(str(request.data.get("collected_amount", payment.expected_amount)))
            updated = record_cod_collection(
                payment=payment,
                actor=request.user,
                collected_amount=collected,
                notes=request.data.get("notes", ""),
            )
        except Exception as exc:
            return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        log_admin_action(request, "COD_COLLECTED", "Payment", updated.id, f"Recorded COD collection for {updated.order.order_number}")
        return Response(self._serialize_payment(updated))


class AdminPrivateScreenshotView(APIView):
    """Serves private payment proof screenshots ONLY to authenticated staff with payment verification capability."""
    permission_classes = [capability_permission("can_verify_payments")]

    def get(self, request, submission_id: int):
        sub = PaymentSubmission.objects.filter(pk=submission_id).first()
        if not sub or not sub.screenshot:
            raise Http404("Payment screenshot not found.")
        content_type, _ = mimetypes.guess_type(sub.screenshot.name)
        return FileResponse(sub.screenshot.open("rb"), content_type=content_type or "application/octet-stream")


class AdminPaymentSettingsView(APIView):
    permission_classes = [capability_permission("can_manage_settings")]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        ps = PaymentSettings.get_solo()
        return Response(PaymentSettingsSerializer(ps, context={"request": request}).data)

    def patch(self, request):
        ps = PaymentSettings.get_solo()
        ser = PaymentSettingsSerializer(ps, data=request.data, partial=True, context={"request": request})
        ser.is_valid(raise_exception=True)
        ser.save()
        log_admin_action(request, "PAYMENT_SETTINGS_UPDATED", "PaymentSettings", ps.id, "Updated UPI & COD payment settings")
        return Response(ser.data)
