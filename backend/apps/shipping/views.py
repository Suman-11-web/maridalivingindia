from decimal import Decimal, InvalidOperation
import os
from urllib.parse import urlparse
from django.db.models import Count
from django.http import FileResponse, Http404
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import serializers, status, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.audit.models import log_admin_action
from apps.orders.models import Order, OrderStatusHistory
from apps.shipping.models import PincodeRule, Shipment, ShippingSettings, ShippingZone
from apps.shipping.services import evaluate_shipping_for_pincode
from apps.shipping.shiprocket import ShiprocketClient, ShiprocketError


def validate_tracking_url(url: str) -> str:
    clean = (url or "").strip()
    if not clean:
        return ""
    parsed = urlparse(clean)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("Tracking URL must be a valid http(s) URL.")
    return clean


class ShippingZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingZone
        fields = "__all__"


class PincodeRuleSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True)

    class Meta:
        model = PincodeRule
        fields = [
            "id", "pincode", "city", "state", "zone", "zone_name",
            "is_serviceable", "shipping_charge_override", "cod_available",
            "estimated_days_min", "estimated_days_max", "notes",
        ]


class ShippingSettingsSerializer(serializers.ModelSerializer):
    shiprocket_credentials_configured = serializers.SerializerMethodField()
    shiprocket_mock_mode = serializers.SerializerMethodField()

    class Meta:
        model = ShippingSettings
        fields = [
            "shipping_mode", "preferred_courier", "alternative_couriers",
            "tracking_url_template",
            "pickup_contact_name", "pickup_contact_phone", "pickup_address",
            "pickup_city", "pickup_state", "pickup_pincode", "pickup_country",
            "shiprocket_enabled", "shiprocket_pickup_location",
            "shiprocket_last_connected_at", "shiprocket_last_error",
            "shiprocket_credentials_configured", "shiprocket_mock_mode",
            "updated_at",
        ]
        read_only_fields = ["shiprocket_last_connected_at", "shiprocket_last_error", "updated_at"]

    def get_shiprocket_credentials_configured(self, obj):
        return bool(os.environ.get("SHIPROCKET_EMAIL", "").strip() and os.environ.get("SHIPROCKET_PASSWORD", "").strip())

    def get_shiprocket_mock_mode(self, obj):
        return ShiprocketClient().mock_mode


class AdminShipmentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    customer_name = serializers.CharField(source="order.customer_name", read_only=True)
    customer_phone = serializers.CharField(source="order.customer_phone", read_only=True)
    shipping_city = serializers.CharField(source="order.shipping_city", read_only=True)
    shipping_pincode = serializers.CharField(source="order.shipping_pincode", read_only=True)
    payment_method = serializers.CharField(source="order.payment_method", read_only=True)
    payment_status = serializers.CharField(source="order.payment_status", read_only=True)
    fulfilment_status = serializers.CharField(source="order.fulfilment_status", read_only=True)
    is_mock = serializers.SerializerMethodField()
    label_file_url = serializers.SerializerMethodField()

    class Meta:
        model = Shipment
        fields = [
            "id", "order", "order_number", "customer_name", "customer_phone",
            "shipping_city", "shipping_pincode", "payment_method", "payment_status",
            "fulfilment_status", "provider", "shipment_status", "is_mock",
            "courier_name", "courier_company_id", "tracking_number", "tracking_url",
            "shiprocket_order_id", "shiprocket_shipment_id", "awb_code",
            "shipping_charge_actual", "weight_grams", "length_cm", "breadth_cm",
            "height_cm", "shipment_date", "label_url", "label_file_url",
            "pickup_scheduled_at", "shiprocket_status", "last_synced_at",
            "error_message", "estimated_delivery_date", "dispatched_at",
            "delivered_at", "notes", "updated_at",
        ]

    def get_is_mock(self, obj):
        return bool(obj.shiprocket_order_id.startswith("SR-ORD-"))

    def get_label_file_url(self, obj):
        if obj.label_file:
            rel = f"/api/v1/admin/shipping/shipments/{obj.id}/label-file/"
            req = self.context.get("request")
            return req.build_absolute_uri(rel) if req else rel
        return ""


class PublicShippingCheckView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        pincode = request.query_params.get("pincode", "")
        subtotal_raw = request.query_params.get("subtotal", "0")
        try:
            subtotal = Decimal(subtotal_raw)
        except Exception:
            subtotal = Decimal("0.00")
        result = evaluate_shipping_for_pincode(pincode, subtotal)
        return Response({k: str(v) if isinstance(v, Decimal) else v for k, v in result.items()})

    def post(self, request):
        pincode = request.data.get("pincode", "")
        try:
            subtotal = Decimal(str(request.data.get("subtotal", "0")))
        except Exception:
            subtotal = Decimal("0.00")
        result = evaluate_shipping_for_pincode(pincode, subtotal)
        return Response({k: str(v) if isinstance(v, Decimal) else v for k, v in result.items()})


class AdminShippingZoneViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_settings")]
    serializer_class = ShippingZoneSerializer
    queryset = ShippingZone.objects.all()
    pagination_class = None


class AdminPincodeRuleViewSet(viewsets.ModelViewSet):
    permission_classes = [capability_permission("can_manage_settings")]
    serializer_class = PincodeRuleSerializer
    queryset = PincodeRule.objects.select_related("zone").all()


class AdminShippingSettingsView(APIView):
    """Private admin-only shipping & pickup settings (never exposed publicly)."""
    permission_classes = [capability_permission("can_manage_settings")]

    def get(self, request):
        s = ShippingSettings.get_solo_readonly()
        return Response(ShippingSettingsSerializer(s).data)

    def patch(self, request):
        s = ShippingSettings.get_solo()
        ser = ShippingSettingsSerializer(s, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        log_admin_action(request, "SHIPPING_SETTINGS_UPDATED", "ShippingSettings", s.id, f"Updated shipping settings (mode={s.shipping_mode}, courier={s.preferred_courier})")
        return Response(ser.data)


class AdminShipmentListView(APIView):
    permission_classes = [capability_permission("can_manage_orders")]

    def get(self, request):
        status_filter = (request.query_params.get("status") or "").strip().upper()
        provider = (request.query_params.get("provider") or "").strip().upper()
        qs = Shipment.objects.select_related("order").order_by("-updated_at")
        counts_raw = Shipment.objects.values("shipment_status").annotate(c=Count("id"))
        counts = {row["shipment_status"]: row["c"] for row in counts_raw}
        if status_filter:
            qs = qs.filter(shipment_status=status_filter)
        if provider:
            qs = qs.filter(provider=provider)
        settings_obj = ShippingSettings.get_solo_readonly()
        return Response({
            "shipping_mode": settings_obj.shipping_mode,
            "preferred_courier": settings_obj.preferred_courier,
            "shiprocket_mock_mode": ShiprocketClient().mock_mode,
            "counts": {
                "AWAITING_SHIPMENT": counts.get("AWAITING_SHIPMENT", 0),
                "PACKED": counts.get("PACKED", 0),
                "SHIPPED": counts.get("SHIPPED", 0),
                "IN_TRANSIT": counts.get("IN_TRANSIT", 0),
                "DELIVERED": counts.get("DELIVERED", 0),
                "FAILED_DELIVERY": counts.get("FAILED_DELIVERY", 0),
                "RETURNED": counts.get("RETURNED", 0),
                "CANCELLED": counts.get("CANCELLED", 0),
            },
            "results": AdminShipmentSerializer(qs[:150], many=True, context={"request": request}).data,
        })


class AdminManualShipmentView(APIView):
    """
    Create or update a Manual Direct Courier (Delhivery/other) or Manual Shiprocket shipment.
    Works 100% without Shiprocket API credentials, enforces unpaid-order guard, duplicate AWB guard,
    and strict tracking URL validation.
    """
    permission_classes = [capability_permission("can_manage_orders")]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request, order_id: int):
        order = Order.objects.filter(pk=order_id).first()
        if not order:
            return Response({"message": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        if order.payment_method == "UPI_QR" and order.payment_status != "PAID":
            return Response(
                {"message": "Cannot create or dispatch a shipment for an unpaid prepaid UPI order. Verify payment first."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.fulfilment_status == "CANCELLED":
            return Response({"message": "Cannot ship a cancelled order."}, status=status.HTTP_400_BAD_REQUEST)

        shipment, _ = Shipment.objects.get_or_create(order=order)
        data = request.data

        awb = (data.get("awb_code") or data.get("tracking_number") or "").strip()
        if awb:
            dup = Shipment.objects.filter(awb_code=awb).exclude(pk=shipment.pk).exists()
            if dup:
                return Response(
                    {"message": f"AWB / Tracking number '{awb}' is already assigned to another shipment."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        try:
            tracking_url = validate_tracking_url(data.get("tracking_url", ""))
        except ValueError as exc:
            return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        settings_obj = ShippingSettings.get_solo()
        provider = (data.get("provider") or settings_obj.shipping_mode or "MANUAL_DIRECT_COURIER").upper()
        if provider not in ("MANUAL_DIRECT_COURIER", "MANUAL_SHIPROCKET", "MANUAL"):
            provider = "MANUAL_DIRECT_COURIER"

        courier_name = (data.get("courier_name") or settings_obj.preferred_courier or "Delhivery").strip()
        if not tracking_url and awb and settings_obj.tracking_url_template and "{awb}" in settings_obj.tracking_url_template:
            if courier_name.lower() == "delhivery":
                tracking_url = settings_obj.tracking_url_template.replace("{awb}", awb)

        new_ship_status = (data.get("shipment_status") or shipment.shipment_status or "SHIPPED").upper()
        valid_statuses = {c[0] for c in Shipment.STATUS_CHOICES}
        if new_ship_status not in valid_statuses:
            return Response({"message": f"Invalid shipment status: {new_ship_status}"}, status=status.HTTP_400_BAD_REQUEST)

        shipment.provider = provider
        shipment.courier_name = courier_name
        shipment.awb_code = awb
        shipment.tracking_number = awb
        shipment.tracking_url = tracking_url
        shipment.shiprocket_order_id = (data.get("shiprocket_order_id") or "").strip()[:80]
        shipment.shiprocket_shipment_id = (data.get("shiprocket_shipment_id") or "").strip()[:80]
        shipment.shipment_status = new_ship_status
        field_errors = {}
        parsed_charge = None
        if data.get("shipping_charge_actual") not in (None, ""):
            try:
                parsed_charge = Decimal(str(data.get("shipping_charge_actual")).strip())
                if parsed_charge < 0 or not parsed_charge.is_finite():
                    field_errors["shipping_charge_actual"] = "Shipping charge must be a non-negative number."
            except (InvalidOperation, ValueError):
                field_errors["shipping_charge_actual"] = "Enter a valid numeric shipping charge."

        parsed_weight = None
        if data.get("weight_grams") not in (None, ""):
            try:
                parsed_weight = int(str(data.get("weight_grams")).strip())
                if parsed_weight <= 0:
                    field_errors["weight_grams"] = "Weight must be a positive integer in grams."
            except (ValueError, TypeError):
                field_errors["weight_grams"] = "Enter a valid integer weight in grams."

        parsed_dims = {}
        for dim in ("length_cm", "breadth_cm", "height_cm"):
            if data.get(dim) not in (None, ""):
                try:
                    val = Decimal(str(data.get(dim)).strip())
                    if val <= 0 or not val.is_finite():
                        field_errors[dim] = f"{dim.replace('_', ' ')} must be a positive number."
                    else:
                        parsed_dims[dim] = val
                except (InvalidOperation, ValueError):
                    field_errors[dim] = f"Enter a valid numeric {dim.replace('_', ' ')}."

        parsed_dates = {}
        for df in ("shipment_date", "estimated_delivery_date"):
            if data.get(df) not in (None, ""):
                d = parse_date(str(data.get(df)).strip())
                if not d:
                    field_errors[df] = f"{df.replace('_', ' ')} must be in YYYY-MM-DD format."
                else:
                    parsed_dates[df] = d

        if field_errors:
            first_msg = next(iter(field_errors.values()))
            return Response({"message": first_msg, "errors": field_errors}, status=status.HTTP_400_BAD_REQUEST)

        if parsed_charge is not None:
            shipment.shipping_charge_actual = parsed_charge
        if parsed_weight is not None:
            shipment.weight_grams = parsed_weight
        for dim, val in parsed_dims.items():
            setattr(shipment, dim, val)
        for df, val in parsed_dates.items():
            setattr(shipment, df, val)
        if "notes" in data:
            shipment.notes = (data.get("notes") or "")[:1000]
        if request.FILES.get("label_file"):
            lf = request.FILES["label_file"]
            ext = os.path.splitext(lf.name)[1].lower()
            if ext not in (".pdf", ".png", ".jpg", ".jpeg", ".webp"):
                return Response({"message": "Shipping label must be a PDF, PNG, JPG, or WebP file."}, status=status.HTTP_400_BAD_REQUEST)
            if lf.size > 5 * 1024 * 1024:
                return Response({"message": "Shipping label exceeds 5 MB limit."}, status=status.HTTP_400_BAD_REQUEST)
            shipment.label_file = lf

        if new_ship_status in ("SHIPPED", "IN_TRANSIT") and not shipment.dispatched_at:
            shipment.dispatched_at = timezone.now()
            if order.fulfilment_status in ("PENDING_CONFIRMATION", "CONFIRMED", "PROCESSING", "PACKED"):
                prev = order.fulfilment_status
                order.fulfilment_status = "SHIPPED"
                order.save(update_fields=["fulfilment_status", "updated_at"])
                OrderStatusHistory.objects.create(
                    order=order, previous_status=prev, new_status="SHIPPED",
                    category="FULFILMENT", note=f"Manual shipment recorded ({courier_name}, AWB: {awb or 'N/A'}).",
                    changed_by=request.user,
                )
        elif new_ship_status == "DELIVERED":
            shipment.delivered_at = timezone.now()
            prev = order.fulfilment_status
            order.fulfilment_status = "DELIVERED"
            order.save(update_fields=["fulfilment_status", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order, previous_status=prev, new_status="DELIVERED",
                category="FULFILMENT", note="Marked delivered by merchant.",
                changed_by=request.user,
            )

        shipment.last_synced_at = timezone.now()
        shipment.save()
        from apps.notifications.services import notify_customer_order_event

        extra_ship = {
            "courier_name": shipment.courier_name,
            "tracking_number": shipment.tracking_number or shipment.awb_code,
            "tracking_url": shipment.tracking_url,
            "shipment_status": new_ship_status,
        }
        if new_ship_status == "SHIPPED":
            notify_customer_order_event(order, "CUSTOMER_SHIPMENT_DISPATCHED", extra=extra_ship)
        elif new_ship_status == "IN_TRANSIT":
            notify_customer_order_event(
                order,
                "CUSTOMER_TRACKING_UPDATED",
                dedupe_suffix=f"{new_ship_status}:{awb or shipment.id}",
                extra=extra_ship,
            )
        elif new_ship_status == "DELIVERED":
            notify_customer_order_event(order, "CUSTOMER_ORDER_DELIVERED", extra=extra_ship)

        log_admin_action(
            request,
            "MANUAL_SHIPMENT_SAVED",
            "Shipment",
            shipment.id,
            f"Saved manual shipment ({provider}, {courier_name}, AWB={awb or 'pending'}, status={new_ship_status}) for {order.order_number}",
        )
        return Response(AdminShipmentSerializer(shipment, context={"request": request}).data)


class AdminShipmentLabelDownloadView(APIView):
    """Serves private shipping label files strictly to authenticated order managers."""
    permission_classes = [capability_permission("can_manage_orders")]

    def get(self, request, shipment_id: int):
        shipment = Shipment.objects.filter(pk=shipment_id).first()
        if not shipment or not shipment.label_file:
            raise Http404("Shipping label not found.")
        try:
            f = shipment.label_file.open("rb")
        except FileNotFoundError:
            raise Http404("Shipping label file missing.")
        return FileResponse(f, as_attachment=False, filename=os.path.basename(shipment.label_file.name))


class AdminShiprocketTestConnectionView(APIView):
    permission_classes = [capability_permission("can_manage_settings")]

    def post(self, request):
        client = ShiprocketClient()
        s = ShippingSettings.get_solo()
        if client.mock_mode:
            return Response({
                "connected": False,
                "mock_mode": True,
                "message": "Shiprocket API credentials are not configured. Operating in safe Manual Shipping / Mock Test mode.",
            })
        try:
            client.get_token(force_refresh=True)
            s.shiprocket_last_connected_at = timezone.now()
            s.shiprocket_last_error = ""
            s.save(update_fields=["shiprocket_last_connected_at", "shiprocket_last_error", "updated_at"])
            return Response({"connected": True, "mock_mode": False, "message": "Shiprocket API authenticated successfully."})
        except ShiprocketError as exc:
            s.shiprocket_last_error = str(exc)
            s.save(update_fields=["shiprocket_last_error", "updated_at"])
            return Response({"connected": False, "mock_mode": False, "message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class AdminShiprocketActionView(APIView):
    """Handles automated Shiprocket API actions (create, label, pickup, track, cancel, serviceability)."""
    permission_classes = [capability_permission("can_manage_orders")]

    def post(self, request, order_id: int, action_name: str):
        order = Order.objects.filter(pk=order_id).first()
        if not order:
            return Response({"message": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        client = ShiprocketClient()
        try:
            if action_name == "serviceability":
                data = client.check_serviceability(
                    delivery_pincode=order.shipping_pincode,
                    cod=(order.payment_method == "COD"),
                )
                return Response(data)
            if action_name == "create":
                shipment = client.create_shipment_for_order(
                    order,
                    actor=request.user,
                    courier_company_id=request.data.get("courier_company_id"),
                )
                log_admin_action(request, "SHIPROCKET_CREATED", "Shipment", shipment.id, f"Shiprocket created for {order.order_number} (AWB {shipment.awb_code})")
                return Response(AdminShipmentSerializer(shipment, context={"request": request}).data)
            shipment = Shipment.objects.filter(order=order).first()
            if not shipment:
                return Response({"message": "Shipment record not found."}, status=status.HTTP_404_NOT_FOUND)
            if action_name == "label":
                shipment = client.generate_label(shipment)
            elif action_name == "pickup":
                shipment = client.schedule_pickup(shipment, actor=request.user)
            elif action_name == "track":
                shipment = client.sync_tracking(shipment)
            elif action_name == "cancel":
                shipment = client.cancel_shipment(shipment, actor=request.user)
            else:
                return Response({"message": f"Unknown action: {action_name}"}, status=status.HTTP_400_BAD_REQUEST)
            log_admin_action(request, f"SHIPROCKET_{action_name.upper()}", "Shipment", shipment.id, f"Shiprocket {action_name} for {order.order_number}")
            return Response(AdminShipmentSerializer(shipment, context={"request": request}).data)
        except ShiprocketError as exc:
            return Response({"message": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ShiprocketWebhookView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        client = ShiprocketClient()
        expected = os.environ.get("SHIPROCKET_WEBHOOK_TOKEN", "").strip()
        if not client.mock_mode and not expected:
            return Response({"message": "Shiprocket webhook authentication is not configured."}, status=status.HTTP_403_FORBIDDEN)
        if expected and request.headers.get("X-Api-Key") != expected:
            return Response({"message": "Invalid webhook token."}, status=status.HTTP_403_FORBIDDEN)
        awb = (request.data.get("awb") or "").strip()
        sr_status = (request.data.get("current_status") or "").strip()
        if not awb:
            return Response({"message": "Missing awb."}, status=status.HTTP_400_BAD_REQUEST)
        shipment = Shipment.objects.select_related("order").filter(awb_code=awb).first()
        if not shipment:
            return Response({"received": True, "matched": False})
        if shipment.shiprocket_status == sr_status[:80]:
            return Response({"received": True, "matched": True, "duplicate_ignored": True})
        shipment.shiprocket_status = sr_status[:80]
        shipment.last_synced_at = timezone.now()
        if sr_status.upper() == "DELIVERED":
            prev_status = shipment.order.fulfilment_status
            shipment.shipment_status = "DELIVERED"
            shipment.delivered_at = timezone.now()
            shipment.order.fulfilment_status = "DELIVERED"
            shipment.order.save(update_fields=["fulfilment_status", "updated_at"])
            OrderStatusHistory.objects.create(
                order=shipment.order,
                previous_status=prev_status,
                new_status="DELIVERED",
                category="FULFILMENT",
                note="Synced as DELIVERED via Shiprocket webhook.",
            )
        shipment.save()
        return Response({"received": True, "matched": True})
