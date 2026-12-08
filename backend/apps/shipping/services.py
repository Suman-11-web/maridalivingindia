from decimal import Decimal
from apps.payments.models import PaymentSettings
from apps.shipping.models import PincodeRule, ShippingZone


def evaluate_shipping_for_pincode(pincode: str, subtotal: Decimal = Decimal("0.00")) -> dict:
    clean_pin = (pincode or "").strip()
    if not clean_pin.isdigit() or len(clean_pin) != 6:
        return {
            "serviceable": False,
            "pincode": clean_pin,
            "message": "Please enter a valid 6-digit Indian pincode.",
            "shipping_charge": Decimal("0.00"),
            "free_shipping_threshold": Decimal("0.00"),
            "cod_available": False,
            "cod_charge": Decimal("0.00"),
            "estimated_delivery": "",
        }

    pay_settings = PaymentSettings.get_solo()
    rule = PincodeRule.objects.select_related("zone").filter(pincode=clean_pin).first()
    zone = rule.zone if (rule and rule.zone and rule.zone.is_active) else (
        ShippingZone.objects.filter(is_active=True, is_default=True).first()
        or ShippingZone.objects.filter(is_active=True).first()
    )

    if rule and not rule.is_serviceable:
        return {
            "serviceable": False,
            "pincode": clean_pin,
            "city": rule.city,
            "state": rule.state,
            "message": rule.notes or "Delivery is currently unavailable for this pincode.",
            "shipping_charge": Decimal("0.00"),
            "free_shipping_threshold": Decimal("0.00"),
            "cod_available": False,
            "cod_charge": Decimal("0.00"),
            "estimated_delivery": "",
        }

    flat_rate = rule.shipping_charge_override if (rule and rule.shipping_charge_override is not None) else (
        zone.flat_rate if zone else Decimal("150.00")
    )
    free_threshold = zone.free_shipping_threshold if zone else Decimal("3000.00")
    shipping_charge = Decimal("0.00") if (free_threshold > 0 and subtotal >= free_threshold) else flat_rate

    days_min = (rule.estimated_days_min if (rule and rule.estimated_days_min) else (zone.estimated_days_min if zone else 3))
    days_max = (rule.estimated_days_max if (rule and rule.estimated_days_max) else (zone.estimated_days_max if zone else 6))

    cod_pin_ok = rule.cod_available if rule else (zone.cod_available if zone else True)
    cod_available = bool(pay_settings.cod_enabled and cod_pin_ok)
    if cod_available and subtotal > 0:
        if subtotal < pay_settings.cod_min_order_value or subtotal > pay_settings.cod_max_order_value:
            cod_available = False

    return {
        "serviceable": True,
        "pincode": clean_pin,
        "city": rule.city if rule else "",
        "state": rule.state if rule else "",
        "zone_name": zone.name if zone else "Standard Pan-India",
        "shipping_charge": shipping_charge,
        "base_shipping_charge": flat_rate,
        "free_shipping_threshold": free_threshold,
        "cod_available": cod_available,
        "cod_charge": pay_settings.cod_charge if cod_available else Decimal("0.00"),
        "cod_min_order_value": pay_settings.cod_min_order_value,
        "cod_max_order_value": pay_settings.cod_max_order_value,
        "estimated_delivery": f"{days_min}–{days_max} business days",
        "message": "Delivery available to your pincode.",
    }
