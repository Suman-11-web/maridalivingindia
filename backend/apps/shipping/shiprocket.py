"""
Modular Shiprocket API Integration Service for Mrida Living India.
- Credentials live strictly in backend environment variables (never exposed to frontend).
- Safe mock mode (SHIPROCKET_MOCK_MODE=True by default in dev/tests) prevents real shipments during testing.
- Includes token caching, exponential backoff retries, duplicate shipment prevention, and manual fallback.
"""
import json
import logging
import os
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from decimal import Decimal
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from apps.orders.models import Order, OrderStatusHistory
from apps.shipping.models import Shipment

logger = logging.getLogger("mrida.shiprocket")

SHIPROCKET_BASE = os.environ.get("SHIPROCKET_API_BASE", "apiv2.shiprocket.in")
TOKEN_CACHE_KEY = "mrida_shiprocket_auth_token"


class ShiprocketError(Exception):
    pass


class ShiprocketClient:
    def __init__(self):
        self.email = os.environ.get("SHIPROCKET_EMAIL", "").strip()
        self.password = os.environ.get("SHIPROCKET_PASSWORD", "").strip()
        self.pickup_location = os.environ.get("SHIPROCKET_PICKUP_LOCATION", "Primary").strip()
        self.pickup_pincode = os.environ.get("SHIPROCKET_PICKUP_PINCODE", "560038").strip()
        mock_env = os.environ.get("SHIPROCKET_MOCK_MODE", "true").lower()
        self.mock_mode = mock_env in ("true", "1", "yes") or not (self.email and self.password)

    def _base_url(self) -> str:
        host = SHIPROCKET_BASE.replace("https://", "").replace("http://", "").strip("/")
        return f"https://{host}/v1/external"

    def _request(self, method: str, path: str, payload=None, auth_required: bool = True, retries: int = 3) -> dict:
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if auth_required:
            token = self.get_token()
            headers["Authorization"] = f"Bearer {token}"

        url = f"{self._base_url()}/{path.lstrip('/')}"
        data = json.dumps(payload).encode("utf-8") if payload is not None else None

        last_err = None
        for attempt in range(1, retries + 1):
            try:
                req = urllib.request.Request(url, data=data, headers=headers, method=method.upper())
                with urllib.request.urlopen(req, timeout=15) as resp:
                    return json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as exc:
                body = exc.read().decode("utf-8", errors="ignore")
                if exc.code == 401 and auth_required and attempt == 1:
                    cache.delete(TOKEN_CACHE_KEY)
                    headers["Authorization"] = f"Bearer {self.get_token(force_refresh=True)}"
                    continue
                if exc.code >= 500 and attempt < retries:
                    time.sleep(0.5 * attempt)
                    last_err = f"Shiprocket HTTP {exc.code}"
                    continue
                logger.warning("Shiprocket API error %s on %s", exc.code, path)
                raise ShiprocketError(f"Shiprocket API error ({exc.code}): {body[:200]}")
            except Exception as exc:
                last_err = str(exc)
                if attempt < retries:
                    time.sleep(0.5 * attempt)
                    continue
                logger.error("Shiprocket network error on %s: %s", path, exc)
                raise ShiprocketError(f"Shiprocket unreachable: {last_err}. Use Manual Courier fallback.")
        raise ShiprocketError(last_err or "Shiprocket request failed.")

    def get_token(self, force_refresh: bool = False) -> str:
        if self.mock_mode:
            return "mock-shiprocket-token"
        if not force_refresh:
            cached = cache.get(TOKEN_CACHE_KEY)
            if cached:
                return cached
        res = self._request(
            "POST",
            "/auth/login",
            payload={"email": self.email, "password": self.password},
            auth_required=False,
            retries=2,
        )
        token = res.get("token")
        if not token:
            raise ShiprocketError("Shiprocket authentication did not return a token.")
        cache.set(TOKEN_CACHE_KEY, token, 60 * 60 * 24 * 8)  # 8 days
        return token

    def check_serviceability(self, delivery_pincode: str, weight_kg: Decimal = Decimal("0.85"), cod: bool = False) -> dict:
        if self.mock_mode:
            return {
                "mode": "mock",
                "serviceable": True,
                "couriers": [
                    {
                        "courier_company_id": 51,
                        "courier_name": "BlueDart Air (Mock)",
                        "rate": 145.0,
                        "etd": "2–3 business days",
                        "cod": cod,
                    },
                    {
                        "courier_company_id": 29,
                        "courier_name": "Delhivery Surface (Mock)",
                        "rate": 98.0,
                        "etd": "3–5 business days",
                        "cod": cod,
                    },
                ],
            }
        qs = urllib.parse.urlencode({
            "pickup_postcode": self.pickup_pincode,
            "delivery_postcode": delivery_pincode,
            "weight": str(weight_kg),
            "cod": 1 if cod else 0,
        })
        res = self._request("GET", f"/courier/serviceability/?{qs}")
        couriers = res.get("data", {}).get("available_courier_companies", [])
        return {
            "mode": "live",
            "serviceable": len(couriers) > 0,
            "couriers": [
                {
                    "courier_company_id": c.get("courier_company_id"),
                    "courier_name": c.get("courier_name"),
                    "rate": c.get("rate"),
                    "etd": c.get("etd"),
                    "cod": bool(c.get("cod")),
                }
                for c in couriers[:8]
            ],
        }

    def _compute_order_package(self, order: Order) -> dict:
        total_grams = 0
        max_l, max_b, max_h = Decimal("30"), Decimal("25"), Decimal("12")
        for item in order.items.select_related("product").all():
            if item.product:
                total_grams += item.product.weight_grams * item.quantity
                max_l = max(max_l, item.product.length_cm)
                max_b = max(max_b, item.product.breadth_cm)
                max_h = max(max_h, item.product.height_cm)
            else:
                total_grams += 950 * item.quantity
        weight_kg = max(Decimal("0.5"), (Decimal(total_grams or 850) / Decimal("1000")).quantize(Decimal("0.01")))
        return {"weight": float(weight_kg), "length": float(max_l), "breadth": float(max_b), "height": float(max_h)}

    @transaction.atomic
    def create_shipment_for_order(self, order: Order, actor=None, courier_company_id=None) -> Shipment:
        shipment, _ = Shipment.objects.select_for_update().get_or_create(order=order)
        if shipment.shiprocket_shipment_id and shipment.shiprocket_status != "CANCELLED":
            raise ShiprocketError(
                f"Duplicate shipment prevented: Shiprocket shipment {shipment.shiprocket_shipment_id} already exists."
            )

        if order.payment_method == "UPI_QR" and order.payment_status != "PAID":
            raise ShiprocketError("Verify and approve UPI payment before creating a Shiprocket shipment.")
        if order.payment_method == "COD" and order.fulfilment_status == "PENDING_CONFIRMATION":
            raise ShiprocketError("Confirm this COD order before creating a Shiprocket shipment.")
        if order.fulfilment_status == "CANCELLED":
            raise ShiprocketError("Cannot create a shipment for a cancelled order.")

        pkg = self._compute_order_package(order)

        if self.mock_mode:
            sr_order_id = f"SR-ORD-{secrets.token_hex(3).upper()}"
            sr_ship_id = f"SR-SHP-{secrets.token_hex(3).upper()}"
            awb = f"AWB{secrets.randbelow(8999999999) + 1000000000}"
            shipment.provider = "SHIPROCKET"
            shipment.shiprocket_order_id = sr_order_id
            shipment.shiprocket_shipment_id = sr_ship_id
            shipment.awb_code = awb
            shipment.tracking_number = awb
            shipment.courier_company_id = courier_company_id or 51
            shipment.courier_name = "BlueDart Air (Shiprocket Test Mode)"
            shipment.shiprocket_status = "AWB_ASSIGNED"
            shipment.error_message = ""
            shipment.last_synced_at = timezone.now()
            shipment.save()
        else:
            payload = {
                "order_id": order.order_number,
                "order_date": order.created_at.strftime("%Y-%m-%d %H:%M"),
                "pickup_location": self.pickup_location,
                "billing_customer_name": order.customer_name,
                "billing_last_name": "",
                "billing_address": f"{order.shipping_house_number}, {order.shipping_street}",
                "billing_address_2": order.shipping_landmark,
                "billing_city": order.shipping_city,
                "billing_pincode": order.shipping_pincode,
                "billing_state": order.shipping_state,
                "billing_country": order.shipping_country,
                "billing_email": order.customer_email,
                "billing_phone": order.customer_phone,
                "shipping_is_billing": True,
                "order_items": [
                    {
                        "name": it.title_snapshot[:100],
                        "sku": it.sku_snapshot or f"MLI-{it.id}",
                        "units": it.quantity,
                        "selling_price": float(it.unit_price + it.packaging_price),
                    }
                    for it in order.items.all()
                ],
                "payment_method": "COD" if order.payment_method == "COD" else "Prepaid",
                "sub_total": float(order.total_amount),
                **pkg,
            }
            res = self._request("POST", "/orders/create/adhoc", payload=payload)
            sr_order_id = str(res.get("order_id") or "")
            sr_ship_id = str(res.get("shipment_id") or "")
            if not sr_ship_id:
                raise ShiprocketError(f"Shiprocket did not return shipment_id: {res}")

            shipment.provider = "SHIPROCKET"
            shipment.shiprocket_order_id = sr_order_id
            shipment.shiprocket_shipment_id = sr_ship_id
            shipment.shiprocket_status = "CREATED"
            shipment.error_message = ""
            shipment.last_synced_at = timezone.now()
            shipment.save()

            # Assign AWB immediately
            awb_payload = {"shipment_id": sr_ship_id}
            if courier_company_id:
                awb_payload["courier_id"] = courier_company_id
            awb_res = self._request("POST", "/courier/assign/awb", payload=awb_payload)
            awb_data = awb_res.get("response", {}).get("data", {})
            if awb_data.get("awb_code"):
                shipment.awb_code = awb_data["awb_code"]
                shipment.tracking_number = awb_data["awb_code"]
                shipment.courier_name = awb_data.get("courier_name", shipment.courier_name)
                shipment.shiprocket_status = "AWB_ASSIGNED"
                shipment.save()

        OrderStatusHistory.objects.create(
            order=order,
            previous_status=order.fulfilment_status,
            new_status=order.fulfilment_status,
            category="FULFILMENT",
            note=f"Shiprocket shipment {shipment.shiprocket_shipment_id} created (AWB: {shipment.awb_code or 'Pending'}).",
            changed_by=actor,
        )
        return shipment

    def generate_label(self, shipment: Shipment) -> Shipment:
        if not shipment.shiprocket_shipment_id:
            raise ShiprocketError("Create a Shiprocket shipment before generating a label.")
        if self.mock_mode:
            shipment.label_url = f"/api/v1/admin/orders/{shipment.order_id}/invoice/"
            shipment.last_synced_at = timezone.now()
            shipment.save(update_fields=["label_url", "last_synced_at", "updated_at"])
            return shipment
        res = self._request("POST", "/courier/generate/label", payload={"shipment_id": [shipment.shiprocket_shipment_id]})
        shipment.label_url = res.get("label_url", "")
        shipment.last_synced_at = timezone.now()
        shipment.save(update_fields=["label_url", "last_synced_at", "updated_at"])
        return shipment

    def schedule_pickup(self, shipment: Shipment, actor=None) -> Shipment:
        if not shipment.shiprocket_shipment_id:
            raise ShiprocketError("Create a Shiprocket shipment before scheduling pickup.")
        if not self.mock_mode:
            self._request("POST", "/courier/generate/pickup", payload={"shipment_id": [shipment.shiprocket_shipment_id]})
        shipment.pickup_scheduled_at = timezone.now()
        shipment.shiprocket_status = "PICKUP_SCHEDULED"
        shipment.last_synced_at = timezone.now()
        shipment.save(update_fields=["pickup_scheduled_at", "shiprocket_status", "last_synced_at", "updated_at"])
        OrderStatusHistory.objects.create(
            order=shipment.order,
            previous_status=shipment.order.fulfilment_status,
            new_status=shipment.order.fulfilment_status,
            category="FULFILMENT",
            note=f"Shiprocket pickup scheduled for AWB {shipment.awb_code}.",
            changed_by=actor,
        )
        return shipment

    def sync_tracking(self, shipment: Shipment) -> Shipment:
        if not shipment.awb_code:
            raise ShiprocketError("No AWB assigned yet for this shipment.")
        if self.mock_mode:
            shipment.shiprocket_status = "IN_TRANSIT"
            shipment.last_synced_at = timezone.now()
            shipment.save(update_fields=["shiprocket_status", "last_synced_at", "updated_at"])
            return shipment
        res = self._request("GET", f"/courier/track/awb/{shipment.awb_code}")
        td = res.get("tracking_data", {})
        status_label = td.get("shipment_track", [{}])[0].get("current_status", "") if td.get("shipment_track") else ""
        if status_label:
            shipment.shiprocket_status = status_label[:80]
        if td.get("track_url"):
            shipment.tracking_url = td["track_url"]
        shipment.last_synced_at = timezone.now()
        shipment.save(update_fields=["shiprocket_status", "tracking_url", "last_synced_at", "updated_at"])
        return shipment

    def cancel_shipment(self, shipment: Shipment, actor=None) -> Shipment:
        if not shipment.shiprocket_order_id:
            raise ShiprocketError("No Shiprocket order exists to cancel.")
        if not self.mock_mode:
            self._request("POST", "/orders/cancel", payload={"ids": [shipment.shiprocket_order_id]})
        shipment.shiprocket_status = "CANCELLED"
        shipment.last_synced_at = timezone.now()
        shipment.save(update_fields=["shiprocket_status", "last_synced_at", "updated_at"])
        OrderStatusHistory.objects.create(
            order=shipment.order,
            previous_status=shipment.order.fulfilment_status,
            new_status=shipment.order.fulfilment_status,
            category="FULFILMENT",
            note=f"Shiprocket shipment {shipment.shiprocket_shipment_id} cancelled.",
            changed_by=actor,
        )
        return shipment
