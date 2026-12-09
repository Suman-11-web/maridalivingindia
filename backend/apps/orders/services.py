from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP
import secrets
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from apps.catalogue.models import GiftPackaging, Product, ProductVariant
from apps.cms.models import WebsiteSettings
from apps.coupons.models import Coupon, CouponUsage
from apps.coupons.services import validate_and_calculate_coupon
from apps.customers.models import Address, Customer
from apps.hampers.models import HamperConfiguration, HamperConfigurationItem
from apps.hampers.services import validate_and_price_hamper
from apps.inventory.services import (
    commit_order_reservations,
    release_expired_reservations,
    release_order_reservations,
    reserve_stock_for_order,
)
from apps.invoices.services import get_or_create_invoice
from apps.orders.models import Order, OrderItem, OrderStatusHistory
from apps.payments.models import Payment, PaymentAudit, PaymentSettings
from apps.shipping.models import Shipment
from apps.shipping.services import evaluate_shipping_for_pincode


def _generate_order_number() -> str:
    today = timezone.now().strftime("%Y%m%d")
    suffix = secrets.token_hex(3).upper()
    return f"MLI-{today}-{suffix}"


def validate_cart_items(raw_items: list) -> dict:
    """
    Validates every product, variant, packaging, and custom hamper on the server.
    Never trusts client-submitted prices.
    """
    release_expired_reservations()
    if not isinstance(raw_items, list) or not raw_items:
        raise ValueError("Your shopping bag is empty.")

    validated_lines = []
    subtotal = Decimal("0.00")
    product_ids = []
    category_ids = []

    for entry in raw_items:
        item_type = (entry.get("item_type") or "PRODUCT").upper()
        quantity = int(entry.get("quantity", 1))
        if quantity <= 0 or quantity > 100:
            raise ValueError("Item quantity must be between 1 and 100.")

        if item_type == "CUSTOM_HAMPER":
            hamper_payload = entry.get("hamper") or {}
            priced = validate_and_price_hamper(hamper_payload)
            unit_price = priced["total_price"]
            line_total = unit_price * quantity
            subtotal += line_total
            validated_lines.append({
                "item_type": "CUSTOM_HAMPER",
                "hamper_priced": priced,
                "title": f"Bespoke {priced['box_size'].name}",
                "sku": f"HAMPER-{priced['box_size'].slug.upper()}",
                "variant_label": f"{priced['total_items_count']} curated items",
                "packaging_label": priced["packaging"].name if priced["packaging"] else priced["wrapping_style"],
                "gift_message": priced["gift_message"],
                "image_url": priced["box_size"].image.url if priced["box_size"].image else priced["box_size"].image_static_url,
                "unit_price": unit_price,
                "packaging_price": Decimal("0.00"),
                "quantity": quantity,
                "line_total": line_total,
            })
        else:
            product_id = entry.get("product_id")
            product = (
                Product.objects.select_related("category")
                .prefetch_related("images")
                .filter(pk=product_id, is_active=True, is_archived=False)
                .first()
            )
            if not product:
                raise ValueError(f"Product #{product_id} is no longer available.")
            if product.is_quotation_only or product.regular_price is None:
                raise ValueError(
                    f"{product.title} is available via custom quotation only. Please submit a quote enquiry."
                )

            variant = None
            variant_id = entry.get("variant_id")
            if variant_id:
                variant = ProductVariant.objects.filter(pk=variant_id, product=product, is_active=True).first()
                if not variant:
                    raise ValueError(f"Selected variant for {product.title} is unavailable.")
                if variant.stock_quantity < quantity:
                    raise ValueError(f"Only {variant.stock_quantity} left for {product.title} ({variant.name}).")
                unit_price = variant.effective_price
                sku = variant.sku
                variant_label = variant.name
            else:
                if product.stock_quantity < quantity:
                    raise ValueError(f"Only {product.stock_quantity} left for {product.title}.")
                unit_price = product.effective_price
                sku = product.sku
                variant_label = ""

            packaging = None
            packaging_price = Decimal("0.00")
            packaging_label = ""
            packaging_id = entry.get("packaging_id")
            if packaging_id:
                packaging = GiftPackaging.objects.filter(pk=packaging_id, is_active=True).first()
                if not packaging:
                    raise ValueError("Selected gift packaging option is unavailable.")
                packaging_price = packaging.price
                packaging_label = packaging.name

            first_img = product.images.first()
            img_url = ""
            if first_img:
                img_url = first_img.image.url if first_img.image else first_img.static_url

            line_total = (unit_price + packaging_price) * quantity
            subtotal += line_total
            product_ids.append(product.id)
            category_ids.append(product.category_id)

            validated_lines.append({
                "item_type": "PRODUCT",
                "product": product,
                "variant": variant,
                "packaging": packaging,
                "title": product.title,
                "sku": sku,
                "variant_label": variant_label,
                "packaging_label": packaging_label,
                "gift_message": (entry.get("gift_message") or "")[:500],
                "image_url": img_url,
                "unit_price": unit_price,
                "packaging_price": packaging_price,
                "quantity": quantity,
                "line_total": line_total,
            })

    return {
        "lines": validated_lines,
        "subtotal": subtotal,
        "product_ids": product_ids,
        "category_ids": category_ids,
    }


def preview_cart_totals(raw_items: list, pincode: str = "", coupon_code: str = "", payment_method: str = "UPI_QR") -> dict:
    cart = validate_cart_items(raw_items)
    subtotal = cart["subtotal"]

    discount = Decimal("0.00")
    coupon_info = None
    if coupon_code:
        c_res = validate_and_calculate_coupon(coupon_code, subtotal, cart["product_ids"], cart["category_ids"])
        if c_res["valid"]:
            discount = c_res["discount"]
            coupon_info = {"code": c_res["code"], "discount": str(discount), "message": c_res["message"]}
        else:
            coupon_info = {"code": coupon_code.upper(), "discount": "0.00", "message": c_res["message"], "error": True}

    taxable_base = max(Decimal("0.00"), subtotal - discount)
    shipping_info = evaluate_shipping_for_pincode(pincode, taxable_base) if pincode else {
        "serviceable": True,
        "shipping_charge": Decimal("0.00") if taxable_base >= Decimal("3000.00") else Decimal("150.00"),
        "cod_available": PaymentSettings.get_solo().cod_enabled,
        "cod_charge": PaymentSettings.get_solo().cod_charge,
        "estimated_delivery": "2–5 business days",
    }

    shipping_charge = shipping_info["shipping_charge"] if shipping_info.get("serviceable", True) else Decimal("0.00")
    cod_charge = (
        shipping_info["cod_charge"]
        if (payment_method == "COD" and shipping_info.get("cod_available"))
        else Decimal("0.00")
    )

    ws = WebsiteSettings.get_solo()
    tax_amount = Decimal("0.00")
    if ws.tax_enabled and ws.tax_rate_percent > 0:
        tax_amount = (taxable_base * ws.tax_rate_percent / Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

    total = taxable_base + shipping_charge + cod_charge + tax_amount
    return {
        "cart": cart,
        "subtotal": subtotal,
        "discount_amount": discount,
        "coupon_info": coupon_info,
        "shipping_info": shipping_info,
        "shipping_charge": shipping_charge,
        "cod_charge": cod_charge,
        "tax_amount": tax_amount,
        "total_amount": total,
    }


@transaction.atomic
def create_guest_order(payload: dict) -> Order:
    """
    Transactional, idempotent guest checkout:
    - Prevents duplicate orders via idempotency_key
    - Independently calculates all product, hamper, coupon, shipping, COD, and tax totals
    - Reserves stock atomically with select_for_update
    - Locks coupon usage atomically
    """
    idempotency_key = (payload.get("idempotency_key") or "").strip() or None
    if idempotency_key:
        existing = Order.objects.filter(idempotency_key=idempotency_key).first()
        if existing:
            return existing

    if not payload.get("terms_accepted"):
        raise ValueError("Please accept the terms and conditions before placing your order.")

    payment_method = (payload.get("payment_method") or "UPI_QR").upper()
    if payment_method not in ("UPI_QR", "COD"):
        raise ValueError("Unsupported payment method selected.")

    pay_settings = PaymentSettings.get_solo()
    if payment_method == "UPI_QR":
        if not pay_settings.upi_enabled:
            raise ValueError("UPI payment is currently unavailable.")
        if not (pay_settings.merchant_upi_id or "").strip():
            raise ValueError("Merchant UPI payment details are not configured yet. Please contact the store.")
    if payment_method == "COD" and not pay_settings.cod_enabled:
        raise ValueError("Cash on Delivery is currently disabled.")

    pincode = (payload.get("shipping_pincode") or "").strip()
    coupon_code = (payload.get("coupon_code") or "").strip().upper()
    totals = preview_cart_totals(
        payload.get("items") or [],
        pincode=pincode,
        coupon_code=coupon_code,
        payment_method=payment_method,
    )

    if not totals["shipping_info"].get("serviceable"):
        raise ValueError(totals["shipping_info"].get("message") or "Delivery is unavailable for this pincode.")

    if payment_method == "COD" and not totals["shipping_info"].get("cod_available"):
        raise ValueError("Cash on Delivery is not available for this pincode or order amount.")

    # Lock coupon if applied
    coupon_obj = None
    if coupon_code:
        if totals["coupon_info"] and totals["coupon_info"].get("error"):
            raise ValueError(totals["coupon_info"]["message"])
        coupon_obj = Coupon.objects.select_for_update().filter(code=coupon_code, is_active=True).first()
        if not coupon_obj:
            raise ValueError("Coupon is no longer valid.")
        if coupon_obj.usage_limit is not None and coupon_obj.times_used >= coupon_obj.usage_limit:
            raise ValueError("This coupon has just reached its usage limit.")

    # Upsert guest customer & address record
    email = payload["customer_email"].strip().lower()
    phone = payload["customer_phone"].strip()
    customer = Customer.objects.filter(email=email).first()
    if customer:
        customer.full_name = payload["customer_name"].strip()
        customer.phone = phone
        customer.save(update_fields=["full_name", "phone", "updated_at"])
    else:
        customer = Customer.objects.create(
            full_name=payload["customer_name"].strip(),
            email=email,
            phone=phone,
        )

    Address.objects.create(
        customer=customer,
        house_number=payload["shipping_house_number"].strip(),
        street=payload["shipping_street"].strip(),
        landmark=(payload.get("shipping_landmark") or "").strip(),
        city=payload["shipping_city"].strip(),
        state=payload["shipping_state"].strip(),
        pincode=pincode,
        country=(payload.get("shipping_country") or "India").strip(),
    )

    initial_payment_status = "COD_PENDING" if payment_method == "COD" else "PAYMENT_PENDING"

    order = Order.objects.create(
        order_number=_generate_order_number(),
        idempotency_key=idempotency_key,
        customer=customer,
        customer_name=payload["customer_name"].strip(),
        customer_email=email,
        customer_phone=phone,
        shipping_house_number=payload["shipping_house_number"].strip(),
        shipping_street=payload["shipping_street"].strip(),
        shipping_landmark=(payload.get("shipping_landmark") or "").strip(),
        shipping_city=payload["shipping_city"].strip(),
        shipping_state=payload["shipping_state"].strip(),
        shipping_pincode=pincode,
        shipping_country=(payload.get("shipping_country") or "India").strip(),
        payment_method=payment_method,
        payment_status=initial_payment_status,
        fulfilment_status="PENDING_CONFIRMATION",
        coupon=coupon_obj,
        coupon_code_snapshot=coupon_obj.code if coupon_obj else "",
        subtotal=totals["subtotal"],
        discount_amount=totals["discount_amount"],
        shipping_charge=totals["shipping_charge"],
        cod_charge=totals["cod_charge"],
        tax_amount=totals["tax_amount"],
        total_amount=totals["total_amount"],
        customer_notes=(payload.get("customer_notes") or "").strip()[:500],
        preferred_delivery_date=payload.get("preferred_delivery_date"),
        terms_accepted=True,
        estimated_delivery_text=totals["shipping_info"].get("estimated_delivery", ""),
    )

    for line in totals["cart"]["lines"]:
        if line["item_type"] == "CUSTOM_HAMPER":
            priced = line["hamper_priced"]
            hamper_cfg = HamperConfiguration.objects.create(
                box_size=priced["box_size"],
                packaging=priced["packaging"],
                ribbon_color=priced["ribbon_color"],
                wrapping_style=priced["wrapping_style"],
                gift_message=priced["gift_message"],
                recipient_name=priced["recipient_name"],
                box_price_snapshot=priced["box_price"],
                packaging_price_snapshot=priced["packaging_price"],
                components_subtotal=priced["components_subtotal"],
                total_price=priced["total_price"],
            )
            for comp_entry in priced["items"]:
                HamperConfigurationItem.objects.create(
                    configuration=hamper_cfg,
                    component=comp_entry["component"],
                    component_name_snapshot=comp_entry["name"],
                    unit_price_snapshot=comp_entry["unit_price"],
                    quantity=comp_entry["quantity"],
                )
                reserve_stock_for_order(
                    order,
                    hamper_component=comp_entry["component"],
                    quantity=comp_entry["quantity"] * line["quantity"],
                )

            OrderItem.objects.create(
                order=order,
                item_type="CUSTOM_HAMPER",
                hamper_configuration=hamper_cfg,
                title_snapshot=line["title"],
                sku_snapshot=line["sku"],
                variant_snapshot=line["variant_label"],
                packaging_snapshot=line["packaging_label"],
                gift_message=line["gift_message"],
                image_url_snapshot=line["image_url"],
                unit_price=line["unit_price"],
                packaging_price=Decimal("0.00"),
                quantity=line["quantity"],
                line_total=line["line_total"],
            )
        else:
            reserve_stock_for_order(
                order,
                product=line["product"],
                variant=line["variant"],
                quantity=line["quantity"],
            )
            OrderItem.objects.create(
                order=order,
                item_type="PRODUCT",
                product=line["product"],
                variant=line["variant"],
                packaging=line["packaging"],
                title_snapshot=line["title"],
                sku_snapshot=line["sku"],
                variant_snapshot=line["variant_label"],
                packaging_snapshot=line["packaging_label"],
                gift_message=line["gift_message"],
                image_url_snapshot=line["image_url"],
                unit_price=line["unit_price"],
                packaging_price=line["packaging_price"],
                quantity=line["quantity"],
                line_total=line["line_total"],
            )
            Product.objects.filter(pk=line["product"].pk).update(
                popularity_score=F("popularity_score") + line["quantity"]
            )

    if coupon_obj:
        Coupon.objects.filter(pk=coupon_obj.pk).update(times_used=F("times_used") + 1)
        CouponUsage.objects.create(
            coupon=coupon_obj,
            order=order,
            customer_email=email,
            discount_applied=totals["discount_amount"],
        )

    expires_at = (
        timezone.now() + timedelta(minutes=pay_settings.payment_expiry_minutes)
        if payment_method == "UPI_QR"
        else None
    )
    payment = Payment.objects.create(
        order=order,
        method=payment_method,
        expected_amount=order.total_amount,
        status=initial_payment_status,
        expires_at=expires_at,
    )
    PaymentAudit.objects.create(
        payment=payment,
        action="CREATED",
        previous_status="",
        new_status=initial_payment_status,
        notes=f"Order placed via {payment_method}",
    )
    Shipment.objects.create(order=order)
    get_or_create_invoice(order)
    OrderStatusHistory.objects.create(
        order=order,
        previous_status="",
        new_status="PENDING_CONFIRMATION",
        category="FULFILMENT",
        note="Order created by guest checkout.",
    )

    def _post_create_notifications():
        from apps.notifications.services import notify_low_stock_products, notify_new_order

        notify_new_order(order)
        notify_low_stock_products(order)

    transaction.on_commit(_post_create_notifications)
    return order


@transaction.atomic
def cancel_order(order: Order, actor=None, note: str = "Order cancelled") -> Order:
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.fulfilment_status in ("DELIVERED", "CANCELLED", "RETURNED"):
        raise ValueError(f"Cannot cancel order in {order.fulfilment_status} state.")
    prev = order.fulfilment_status
    order.fulfilment_status = "CANCELLED"
    order.save(update_fields=["fulfilment_status", "updated_at"])
    release_order_reservations(order, reason="ORDER_CANCELLED", actor=actor)
    OrderStatusHistory.objects.create(
        order=order,
        previous_status=prev,
        new_status="CANCELLED",
        category="FULFILMENT",
        note=note,
        changed_by=actor,
    )
    return order
