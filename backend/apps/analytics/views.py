import csv
from datetime import timedelta
from decimal import Decimal
from django.db.models import Count, F, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import capability_permission
from apps.catalogue.models import Product
from apps.core_utils import sanitize_csv_cell
from apps.customers.models import Customer
from apps.enquiries.models import CorporateEnquiry, WeddingEnquiry
from apps.orders.models import Order, OrderItem
from apps.payments.models import Payment


def _parse_date_range(request):
    days = int(request.query_params.get("days", 30))
    date_from = request.query_params.get("date_from")
    date_to = request.query_params.get("date_to")
    if date_from and date_to:
        return date_from, date_to
    end = timezone.now().date()
    start = end - timedelta(days=max(1, min(days, 365)))
    return str(start), str(end)


class AdminDashboardOverviewView(APIView):
    permission_classes = [capability_permission("can_view_reports")]

    def get(self, request):
        date_from, date_to = _parse_date_range(request)
        orders_qs = Order.objects.filter(created_at__date__gte=date_from, created_at__date__lte=date_to)
        confirmed_orders = orders_qs.filter(payment_status__in=["PAID", "COD_COLLECTED"]).exclude(
            fulfilment_status="CANCELLED"
        )

        confirmed_revenue = confirmed_orders.aggregate(total=Sum("total_amount"))["total"] or Decimal("0.00")
        pending_payments = Payment.objects.filter(status__in=["PAYMENT_PENDING", "PAYMENT_UNDER_REVIEW"]).count()
        low_stock_products = Product.objects.filter(
            is_archived=False, stock_quantity__lte=F("low_stock_threshold")
        ).count()
        products_in_stock = Product.objects.filter(is_archived=False, is_active=True, stock_quantity__gt=0).count()
        pending_enquiries = (
            CorporateEnquiry.objects.filter(status="NEW").count()
            + WeddingEnquiry.objects.filter(status="NEW").count()
        )

        # Daily revenue chart
        daily_rev = (
            confirmed_orders.annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(revenue=Sum("total_amount"), orders=Count("id"))
            .order_by("day")
        )

        # Sales by category
        category_sales = (
            OrderItem.objects.filter(
                order__in=confirmed_orders, product__isnull=False
            )
            .values(category_name=F("product__category__name"))
            .annotate(revenue=Sum("line_total"), units=Sum("quantity"))
            .order_by("-revenue")
        )

        # Payment method breakdown
        payment_breakdown = (
            orders_qs.values("payment_method")
            .annotate(count=Count("id"), amount=Sum("total_amount"))
            .order_by("-count")
        )

        # Top-selling products
        top_products = (
            OrderItem.objects.filter(order__in=confirmed_orders)
            .values("title_snapshot", "sku_snapshot")
            .annotate(units_sold=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-revenue")[:8]
        )

        recent_orders = [
            {
                "id": o.id,
                "order_number": o.order_number,
                "customer_name": o.customer_name,
                "payment_method": o.payment_method,
                "payment_status": o.payment_status,
                "fulfilment_status": o.fulfilment_status,
                "total_amount": str(o.total_amount),
                "created_at": o.created_at,
            }
            for o in Order.objects.order_by("-created_at")[:8]
        ]

        return Response({
            "date_from": date_from,
            "date_to": date_to,
            "kpis": {
                "total_orders": orders_qs.count(),
                "confirmed_revenue": str(confirmed_revenue),
                "pending_payments": pending_payments,
                "total_customers": Customer.objects.count(),
                "products_in_stock": products_in_stock,
                "low_stock_products": low_stock_products,
                "pending_enquiries": pending_enquiries,
            },
            "revenue_chart": [
                {"date": str(r["day"]), "revenue": float(r["revenue"] or 0), "orders": r["orders"]}
                for r in daily_rev
            ],
            "sales_by_category": [
                {"category": c["category_name"] or "Custom Hampers", "revenue": float(c["revenue"] or 0), "units": c["units"]}
                for c in category_sales
            ],
            "payment_breakdown": [
                {"method": p["payment_method"], "count": p["count"], "amount": float(p["amount"] or 0)}
                for p in payment_breakdown
            ],
            "top_products": [
                {
                    "title": t["title_snapshot"],
                    "sku": t["sku_snapshot"],
                    "units_sold": t["units_sold"],
                    "revenue": float(t["revenue"] or 0),
                }
                for t in top_products
            ],
            "recent_orders": recent_orders,
        })


class AdminReportExportView(APIView):
    permission_classes = [capability_permission("can_view_reports")]

    def get(self, request):
        report_type = (request.query_params.get("type") or "sales").lower()
        date_from, date_to = _parse_date_range(request)

        resp = HttpResponse(content_type="text/csv")
        resp["Content-Disposition"] = f'attachment; filename="mrida_{report_type}_report.csv"'
        writer = csv.writer(resp)

        if report_type == "inventory":
            writer.writerow(["SKU", "Product", "Category", "Stock", "Low Stock Threshold", "Status"])
            for p in Product.objects.select_related("category").filter(is_archived=False):
                writer.writerow([
                    sanitize_csv_cell(p.sku),
                    sanitize_csv_cell(p.title),
                    sanitize_csv_cell(p.category.name),
                    p.stock_quantity,
                    p.low_stock_threshold,
                    "LOW STOCK" if p.stock_quantity <= p.low_stock_threshold else "OK",
                ])
        elif report_type == "payments":
            writer.writerow(["Order Number", "Method", "Status", "Expected (INR)", "Verified (INR)", "Approved UTR", "Verified By", "Verified At"])
            for p in Payment.objects.select_related("order", "verified_by").filter(
                created_at__date__gte=date_from, created_at__date__lte=date_to
            ):
                writer.writerow([
                    sanitize_csv_cell(p.order.order_number),
                    sanitize_csv_cell(p.method),
                    sanitize_csv_cell(p.status),
                    str(p.expected_amount),
                    str(p.verified_amount or ""),
                    sanitize_csv_cell(p.approved_utr or ""),
                    sanitize_csv_cell(p.verified_by.email if p.verified_by else ""),
                    p.verified_at.strftime("%Y-%m-%d %H:%M") if p.verified_at else "",
                ])
        else:
            writer.writerow(["Order Number", "Date", "Customer", "Payment Method", "Payment Status", "Fulfilment", "Subtotal", "Discount", "Shipping", "Total (INR)"])
            qs = Order.objects.filter(created_at__date__gte=date_from, created_at__date__lte=date_to)
            for o in qs:
                writer.writerow([
                    sanitize_csv_cell(o.order_number),
                    o.created_at.strftime("%Y-%m-%d %H:%M"),
                    sanitize_csv_cell(o.customer_name),
                    sanitize_csv_cell(o.payment_method),
                    sanitize_csv_cell(o.payment_status),
                    sanitize_csv_cell(o.fulfilment_status),
                    str(o.subtotal),
                    str(o.discount_amount),
                    str(o.shipping_charge),
                    str(o.total_amount),
                ])
        return resp
