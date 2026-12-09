import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from './components/ErrorBoundary'
import { IntroLoader } from './components/IntroLoader'
import { StorefrontLayout } from './layouts/StorefrontLayout'
import { HomePage } from './pages/HomePage'

const ShopPage = lazy(() => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })))
const CategoryPage = lazy(() => import('./pages/CategoryPage').then((m) => ({ default: m.CategoryPage })))
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })))
const HamperBuilderPage = lazy(() => import('./pages/HamperBuilderPage').then((m) => ({ default: m.HamperBuilderPage })))
const CartPage = lazy(() => import('./pages/CartPage').then((m) => ({ default: m.CartPage })))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
const OrderPaymentPage = lazy(() => import('./pages/OrderPaymentPage').then((m) => ({ default: m.OrderPaymentPage })))
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })))
const CorporateGiftingPage = lazy(() => import('./pages/CorporateGiftingPage').then((m) => ({ default: m.CorporateGiftingPage })))
const WeddingGiftingPage = lazy(() => import('./pages/WeddingGiftingPage').then((m) => ({ default: m.WeddingGiftingPage })))
const ContactPage = lazy(() => import('./pages/StaticPages').then((m) => ({ default: m.ContactPage })))
const ContentPageView = lazy(() => import('./pages/StaticPages').then((m) => ({ default: m.ContentPageView })))
const NotFoundPage = lazy(() => import('./pages/StaticPages').then((m) => ({ default: m.NotFoundPage })))

const AdminLoginPage = lazy(() => import('./admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })))
const AdminLayout = lazy(() => import('./admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const AdminOverviewPage = lazy(() => import('./admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })))
const AdminOrdersPage = lazy(() => import('./admin/AdminOrdersPaymentsPage').then((m) => ({ default: m.AdminOrdersPage })))
const AdminPaymentsPage = lazy(() => import('./admin/AdminOrdersPaymentsPage').then((m) => ({ default: m.AdminPaymentsPage })))
const AdminProductsPage = lazy(() => import('./admin/AdminCataloguePage').then((m) => ({ default: m.AdminProductsPage })))
const AdminInventoryPage = lazy(() => import('./admin/AdminCataloguePage').then((m) => ({ default: m.AdminInventoryPage })))
const AdminSimpleResourcePage = lazy(() => import('./admin/AdminCataloguePage').then((m) => ({ default: m.AdminSimpleResourcePage })))
const AdminPaymentSettingsPage = lazy(() => import('./admin/AdminBusinessCmsSystemPage').then((m) => ({ default: m.AdminPaymentSettingsPage })))
const AdminWebsiteSettingsPage = lazy(() => import('./admin/AdminBusinessCmsSystemPage').then((m) => ({ default: m.AdminWebsiteSettingsPage })))
const AdminReportsPage = lazy(() => import('./admin/AdminBusinessCmsSystemPage').then((m) => ({ default: m.AdminReportsPage })))
const AdminShippingDashboardPage = lazy(() => import('./admin/AdminShippingDashboardPage').then((m) => ({ default: m.AdminShippingDashboardPage })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60 * 1000,
      gcTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  },
})

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
        <ScrollToTop />
        <IntroLoader />
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#FAF6ED] text-sm text-[#6B645A]">Loading Mrida Living India...</div>}>
          <Routes>
            {/* Storefront */}
            <Route element={<StorefrontLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/category/:slug" element={<CategoryPage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/build-your-hamper" element={<HamperBuilderPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/order/:orderNumber/payment" element={<OrderPaymentPage />} />
              <Route path="/track-order" element={<TrackOrderPage />} />
              <Route path="/corporate-gifting" element={<CorporateGiftingPage />} />
              <Route path="/wedding-gifting" element={<WeddingGiftingPage />} />
              <Route path="/about" element={<ContentPageView forcedSlug="about" />} />
              <Route path="/faq" element={<ContentPageView forcedSlug="faq" />} />
              <Route path="/legal/:slug" element={<ContentPageView />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Admin Studio */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route
                path="customers"
                element={<AdminSimpleResourcePage title="Customers" endpoint="/admin/customers/" columns={[{ key: 'full_name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'order_count', label: 'Orders' }, { key: 'confirmed_spend', label: 'Confirmed Spend (₹)' }]} />}
              />
              <Route path="products" element={<AdminProductsPage />} />
              <Route
                path="categories"
                element={
                  <AdminSimpleResourcePage
                    title="Categories"
                    endpoint="/admin/categories/"
                    allowCreate
                    allowEdit
                    allowDelete
                    columns={[{ key: 'name', label: 'Name' }, { key: 'slug', label: 'Slug' }, { key: 'product_count', label: 'Products' }, { key: 'is_active', label: 'Active' }]}
                    fields={[
                      { key: 'name', label: 'Category Name', required: true },
                      { key: 'slug', label: 'Slug', required: true },
                      { key: 'subtitle', label: 'Subtitle' },
                      { key: 'description', label: 'Description', type: 'textarea' },
                      { key: 'is_active', label: 'Active on Storefront', type: 'checkbox' },
                    ]}
                  />
                }
              />
              <Route path="inventory" element={<AdminInventoryPage />} />
              <Route
                path="hampers"
                element={
                  <AdminSimpleResourcePage
                    title="Hamper Builder Components"
                    endpoint="/admin/hamper-components/"
                    allowCreate
                    allowEdit
                    allowDelete
                    columns={[{ key: 'sku', label: 'SKU' }, { key: 'name', label: 'Item' }, { key: 'category_label', label: 'Category' }, { key: 'price', label: 'Price (₹)' }, { key: 'stock_quantity', label: 'Stock' }]}
                    fields={[
                      { key: 'name', label: 'Component Name', required: true },
                      { key: 'slug', label: 'Slug', required: true },
                      { key: 'sku', label: 'SKU', required: true },
                      {
                        key: 'component_category',
                        label: 'Category',
                        type: 'select',
                        options: [
                          { value: 'CANDLES', label: 'Candles' },
                          { value: 'CHOCOLATES', label: 'Chocolates' },
                          { value: 'DRY_FRUITS', label: 'Dry Fruits' },
                          { value: 'ACCESSORIES', label: 'Accessories' },
                          { value: 'SELF_CARE', label: 'Self-Care' },
                          { value: 'DECORATIVE', label: 'Decorative' },
                          { value: 'GIFT_ITEMS', label: 'Gift Items' },
                        ],
                      },
                      { key: 'price', label: 'Price (₹)', type: 'number', required: true },
                      { key: 'stock_quantity', label: 'Stock Quantity', type: 'number', required: true },
                      { key: 'is_active', label: 'Active', type: 'checkbox' },
                    ]}
                  />
                }
              />
              <Route
                path="coupons"
                element={
                  <AdminSimpleResourcePage
                    title="Coupons"
                    endpoint="/admin/coupons/"
                    allowCreate
                    allowEdit
                    allowDelete
                    columns={[{ key: 'code', label: 'Code' }, { key: 'discount_type', label: 'Type' }, { key: 'discount_value', label: 'Value' }, { key: 'min_order_value', label: 'Min Order' }, { key: 'times_used', label: 'Used' }]}
                    fields={[
                      { key: 'code', label: 'Coupon Code', required: true },
                      { key: 'description', label: 'Description' },
                      { key: 'discount_type', label: 'Discount Type', type: 'select', options: [{ value: 'PERCENTAGE', label: 'Percentage (%)' }, { value: 'FIXED', label: 'Fixed Amount (₹)' }] },
                      { key: 'discount_value', label: 'Discount Value', type: 'number', required: true },
                      { key: 'min_order_value', label: 'Minimum Order Value (₹)', type: 'number' },
                      { key: 'is_active', label: 'Active', type: 'checkbox' },
                    ]}
                  />
                }
              />
              <Route
                path="banners"
                element={
                  <AdminSimpleResourcePage
                    title="Homepage Banners"
                    endpoint="/admin/banners/"
                    allowCreate
                    allowEdit
                    allowDelete
                    columns={[{ key: 'placement', label: 'Placement' }, { key: 'title', label: 'Title' }, { key: 'is_active', label: 'Active' }]}
                    fields={[
                      { key: 'title', label: 'Headline', required: true },
                      { key: 'eyebrow', label: 'Eyebrow Text' },
                      { key: 'subtitle', label: 'Subtitle', type: 'textarea' },
                      { key: 'cta_primary_label', label: 'Primary Button Label' },
                      { key: 'cta_primary_url', label: 'Primary Button URL' },
                      { key: 'is_active', label: 'Active', type: 'checkbox' },
                    ]}
                  />
                }
              />
              <Route
                path="enquiries/corporate"
                element={
                  <AdminSimpleResourcePage
                    key="corporate-enquiries"
                    title="Corporate Enquiries"
                    endpoint="/admin/enquiries/corporate/"
                    allowEdit
                    columns={[
                      { key: 'company_name', label: 'Company' },
                      { key: 'customer_name', label: 'Contact' },
                      { key: 'selected_collection', label: 'Collection' },
                      { key: 'phone', label: 'Phone' },
                      { key: 'required_quantity', label: 'Qty' },
                      { key: 'estimated_budget', label: 'Budget' },
                      { key: 'status', label: 'Status' },
                    ]}
                    fields={[
                      { key: 'selected_collection', label: 'Selected Collection' },
                      { key: 'status', label: 'Enquiry Status', type: 'select', options: [{ value: 'NEW', label: 'New' }, { value: 'CONTACTED', label: 'Contacted' }, { value: 'QUOTATION_SENT', label: 'Quotation Sent' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'CLOSED', label: 'Closed' }] },
                      { key: 'quotation_amount', label: 'Quotation Amount (₹)', type: 'number' },
                      { key: 'custom_branding_requirements', label: 'Branding Requirements', type: 'textarea' },
                      { key: 'additional_message', label: 'Customer Brief', type: 'textarea' },
                      { key: 'admin_notes', label: 'Internal Notes & Response Log', type: 'textarea' },
                    ]}
                  />
                }
              />
              <Route
                path="enquiries/wedding"
                element={
                  <AdminSimpleResourcePage
                    key="wedding-enquiries"
                    title="Wedding Enquiries"
                    endpoint="/admin/enquiries/wedding/"
                    allowEdit
                    columns={[
                      { key: 'customer_name', label: 'Name' },
                      { key: 'selected_collection', label: 'Collection' },
                      { key: 'event_type', label: 'Event' },
                      { key: 'event_city', label: 'City' },
                      { key: 'required_quantity', label: 'Qty' },
                      { key: 'preferred_color_theme', label: 'Theme' },
                      { key: 'status', label: 'Status' },
                    ]}
                    fields={[
                      { key: 'selected_collection', label: 'Selected Collection' },
                      { key: 'preferred_color_theme', label: 'Preferred Colour Theme' },
                      { key: 'packaging_preferences', label: 'Packaging Preferences' },
                      { key: 'greeting_card_requirements', label: 'Greeting Card Requirements' },
                      { key: 'status', label: 'Enquiry Status', type: 'select', options: [{ value: 'NEW', label: 'New' }, { value: 'CONTACTED', label: 'Contacted' }, { value: 'QUOTATION_SENT', label: 'Quotation Sent' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'CLOSED', label: 'Closed' }] },
                      { key: 'quotation_amount', label: 'Quotation Amount (₹)', type: 'number' },
                      { key: 'customisation_preferences', label: 'Customisation Preferences', type: 'textarea' },
                      { key: 'additional_message', label: 'Customer Brief', type: 'textarea' },
                      { key: 'admin_notes', label: 'Internal Notes & Response Log', type: 'textarea' },
                    ]}
                  />
                }
              />
              <Route
                path="enquiries/contact"
                element={
                  <AdminSimpleResourcePage
                    key="contact-inbox"
                    title="Contact Inbox"
                    endpoint="/admin/enquiries/contact/"
                    allowEdit
                    columns={[
                      { key: 'full_name', label: 'Name' },
                      { key: 'email', label: 'Email' },
                      { key: 'phone', label: 'Phone' },
                      { key: 'subject', label: 'Subject' },
                      { key: 'message', label: 'Message' },
                      { key: 'status', label: 'Status' },
                    ]}
                    fields={[
                      { key: 'status', label: 'Status', type: 'select', options: [{ value: 'NEW', label: 'New' }, { value: 'REPLIED', label: 'Replied' }, { value: 'CLOSED', label: 'Closed' }] },
                      { key: 'message', label: 'Customer Message', type: 'textarea' },
                      { key: 'admin_notes', label: 'Internal Notes / Reply Log', type: 'textarea' },
                    ]}
                  />
                }
              />
              <Route path="shipping" element={<AdminShippingDashboardPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="cms/settings" element={<AdminWebsiteSettingsPage />} />
              <Route
                path="cms/pages"
                element={
                  <AdminSimpleResourcePage
                    key="cms-pages"
                    title="Legal & Content Pages"
                    endpoint="/admin/pages/"
                    allowEdit
                    columns={[{ key: 'slug', label: 'Slug' }, { key: 'title', label: 'Title' }, { key: 'subtitle', label: 'Subtitle' }, { key: 'is_draft_notice', label: 'Draft Notice' }, { key: 'is_published', label: 'Published' }]}
                    fields={[
                      { key: 'title', label: 'Page Title', required: true },
                      { key: 'subtitle', label: 'Subtitle' },
                      { key: 'seo_title', label: 'SEO Title' },
                      { key: 'seo_description', label: 'SEO Description', type: 'textarea' },
                      { key: 'is_draft_notice', label: 'Show Editable Draft Notice Banner', type: 'checkbox' },
                      { key: 'is_published', label: 'Published on Storefront', type: 'checkbox' },
                    ]}
                  />
                }
              />
              <Route path="settings/payment" element={<AdminPaymentSettingsPage />} />
              <Route
                path="staff"
                element={<AdminSimpleResourcePage title="Staff & Roles" endpoint="/admin/staff/users/" columns={[{ key: 'username', label: 'Username' }, { key: 'email', label: 'Email' }, { key: 'role_name', label: 'Role' }, { key: 'is_active', label: 'Active' }]} />}
              />
              <Route
                path="activity-logs"
                element={<AdminSimpleResourcePage title="Admin Activity Logs" endpoint="/admin/activity-logs/" columns={[{ key: 'actor_email', label: 'Admin' }, { key: 'action', label: 'Action' }, { key: 'entity_type', label: 'Entity' }, { key: 'summary', label: 'Summary' }, { key: 'created_at', label: 'Timestamp' }]} />}
              />
            </Route>
          </Routes>
        </Suspense>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}

export default App
