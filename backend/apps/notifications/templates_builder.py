"""
Premium responsive HTML + plain-text email builders for Mrida Living India.
- Uses original golden lotus branding, warm ivory (#FAF6ED), deep olive (#252E17 / #39451F),
  and champagne gold (#C6A46B / #E6D0A2).
- Escapes EVERY user-supplied value via `django.utils.html.escape` to prevent HTML/XSS injection.
- Always produces both HTML and plain-text alternatives.
"""
import os
from decimal import Decimal
from django.utils import timezone
from django.utils.html import escape


def get_frontend_base_url() -> str:
    return (os.environ.get("FRONTEND_BASE_URL") or "https://maridalivingindia.vercel.app").rstrip("/")


def _fmt_inr(value) -> str:
    if value is None or value == "":
        return "Not specified"
    try:
        num = Decimal(str(value))
        negative = num < 0
        num = abs(num)
        whole = int(num)
        frac = num - whole
        s = str(whole)
        if len(s) > 3:
            last3 = s[-3:]
            rest = s[:-3]
            groups = []
            while len(rest) > 2:
                groups.insert(0, rest[-2:])
                rest = rest[:-2]
            if rest:
                groups.insert(0, rest)
            formatted_whole = ",".join(groups + [last3])
        else:
            formatted_whole = s
        prefix = "-₹" if negative else "₹"
        if frac == 0:
            return f"{prefix}{formatted_whole}"
        frac_str = f"{frac:.2f}"[1:]  # '.XX'
        return f"{prefix}{formatted_whole}{frac_str}"
    except Exception:
        return str(value)


def _fmt_dt(dt) -> str:
    if not dt:
        dt = timezone.now()
    local = timezone.localtime(dt)
    return local.strftime("%d %b %Y, %I:%M %p IST")


def _fmt_date(d) -> str:
    if not d:
        return "Flexible / Not specified"
    try:
        return d.strftime("%d %b %Y")
    except Exception:
        return str(d)


def _render_branded_email(
    *,
    eyebrow: str,
    title: str,
    intro: str,
    rows: list[tuple[str, str]],
    message_block_title: str = "",
    message_block_body: str = "",
    cta_label: str = "",
    cta_url: str = "",
    footer_note: str = "",
) -> tuple[str, str]:
    base_url = get_frontend_base_url()
    logo_url = f"{base_url}/images/brand/mrida-lotus-mark.webp"

    safe_eyebrow = escape(eyebrow)
    safe_title = escape(title)
    safe_intro = escape(intro)
    safe_footer = escape(
        footer_note
        or "This automated notification was sent by Mrida Living India."
    )

    row_html_parts: list[str] = []
    text_rows: list[str] = []
    for label, raw_val in rows:
        val_str = str(raw_val).strip() if raw_val is not None else ""
        if not val_str:
            val_str = "—"
        row_html_parts.append(
            f"""
            <tr>
              <td style="padding:10px 14px;border-bottom:1px solid #EDE2D2;color:#6B645A;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;width:38%;vertical-align:top;">
                {escape(label)}
              </td>
              <td style="padding:10px 14px;border-bottom:1px solid #EDE2D2;color:#252E17;font-size:14px;line-height:1.5;vertical-align:top;">
                {escape(val_str)}
              </td>
            </tr>
            """
        )
        text_rows.append(f"{label}: {val_str}")

    message_html = ""
    message_text = ""
    if message_block_body and message_block_body.strip():
        safe_msg_title = escape(message_block_title or "Additional Message")
        safe_msg_body = escape(message_block_body.strip()).replace("\n", "<br />")
        message_html = f"""
        <div style="margin-top:20px;padding:16px 18px;background-color:#FAF6ED;border:1px solid #E5D9C3;border-radius:10px;">
          <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.14em;color:#9A7B46;">
            {safe_msg_title}
          </p>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#252E17;">
            {safe_msg_body}
          </p>
        </div>
        """
        message_text = f"\n{message_block_title or 'Additional Message'}:\n{message_block_body.strip()}\n"

    cta_html = ""
    cta_text = ""
    if cta_label and cta_url:
        cta_html = f"""
        <div style="margin-top:26px;text-align:center;">
          <a href="{escape(cta_url)}" style="display:inline-block;background-color:#39451F;color:#FAF6ED;text-decoration:none;font-size:13px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;padding:13px 28px;border-radius:999px;border:1px solid #C6A46B;">
            {escape(cta_label)}
          </a>
        </div>
        """
        cta_text = f"\n{cta_label}: {cta_url}\n"

    html_body = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>{safe_title}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4EFE6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#252E17;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4EFE6;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#FFFFFF;border:1px solid #E5D9C3;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(37,46,23,0.08);">
          <!-- Header -->
          <tr>
            <td style="background-color:#252E17;padding:26px 28px;text-align:center;border-bottom:3px solid #C6A46B;">
              <img src="{escape(logo_url)}" alt="Mrida Living India" width="46" height="46" style="display:block;margin:0 auto 10px auto;border-radius:50%;" />
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:0.14em;text-transform:uppercase;color:#FAF6ED;">
                Mrida Living India
              </p>
              <p style="margin:6px 0 0 0;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#E6D0A2;">
                {safe_eyebrow}
              </p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:28px 28px 24px 28px;">
              <h1 style="margin:0 0 10px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:500;color:#252E17;line-height:1.3;">
                {safe_title}
              </h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#575148;">
                {safe_intro}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #EDE2D2;border-radius:10px;overflow:hidden;">
                {''.join(row_html_parts)}
              </table>
              {message_html}
              {cta_html}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color:#FAF6ED;padding:18px 28px;border-top:1px solid #EDE2D2;text-align:center;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#6B645A;">
                {safe_footer}
              </p>
              <p style="margin:6px 0 0 0;font-size:11px;color:#9A7B46;">
                Mrida Living India &middot; Artisanal Luxury Gifting
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    text_body = (
        f"MRIDA LIVING INDIA — {eyebrow.upper()}\n"
        f"{title}\n\n"
        f"{intro}\n\n"
        + "\n".join(text_rows)
        + f"\n{message_text}{cta_text}\n"
        f"--\n{footer_note or 'This automated notification was sent by Mrida Living India.'}\n"
    )
    return html_body, text_body


def build_wedding_enquiry_email(enquiry) -> tuple[str, str, str, str]:
    ref = f"WED-{enquiry.id:05d}"
    base_url = get_frontend_base_url()
    admin_url = f"{base_url}/admin/enquiries/wedding"
    delivery_dt = enquiry.required_delivery_date or enquiry.event_date
    custom_parts = [
        f"Colour Theme: {enquiry.preferred_color_theme}" if enquiry.preferred_color_theme else "",
        f"Packaging: {enquiry.packaging_preferences}" if enquiry.packaging_preferences else "",
        f"Greeting Card: {enquiry.greeting_card_requirements}" if enquiry.greeting_card_requirements else "",
        f"Customisation: {enquiry.customisation_preferences}" if enquiry.customisation_preferences else "",
    ]
    custom_summary = " | ".join([p for p in custom_parts if p]) or "Standard curation"
    occasion_label = enquiry.event_type or "Wedding Gifting"
    if enquiry.couple_or_family_name:
        occasion_label = f"{occasion_label} ({enquiry.couple_or_family_name})"
    if enquiry.event_city:
        occasion_label = f"{occasion_label} — {enquiry.event_city}"

    est_total = (
        f"{_fmt_inr(enquiry.estimated_total_budget)} (Indicative estimate only)"
        if enquiry.estimated_total_budget is not None
        else (enquiry.estimated_budget or "Not specified")
    )

    subject = f"[{ref}] New Wedding Bulk Enquiry — {enquiry.customer_name} ({enquiry.required_quantity} hampers)"
    rows = [
        ("Enquiry Reference", ref),
        ("Customer Full Name", enquiry.customer_name),
        ("Customer Email", enquiry.email),
        ("Contact Number", enquiry.phone),
        ("Occasion / Family & City", occasion_label),
        ("Selected Gifting Collection", enquiry.selected_collection or "Bespoke / Not specified"),
        ("Required Quantity", f"{enquiry.required_quantity} hampers"),
        ("Budget per Hamper", _fmt_inr(enquiry.budget_per_hamper) if enquiry.budget_per_hamper else enquiry.estimated_budget),
        ("Estimated Total Budget", est_total),
        ("Preferred Delivery Date", _fmt_date(delivery_dt)),
        ("Customization Requirements", custom_summary),
        ("Submitted At", _fmt_dt(enquiry.created_at)),
    ]
    html_body, text_body = _render_branded_email(
        eyebrow="Wedding Bulk Enquiry",
        title=f"New Wedding Enquiry · {ref}",
        intro="A customer has submitted a new wedding bulk gifting enquiry on Mrida Living India. Reply directly to this email to reach the customer.",
        rows=rows,
        message_block_title="Additional Customer Instructions",
        message_block_body=enquiry.additional_message,
        cta_label="Open Wedding Enquiries in Admin",
        cta_url=admin_url,
        footer_note="Hit Reply to contact the customer directly via Reply-To.",
    )
    return ref, subject, html_body, text_body


def build_corporate_enquiry_email(enquiry) -> tuple[str, str, str, str]:
    is_event = getattr(enquiry, "gifting_segment", "CORPORATE") == "EVENT_HOSPITALITY"
    prefix = "EVH" if is_event else "CORP"
    segment_title = "Event & Hospitality" if is_event else "Corporate"
    ref = f"{prefix}-{enquiry.id:05d}"
    base_url = get_frontend_base_url()
    admin_url = f"{base_url}/admin/enquiries" if is_event else f"{base_url}/admin/enquiries/corporate"

    custom_parts = [
        f"Logo Customization: {enquiry.logo_customization_requirements}" if enquiry.logo_customization_requirements else "",
        f"Branding: {enquiry.custom_branding_requirements}" if enquiry.custom_branding_requirements else "",
        f"Packaging: {enquiry.packaging_preferences}" if enquiry.packaging_preferences else "",
        f"Colour Theme: {enquiry.preferred_color_theme}" if enquiry.preferred_color_theme else "",
    ]
    custom_summary = " | ".join([p for p in custom_parts if p]) or "Standard corporate presentation"
    company_occasion = enquiry.company_name
    if enquiry.gifting_occasion:
        company_occasion = f"{enquiry.company_name} ({enquiry.gifting_occasion})"

    est_total = (
        f"{_fmt_inr(enquiry.estimated_total_budget)} (Indicative estimate only)"
        if enquiry.estimated_total_budget is not None
        else (enquiry.estimated_budget or "Custom quotation")
    )

    subject = f"[{ref}] New {segment_title} Bulk Enquiry — {enquiry.company_name} ({enquiry.required_quantity} hampers)"
    rows = [
        ("Enquiry Reference", ref),
        ("Customer Full Name", enquiry.customer_name),
        ("Customer Email", enquiry.email),
        ("Contact Number", enquiry.phone),
        ("Company / Occasion", company_occasion),
        ("Selected Gifting Collection", enquiry.selected_collection or "Bespoke / Not specified"),
        ("Required Quantity", f"{enquiry.required_quantity} hampers"),
        ("Budget per Hamper", _fmt_inr(enquiry.budget_per_hamper) if enquiry.budget_per_hamper else enquiry.estimated_budget),
        ("Estimated Total Budget", est_total),
        ("Preferred Delivery Date", _fmt_date(enquiry.required_delivery_date)),
        ("Customization Requirements", custom_summary),
        ("Submitted At", _fmt_dt(enquiry.created_at)),
    ]
    html_body, text_body = _render_branded_email(
        eyebrow=f"{segment_title} Bulk Enquiry",
        title=f"New {segment_title} Enquiry · {ref}",
        intro=f"A business client has submitted a new {segment_title.lower()} bulk gifting enquiry on Mrida Living India. Reply directly to this email to reach the client.",
        rows=rows,
        message_block_title="Additional Client Instructions",
        message_block_body=enquiry.additional_message,
        cta_label="Open Enquiries in Admin",
        cta_url=admin_url,
        footer_note="Hit Reply to contact the client directly via Reply-To.",
    )
    return ref, subject, html_body, text_body


def build_contact_enquiry_email(enquiry) -> tuple[str, str, str, str]:
    ref = f"CONT-{enquiry.id:05d}"
    base_url = get_frontend_base_url()
    admin_url = f"{base_url}/admin/enquiries/contact"
    subject = f"[{ref}] New Contact Message — {enquiry.subject or enquiry.full_name}"
    rows = [
        ("Enquiry Reference", ref),
        ("Customer Full Name", enquiry.full_name),
        ("Customer Email", enquiry.email),
        ("Contact Number", enquiry.phone or "Not provided"),
        ("Subject", enquiry.subject or "General Enquiry"),
        ("Submitted At", _fmt_dt(enquiry.created_at)),
    ]
    html_body, text_body = _render_branded_email(
        eyebrow="General Contact Enquiry",
        title=f"New Contact Message · {ref}",
        intro="A visitor submitted a message via the Mrida Living India Contact page.",
        rows=rows,
        message_block_title="Customer Message",
        message_block_body=enquiry.message,
        cta_label="Open Contact Inbox in Admin",
        cta_url=admin_url,
        footer_note="Hit Reply to respond directly to the visitor via Reply-To.",
    )
    return ref, subject, html_body, text_body


def build_customer_feedback_email(feedback) -> tuple[str, str, str, str]:
    ref = f"FB-{feedback.id:05d}"
    base_url = get_frontend_base_url()
    admin_url = f"{base_url}/admin/feedback"
    stars = "★" * int(feedback.rating) + "☆" * (5 - int(feedback.rating))
    category_label = feedback.get_category_display()
    subject = f"[{ref}] New Customer Feedback ({feedback.rating}/5 ★) — {feedback.customer_name}"
    rows = [
        ("Feedback Reference", ref),
        ("Customer Name", feedback.customer_name),
        ("Phone Number", feedback.phone or "Not provided"),
        ("Overall Rating", f"{stars} ({feedback.rating} / 5)"),
        ("Category", category_label),
        ("Visibility", "Private (Admin Only — publish anytime from Admin Dashboard)"),
        ("Submitted At", _fmt_dt(feedback.created_at)),
    ]
    html_body, text_body = _render_branded_email(
        eyebrow="Customer Feedback",
        title=f"New {feedback.rating}-Star Feedback · {ref}",
        intro="A customer has submitted new feedback on Mrida Living India. It is private by default; you can review or publish it to the website from your Admin Dashboard.",
        rows=rows,
        message_block_title="Customer Feedback & Suggestions",
        message_block_body=feedback.message,
        cta_label="Open Customer Feedback in Admin",
        cta_url=admin_url,
        footer_note="Manage or publish customer feedback anytime in Admin Studio -> Customer Feedback.",
    )
    return ref, subject, html_body, text_body


def build_merchant_order_email(order, event_type: str, extra: dict | None = None) -> tuple[str, str, str]:
    extra = extra or {}
    base_url = get_frontend_base_url()
    admin_url = f"{base_url}/admin/orders"
    if event_type == "MERCHANT_UTR_SUBMITTED":
        subject = f"[Order {order.order_number}] UPI Payment Reference Submitted for Verification"
        rows = [
            ("Order Number", order.order_number),
            ("Customer Name", order.customer_name),
            ("Order Total", _fmt_inr(order.total_amount)),
            ("Submitted UTR Reference", extra.get("utr_number") or "Submitted in Admin"),
            ("Payment Status", "Payment Under Manual Review"),
            ("Submitted At", _fmt_dt(timezone.now())),
        ]
        html_body, text_body = _render_branded_email(
            eyebrow="Merchant Payment Alert",
            title=f"UTR Verification Needed · {order.order_number}",
            intro="A customer has submitted a UPI transaction reference for manual bank verification. Review and approve/reject in the Admin Payments screen.",
            rows=rows,
            cta_label="Review Payment in Admin",
            cta_url=f"{base_url}/admin/payments",
        )
        return subject, html_body, text_body

    subject = f"[Order {order.order_number}] New Customer Order Received ({_fmt_inr(order.total_amount)})"
    rows = [
        ("Order Number", order.order_number),
        ("Customer Name", order.customer_name),
        ("Customer Email", order.customer_email),
        ("Contact Number", order.customer_phone),
        ("Payment Method", order.payment_method),
        ("Payment Status", order.payment_status),
        ("Order Total", _fmt_inr(order.total_amount)),
        ("Delivery City", f"{order.shipping_city}, {order.shipping_state} — {order.shipping_pincode}"),
        ("Placed At", _fmt_dt(order.created_at)),
    ]
    html_body, text_body = _render_branded_email(
        eyebrow="New Storefront Order",
        title=f"New Order · {order.order_number}",
        intro="A new storefront order has been placed on Mrida Living India.",
        rows=rows,
        cta_label="View Order in Admin",
        cta_url=admin_url,
    )
    return subject, html_body, text_body


def build_low_stock_email(product_title: str, sku: str, remaining_qty: int, threshold: int) -> tuple[str, str, str]:
    base_url = get_frontend_base_url()
    subject = f"[Low Stock Alert] {product_title} ({sku}) — {remaining_qty} left"
    rows = [
        ("Product", product_title),
        ("SKU", sku),
        ("Remaining Stock", str(remaining_qty)),
        ("Low-Stock Threshold", str(threshold)),
        ("Detected At", _fmt_dt(timezone.now())),
    ]
    html_body, text_body = _render_branded_email(
        eyebrow="Inventory Alert",
        title=f"Low Stock Alert · {product_title}",
        intro="An item in your Mrida Living India catalogue has reached or fallen below its configured low-stock threshold.",
        rows=rows,
        cta_label="Open Inventory in Admin",
        cta_url=f"{base_url}/admin/inventory",
    )
    return subject, html_body, text_body


def build_customer_order_email(order, event_type: str, extra: dict | None = None) -> tuple[str, str, str]:
    extra = extra or {}
    base_url = get_frontend_base_url()
    track_url = f"{base_url}/track-order"

    if event_type == "CUSTOMER_PAYMENT_VERIFIED":
        subject = f"Payment Confirmed for Your Mrida Living Order {order.order_number}"
        title = "Your Payment Is Verified"
        intro = f"Dear {order.customer_name}, we have verified your payment for order {order.order_number}. Our studio is now preparing your hamper with care."
        rows = [
            ("Order Number", order.order_number),
            ("Amount Verified", _fmt_inr(order.total_amount)),
            ("Order Status", "Confirmed"),
        ]
    elif event_type == "CUSTOMER_PAYMENT_REJECTED":
        subject = f"Action Needed: Payment Verification Update for Order {order.order_number}"
        title = "Payment Verification Could Not Be Completed"
        intro = f"Dear {order.customer_name}, we could not verify the payment reference submitted for order {order.order_number}. Please review the note below or contact our studio."
        rows = [
            ("Order Number", order.order_number),
            ("Status", "Payment Verification Pending / Re-submission Required"),
            ("Note", extra.get("reason") or "Please verify your UPI reference number and re-submit."),
        ]
    elif event_type == "CUSTOMER_SHIPMENT_DISPATCHED":
        subject = f"Your Mrida Living Order {order.order_number} Has Been Dispatched"
        title = "Your Order Is On Its Way"
        intro = f"Dear {order.customer_name}, your curated hamper for order {order.order_number} has been dispatched."
        rows = [
            ("Order Number", order.order_number),
            ("Courier Partner", extra.get("courier_name") or "Courier Partner"),
            ("Tracking / AWB Number", extra.get("tracking_number") or "Available on Track Order page"),
        ]
        if extra.get("tracking_url"):
            track_url = extra["tracking_url"]
    elif event_type == "CUSTOMER_TRACKING_UPDATED":
        subject = f"Delivery Update for Your Mrida Living Order {order.order_number}"
        title = "Shipment Tracking Updated"
        intro = f"Dear {order.customer_name}, there is a new shipping update for your order {order.order_number}."
        rows = [
            ("Order Number", order.order_number),
            ("Courier Partner", extra.get("courier_name") or "Courier Partner"),
            ("Tracking / AWB Number", extra.get("tracking_number") or "—"),
            ("Current Status", extra.get("shipment_status") or "In Transit"),
        ]
        if extra.get("tracking_url"):
            track_url = extra["tracking_url"]
    elif event_type == "CUSTOMER_ORDER_DELIVERED":
        subject = f"Delivered: Your Mrida Living Order {order.order_number}"
        title = "Your Order Has Been Delivered"
        intro = f"Dear {order.customer_name}, your Mrida Living India order {order.order_number} has been delivered. We hope it brings warmth to your celebration."
        rows = [
            ("Order Number", order.order_number),
            ("Delivery Status", "Delivered"),
        ]
    else:
        subject = f"Order Confirmed — Mrida Living India ({order.order_number})"
        title = "Your Order Is Confirmed"
        intro = f"Dear {order.customer_name}, thank you for choosing Mrida Living India. Your order {order.order_number} is confirmed."
        rows = [
            ("Order Number", order.order_number),
            ("Order Total", _fmt_inr(order.total_amount)),
            ("Delivery Destination", f"{order.shipping_city}, {order.shipping_state}"),
        ]

    html_body, text_body = _render_branded_email(
        eyebrow="Order Update",
        title=title,
        intro=intro,
        rows=rows,
        cta_label="Track Your Order",
        cta_url=track_url,
        footer_note="If you have any questions about your order, simply reply to this email.",
    )
    return subject, html_body, text_body


def build_test_email(recipient: str, actor_email: str) -> tuple[str, str, str]:
    base_url = get_frontend_base_url()
    subject = "Mrida Living India — Test Email Configuration Verification"
    rows = [
        ("SMTP Provider", "Gmail SMTP (smtp.gmail.com · Port 587 · STARTTLS)"),
        ("Recipient", recipient),
        ("Triggered By", actor_email or "Super Administrator"),
        ("Timestamp", _fmt_dt(timezone.now())),
    ]
    html_body, text_body = _render_branded_email(
        eyebrow="SMTP Configuration Test",
        title="Email Notifications Are Working",
        intro="This test email confirms that your Mrida Living India backend successfully authenticated with Gmail SMTP and submitted this message for delivery.",
        rows=rows,
        cta_label="Open Email & Notification Settings",
        cta_url=f"{base_url}/admin/settings/notifications",
        footer_note="Note: SMTP server acceptance confirms authentication and submission, though final inbox placement depends on recipient mail filters.",
    )
    return subject, html_body, text_body
