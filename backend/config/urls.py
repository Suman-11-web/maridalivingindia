from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from apps.accounts.permissions import IsAdminStaff
from apps.accounts.views import (
    AdminCSRFTokenView,
    AdminChangePasswordView,
    AdminLoginView,
    AdminLogoutView,
    AdminMeView,
    AdminStaffRoleViewSet,
    AdminStaffUserViewSet,
)
from apps.analytics.views import AdminDashboardOverviewView, AdminReportExportView
from apps.audit.views import AdminActivityLogListView
from apps.catalogue.views import (
    AdminCategoryViewSet,
    AdminInventoryView,
    AdminPackagingViewSet,
    AdminProductViewSet,
    AdminVariantViewSet,
    PublicCategoryDetailView,
    PublicCategoryListView,
    PublicOccasionListView,
    PublicPackagingListView,
    PublicProductDetailView,
    PublicProductListView,
)
from apps.cms.views import (
    AdminBannerViewSet,
    AdminContentPageViewSet,
    AdminHomepageSectionViewSet,
    AdminTestimonialViewSet,
    AdminWebsiteSettingsView,
    PublicBannerListView,
    PublicCataloguePDFView,
    PublicContentPageDetailView,
    PublicWebsiteSettingsView,
)
from apps.cms.sitemap import PublicSitemapXMLView
from apps.coupons.views import AdminCouponViewSet, PublicCouponValidateView
from apps.customers.views import AdminCustomerViewSet
from apps.enquiries.views import (
    AdminBulkEnquiryExportCSVView,
    AdminBulkEnquiryListView,
    AdminContactEnquiryViewSet,
    AdminCorporateEnquiryViewSet,
    AdminCustomerFeedbackViewSet,
    AdminWeddingEnquiryViewSet,
    PublicContactCreateView,
    PublicCorporateEnquiryCreateView,
    PublicCustomerFeedbackCreateView,
    PublicCustomerFeedbackListView,
    PublicWeddingEnquiryCreateView,
)
from apps.hampers.views import (
    AdminHamperBoxViewSet,
    AdminHamperComponentViewSet,
    PublicHamperBuilderOptionsView,
    PublicHamperValidateView,
)
from apps.notifications.views import (
    AdminEmailNotificationLogListView,
    AdminEmailNotificationRetryView,
    AdminEmailSettingsView,
    AdminSendTestEmailView,
)
from apps.orders.views import (
    AdminOrderViewSet,
    PublicCartValidateView,
    PublicGuestCheckoutView,
    PublicGuestInvoicePDFView,
    PublicGuestOrderTrackView,
)
from apps.payments.views import (
    AdminPaymentSettingsView,
    AdminPaymentViewSet,
    AdminPrivateScreenshotView,
    PublicPaymentConfigForOrderView,
    PublicPaymentSubmitView,
)
from apps.shipping.views import (
    AdminManualShipmentView,
    AdminPincodeRuleViewSet,
    AdminShipmentLabelDownloadView,
    AdminShipmentListView,
    AdminShippingSettingsView,
    AdminShippingZoneViewSet,
    AdminShiprocketActionView,
    AdminShiprocketTestConnectionView,
    PublicShippingCheckView,
    ShiprocketWebhookView,
)

admin_router = DefaultRouter()
admin_router.register("products", AdminProductViewSet, basename="admin-products")
admin_router.register("categories", AdminCategoryViewSet, basename="admin-categories")
admin_router.register("variants", AdminVariantViewSet, basename="admin-variants")
admin_router.register("packaging", AdminPackagingViewSet, basename="admin-packaging")
admin_router.register("hamper-boxes", AdminHamperBoxViewSet, basename="admin-hamper-boxes")
admin_router.register("hamper-components", AdminHamperComponentViewSet, basename="admin-hamper-components")
admin_router.register("orders", AdminOrderViewSet, basename="admin-orders")
admin_router.register("payments", AdminPaymentViewSet, basename="admin-payments")
admin_router.register("customers", AdminCustomerViewSet, basename="admin-customers")
admin_router.register("coupons", AdminCouponViewSet, basename="admin-coupons")
admin_router.register("shipping/zones", AdminShippingZoneViewSet, basename="admin-shipping-zones")
admin_router.register("shipping/pincodes", AdminPincodeRuleViewSet, basename="admin-shipping-pincodes")
admin_router.register("enquiries/corporate", AdminCorporateEnquiryViewSet, basename="admin-corporate-enquiries")
admin_router.register("enquiries/wedding", AdminWeddingEnquiryViewSet, basename="admin-wedding-enquiries")
admin_router.register("enquiries/contact", AdminContactEnquiryViewSet, basename="admin-contact-enquiries")
admin_router.register("feedback", AdminCustomerFeedbackViewSet, basename="admin-feedback")
admin_router.register("banners", AdminBannerViewSet, basename="admin-banners")
admin_router.register("sections", AdminHomepageSectionViewSet, basename="admin-sections")
admin_router.register("pages", AdminContentPageViewSet, basename="admin-pages")
admin_router.register("testimonials", AdminTestimonialViewSet, basename="admin-testimonials")
admin_router.register("staff/roles", AdminStaffRoleViewSet, basename="admin-staff-roles")
admin_router.register("staff/users", AdminStaffUserViewSet, basename="admin-staff-users")

from django.db import connection
from django.http import JsonResponse
from apps.shipping.shiprocket import ShiprocketClient


def health_check_view(request):
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return JsonResponse({
        "status": "ok",
        "database": "connected",
        "db_engine": settings.DB_ENGINE,
        "shiprocket_mock_mode": ShiprocketClient().mock_mode,
    })


api_v1_patterns = [
    path("health/", health_check_view, name="health-check"),
    path("schema/", SpectacularAPIView.as_view(permission_classes=[IsAdminStaff]), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema", permission_classes=[IsAdminStaff]), name="swagger-ui"),

    path("products/", PublicProductListView.as_view(), name="public-product-list"),
    path("products/<slug:slug>/", PublicProductDetailView.as_view(), name="public-product-detail"),
    path("categories/", PublicCategoryListView.as_view(), name="public-category-list"),
    path("categories/<slug:slug>/", PublicCategoryDetailView.as_view(), name="public-category-detail"),
    path("occasions/", PublicOccasionListView.as_view(), name="public-occasion-list"),
    path("packaging/", PublicPackagingListView.as_view(), name="public-packaging-list"),
    path("banners/", PublicBannerListView.as_view(), name="public-banner-list"),
    path("website-settings/", PublicWebsiteSettingsView.as_view(), name="public-website-settings"),
    path("sitemap.xml", PublicSitemapXMLView.as_view(), name="api-sitemap-xml"),
    path("catalogues/<str:segment>/", PublicCataloguePDFView.as_view(), name="public-catalogue-pdf"),
    path("pages/<slug:slug>/", PublicContentPageDetailView.as_view(), name="public-content-page"),
    path("shipping/check/", PublicShippingCheckView.as_view(), name="public-shipping-check"),
    path("coupons/validate/", PublicCouponValidateView.as_view(), name="public-coupon-validate"),
    path("cart/validate/", PublicCartValidateView.as_view(), name="public-cart-validate"),
    path("hampers/options/", PublicHamperBuilderOptionsView.as_view(), name="public-hamper-options"),
    path("hampers/validate/", PublicHamperValidateView.as_view(), name="public-hamper-validate"),
    path("checkout/", PublicGuestCheckoutView.as_view(), name="public-checkout"),
    path("orders/<str:order_number>/", PublicGuestOrderTrackView.as_view(), name="public-order-track"),
    path("orders/<str:order_number>/invoice/", PublicGuestInvoicePDFView.as_view(), name="public-order-invoice"),
    path("orders/<str:order_number>/payment/", PublicPaymentConfigForOrderView.as_view(), name="public-order-payment"),
    path("payments/submit/", PublicPaymentSubmitView.as_view(), name="public-payment-submit"),
    path("enquiries/corporate/", PublicCorporateEnquiryCreateView.as_view(), name="public-corporate-enquiry"),
    path("enquiries/wedding/", PublicWeddingEnquiryCreateView.as_view(), name="public-wedding-enquiry"),
    path("contact/", PublicContactCreateView.as_view(), name="public-contact"),
    path("feedback/", PublicCustomerFeedbackCreateView.as_view(), name="public-feedback"),
    path("feedback/public/", PublicCustomerFeedbackListView.as_view(), name="public-feedback-list"),

    path("admin/auth/csrf/", AdminCSRFTokenView.as_view(), name="admin-auth-csrf"),
    path("admin/auth/login/", AdminLoginView.as_view(), name="admin-auth-login"),
    path("admin/auth/logout/", AdminLogoutView.as_view(), name="admin-auth-logout"),
    path("admin/auth/me/", AdminMeView.as_view(), name="admin-auth-me"),
    path("admin/auth/change-password/", AdminChangePasswordView.as_view(), name="admin-auth-change-password"),
    path("admin/dashboard/", AdminDashboardOverviewView.as_view(), name="admin-dashboard"),
    path("admin/inventory/", AdminInventoryView.as_view(), name="admin-inventory"),
    path("admin/payments/submissions/<int:submission_id>/screenshot/", AdminPrivateScreenshotView.as_view(), name="admin-private-screenshot"),
    path("admin/settings/payment/", AdminPaymentSettingsView.as_view(), name="admin-payment-settings"),
    path("admin/settings/shipping/", AdminShippingSettingsView.as_view(), name="admin-shipping-settings"),
    path("admin/settings/website/", AdminWebsiteSettingsView.as_view(), name="admin-website-settings"),
    path("admin/notifications/settings/", AdminEmailSettingsView.as_view(), name="admin-notifications-settings"),
    path("admin/notifications/test-email/", AdminSendTestEmailView.as_view(), name="admin-notifications-test-email"),
    path("admin/notifications/logs/", AdminEmailNotificationLogListView.as_view(), name="admin-notifications-logs"),
    path("admin/notifications/logs/<int:pk>/retry/", AdminEmailNotificationRetryView.as_view(), name="admin-notifications-retry"),
    path("admin/enquiries/bulk/", AdminBulkEnquiryListView.as_view(), name="admin-bulk-enquiries-list"),
    path("admin/enquiries/bulk/export-csv/", AdminBulkEnquiryExportCSVView.as_view(), name="admin-bulk-enquiries-export"),
    path("admin/reports/export/", AdminReportExportView.as_view(), name="admin-report-export"),
    path("admin/activity-logs/", AdminActivityLogListView.as_view(), name="admin-activity-logs"),
    path("admin/shipping/shipments/", AdminShipmentListView.as_view(), name="admin-shipments-list"),
    path("admin/shipping/shipments/<int:shipment_id>/label-file/", AdminShipmentLabelDownloadView.as_view(), name="admin-shipment-label-file"),
    path("admin/shipping/manual/<int:order_id>/", AdminManualShipmentView.as_view(), name="admin-manual-shipment"),
    path("admin/shipping/shiprocket/test-connection/", AdminShiprocketTestConnectionView.as_view(), name="admin-shiprocket-test"),
    path("admin/shipping/shiprocket/<int:order_id>/<str:action_name>/", AdminShiprocketActionView.as_view(), name="admin-shiprocket-action"),
    path("shipping/shiprocket/webhook/", ShiprocketWebhookView.as_view(), name="shiprocket-webhook"),
    path("admin/", include(admin_router.urls)),
]

from django.urls import re_path
from django.views.static import serve

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("sitemap.xml", PublicSitemapXMLView.as_view(), name="public-sitemap-xml"),
    path("api/v1/", include(api_v1_patterns)),
    # Public uploaded media (product photography, banners, QR images).
    # Private uploads (payment screenshots, shipping labels) live in PRIVATE_MEDIA_ROOT and are NEVER mounted here.
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]
