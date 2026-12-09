from io import BytesIO
from pathlib import Path
from django.conf import settings
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image as RLImage, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from apps.cms.models import WebsiteSettings
from apps.invoices.models import Invoice


from django.db import OperationalError

def get_or_create_invoice(order) -> Invoice:
    existing = Invoice.objects.filter(order=order).first()
    if existing is not None:
        return existing
    ws = WebsiteSettings.objects.filter(pk=1).first() or WebsiteSettings(pk=1)
    year = (order.created_at or timezone.now()).year
    inv_num = f"MLI-{year}-{order.pk:05d}"
    defaults = {
        "invoice_number": inv_num,
        "business_name_snapshot": ws.legal_business_name or ws.brand_name,
        "business_address_snapshot": ws.studio_address,
        "business_email_snapshot": ws.contact_email,
        "business_phone_snapshot": ws.contact_phone,
        "tax_identifier_snapshot": ws.gst_number,
        "tax_rate_percent_snapshot": ws.tax_rate_percent if ws.tax_enabled else 0,
        "notes": ws.invoice_footer_note,
    }
    try:
        invoice, _ = Invoice.objects.get_or_create(order=order, defaults=defaults)
        return invoice
    except OperationalError:
        # Read-only database fallback: render deterministic snapshot without writing
        return Invoice(order=order, issued_at=order.created_at or timezone.now(), **defaults)


def render_invoice_pdf(order) -> bytes:
    invoice = get_or_create_invoice(order)
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm
    )
    styles = getSampleStyleSheet()
    olive = colors.HexColor("#39451F")
    gold = colors.HexColor("#C6A46B")
    ivory = colors.HexColor("#FAF6ED")
    dark = colors.HexColor("#29251F")

    brand_style = ParagraphStyle("Brand", parent=styles["Heading1"], fontSize=20, textColor=olive, spaceAfter=2)
    sub_style = ParagraphStyle("Sub", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#66615A"))
    normal = ParagraphStyle("Body", parent=styles["Normal"], fontSize=9.5, textColor=dark, leading=13)
    bold = ParagraphStyle("BoldBody", parent=normal, fontName="Helvetica-Bold")

    story = []
    logo_path = Path(settings.BASE_DIR) / "static" / "images" / "mrida-lotus-mark.png"
    if logo_path.exists():
        lotus_img = RLImage(str(logo_path), width=18 * mm, height=11.3 * mm)
        header_tbl = Table(
            [[lotus_img, [Paragraph(invoice.business_name_snapshot, brand_style), Paragraph("Your Vision, Beautifully Curated.", sub_style)]]],
            colWidths=[22 * mm, 152 * mm],
        )
        header_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0)]))
        story.append(header_tbl)
    else:
        story.append(Paragraph(invoice.business_name_snapshot, brand_style))
        story.append(Paragraph("Your Vision, Beautifully Curated.", sub_style))
    if invoice.business_address_snapshot:
        story.append(Paragraph(invoice.business_address_snapshot.replace("\n", ", "), sub_style))
    contact_bits = [b for b in [invoice.business_email_snapshot, invoice.business_phone_snapshot] if b]
    if contact_bits:
        story.append(Paragraph(" | ".join(contact_bits), sub_style))
    if invoice.tax_identifier_snapshot:
        story.append(Paragraph(f"Tax / GSTIN: {invoice.tax_identifier_snapshot}", sub_style))
    story.append(Spacer(1, 8 * mm))

    meta_data = [
        [
            Paragraph(f"<b>INVOICE</b><br/>{invoice.invoice_number}", normal),
            Paragraph(f"<b>ORDER NUMBER</b><br/>{order.order_number}", normal),
            Paragraph(f"<b>INVOICE DATE</b><br/>{invoice.issued_at.strftime('%d %b %Y')}", normal),
            Paragraph(f"<b>PAYMENT STATUS</b><br/>{order.get_payment_status_display()}", normal),
        ]
    ]
    meta_table = Table(meta_data, colWidths=[44 * mm, 44 * mm, 42 * mm, 44 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), ivory),
                ("BOX", (0, 0), (-1, -1), 0.6, gold),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(meta_table)
    story.append(Spacer(1, 6 * mm))

    bill_addr = (
        f"<b>Billed &amp; Shipped To:</b><br/>"
        f"{order.customer_name}<br/>"
        f"{order.shipping_house_number}, {order.shipping_street}<br/>"
        f"{(order.shipping_landmark + '<br/>') if order.shipping_landmark else ''}"
        f"{order.shipping_city}, {order.shipping_state} - {order.shipping_pincode}, {order.shipping_country}<br/>"
        f"Email: {order.customer_email} | Phone: {order.customer_phone}<br/>"
        f"Payment Method: {order.get_payment_method_display()}"
    )
    story.append(Paragraph(bill_addr, normal))
    story.append(Spacer(1, 6 * mm))

    rows = [[
        Paragraph("<b>Item</b>", bold),
        Paragraph("<b>Qty</b>", bold),
        Paragraph("<b>Unit Price</b>", bold),
        Paragraph("<b>Packaging</b>", bold),
        Paragraph("<b>Total (INR)</b>", bold),
    ]]
    for item in order.items.select_related("hamper_configuration").prefetch_related("hamper_configuration__items").all():
        desc = item.title_snapshot
        if item.variant_snapshot:
            desc += f" ({item.variant_snapshot})"
        if item.packaging_snapshot:
            desc += f"<br/><font size=8 color='#66615A'>Packaging: {item.packaging_snapshot}</font>"
        if item.hamper_configuration:
            hc = item.hamper_configuration
            comp_str = ", ".join(f"{c.component_name_snapshot} x{c.quantity}" for c in hc.items.all())
            desc += f"<br/><font size=8 color='#66615A'>Custom Hamper ({hc.ribbon_color}): {comp_str}</font>"
        rows.append([
            Paragraph(desc, normal),
            str(item.quantity),
            f"Rs. {item.unit_price:,.2f}",
            f"Rs. {item.packaging_price:,.2f}",
            f"Rs. {item.line_total:,.2f}",
        ])

    item_table = Table(rows, colWidths=[80 * mm, 16 * mm, 26 * mm, 24 * mm, 28 * mm])
    item_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), olive),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#D8CFC0")),
                ("ALIGN", (1, 1), (-1, -1), "RIGHT"),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(item_table)
    story.append(Spacer(1, 5 * mm))

    summary_rows = [
        ["Subtotal", f"Rs. {order.subtotal:,.2f}"],
    ]
    if order.discount_amount > 0:
        summary_rows.append([f"Discount ({order.coupon_code_snapshot or 'Promo'})", f"- Rs. {order.discount_amount:,.2f}"])
    summary_rows.append(["Shipping", "Complimentary" if order.shipping_charge == 0 else f"Rs. {order.shipping_charge:,.2f}"])
    if order.cod_charge > 0:
        summary_rows.append(["COD Handling Fee", f"Rs. {order.cod_charge:,.2f}"])
    if order.tax_amount > 0:
        summary_rows.append([f"Tax ({invoice.tax_rate_percent_snapshot}%)", f"Rs. {order.tax_amount:,.2f}"])
    summary_rows.append(["Grand Total", f"Rs. {order.total_amount:,.2f}"])

    sum_table = Table(summary_rows, colWidths=[126 * mm, 48 * mm])
    sum_table.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("TEXTCOLOR", (0, -1), (-1, -1), olive),
                ("LINEABOVE", (0, -1), (-1, -1), 0.8, gold),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(sum_table)
    story.append(Spacer(1, 10 * mm))
    if invoice.notes:
        story.append(Paragraph(invoice.notes, sub_style))

    doc.build(story)
    return buf.getvalue()
