from decimal import Decimal
from apps.catalogue.models import GiftPackaging
from apps.hampers.models import HamperBoxSize, HamperComponent


def validate_and_price_hamper(payload: dict) -> dict:
    """
    Independently validates box size, item limits, stock, packaging, and computes
    the authoritative server-side hamper price.
    """
    box_size_id = payload.get("box_size_id")
    box = HamperBoxSize.objects.filter(pk=box_size_id, is_active=True).first()
    if not box:
        raise ValueError("Selected hamper box size is unavailable.")

    raw_items = payload.get("items") or []
    if not isinstance(raw_items, list) or not raw_items:
        raise ValueError("Please select at least the minimum required items for your hamper.")

    packaging = None
    packaging_id = payload.get("packaging_id")
    if packaging_id:
        packaging = GiftPackaging.objects.filter(pk=packaging_id, is_active=True).first()
        if not packaging:
            raise ValueError("Selected gift packaging option is unavailable.")

    total_qty = 0
    components_subtotal = Decimal("0.00")
    validated_items = []

    comp_ids = [int(i["component_id"]) for i in raw_items if i.get("component_id")]
    comp_map = {
        c.id: c
        for c in HamperComponent.objects.filter(id__in=comp_ids, is_active=True)
    }

    for entry in raw_items:
        cid = int(entry.get("component_id", 0))
        qty = int(entry.get("quantity", 0))
        if qty <= 0:
            continue
        comp = comp_map.get(cid)
        if not comp:
            raise ValueError(f"Hamper item #{cid} is no longer available.")
        if qty > comp.max_per_hamper:
            raise ValueError(f"Maximum {comp.max_per_hamper} units allowed for {comp.name} per hamper.")
        if comp.stock_quantity < qty:
            raise ValueError(f"Only {comp.stock_quantity} left in stock for {comp.name}.")

        line_total = comp.price * qty
        components_subtotal += line_total
        total_qty += qty
        validated_items.append({
            "component": comp,
            "component_id": comp.id,
            "name": comp.name,
            "category": comp.component_category,
            "unit_price": comp.price,
            "quantity": qty,
            "line_total": line_total,
            "image_url": comp.image.url if comp.image else comp.image_static_url,
        })

    if total_qty < box.min_items:
        raise ValueError(f"{box.name} requires at least {box.min_items} items (currently {total_qty}).")
    if total_qty > box.max_items:
        raise ValueError(f"{box.name} can hold at most {box.max_items} items (currently {total_qty}).")

    packaging_price = packaging.price if packaging else Decimal("0.00")
    total_price = box.base_price + packaging_price + components_subtotal

    return {
        "box_size": box,
        "packaging": packaging,
        "ribbon_color": (payload.get("ribbon_color") or "Champagne Gold Satin")[:80],
        "wrapping_style": (payload.get("wrapping_style") or "Signature Olive Linen")[:100],
        "gift_message": (payload.get("gift_message") or "")[:500],
        "recipient_name": (payload.get("recipient_name") or "")[:140],
        "items": validated_items,
        "total_items_count": total_qty,
        "box_price": box.base_price,
        "packaging_price": packaging_price,
        "components_subtotal": components_subtotal,
        "total_price": total_price,
    }
