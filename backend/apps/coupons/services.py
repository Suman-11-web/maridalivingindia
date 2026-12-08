from decimal import Decimal, ROUND_HALF_UP
from django.utils import timezone
from apps.coupons.models import Coupon


def validate_and_calculate_coupon(code: str, subtotal: Decimal, product_ids=None, category_ids=None) -> dict:
    clean_code = (code or "").strip().upper()
    if not clean_code:
        return {"valid": False, "discount": Decimal("0.00"), "message": "Enter a coupon code."}

    coupon = Coupon.objects.prefetch_related("applicable_categories", "applicable_products").filter(
        code=clean_code, is_active=True
    ).first()
    if not coupon:
        return {"valid": False, "discount": Decimal("0.00"), "message": "Invalid or inactive coupon code."}

    now = timezone.now()
    if coupon.starts_at and now < coupon.starts_at:
        return {"valid": False, "discount": Decimal("0.00"), "message": "This coupon is not active yet."}
    if coupon.expires_at and now > coupon.expires_at:
        return {"valid": False, "discount": Decimal("0.00"), "message": "This coupon has expired."}
    if coupon.usage_limit is not None and coupon.times_used >= coupon.usage_limit:
        return {"valid": False, "discount": Decimal("0.00"), "message": "This coupon has reached its usage limit."}
    if subtotal < coupon.min_order_value:
        return {
            "valid": False,
            "discount": Decimal("0.00"),
            "message": f"Minimum order value of ₹{coupon.min_order_value} is required for {coupon.code}.",
        }

    app_cats = set(coupon.applicable_categories.values_list("id", flat=True))
    app_prods = set(coupon.applicable_products.values_list("id", flat=True))
    if app_cats or app_prods:
        p_ids = set(product_ids or [])
        c_ids = set(category_ids or [])
        if not (p_ids.intersection(app_prods) or c_ids.intersection(app_cats)):
            return {
                "valid": False,
                "discount": Decimal("0.00"),
                "message": "This coupon does not apply to the items in your bag.",
            }

    if coupon.discount_type == "PERCENTAGE":
        discount = (subtotal * coupon.discount_value / Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if coupon.max_discount_amount is not None:
            discount = min(discount, coupon.max_discount_amount)
    else:
        discount = coupon.discount_value

    discount = min(discount, subtotal)
    return {
        "valid": True,
        "coupon": coupon,
        "code": coupon.code,
        "discount": discount,
        "message": f"Coupon {coupon.code} applied — you saved ₹{discount}.",
    }
