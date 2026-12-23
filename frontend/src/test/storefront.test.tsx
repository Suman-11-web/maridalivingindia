import '@testing-library/jest-dom/vitest'
import { describe, expect, it, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ProductCard } from '../components/ProductCard'
import { CartDrawer } from '../components/CartDrawer'
import { HomePage } from '../pages/HomePage'
import { CheckoutPage } from '../pages/CheckoutPage'
import { CorporateGiftingPage } from '../pages/CorporateGiftingPage'
import { WeddingGiftingPage } from '../pages/WeddingGiftingPage'
import { useCartStore } from '../stores/cartStore'
import { useWishlistStore } from '../stores/wishlistStore'
import { formatINR } from '../services/api'
import type { Product } from '../types'

const sampleProduct: Product = {
  id: 101,
  title: 'Royal Olive Wedding Hamper',
  slug: 'royal-olive-wedding-hamper',
  sku: 'MLI-UT-001',
  category: 1,
  category_name: 'Wedding Hampers',
  category_slug: 'wedding-hampers',
  short_description: 'Handcrafted ivory and olive box.',
  regular_price: '4500.00',
  discount_price: '3990.00',
  effective_price: '3990.00',
  discount_percent: 11,
  stock_quantity: 12,
  low_stock_threshold: 5,
  in_stock: true,
  is_featured: true,
  is_bestseller: true,
  is_seasonal: false,
  is_customizable: true,
  is_demo: false,
  primary_image: '/images/wedding-hampers.webp',
  occasions: [],
}

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe('Mrida Living India — Frontend Unit & Component Suite', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart()
    useCartStore.getState().closeDrawer()
    useWishlistStore.setState({ productIds: [] })
    vi.restoreAllMocks()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/pages/faq/')) {
          return new Response(JSON.stringify({ title: 'FAQ', sections: [{ heading: 'Do you deliver pan-India?', body: 'Yes.' }] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        if (url.includes('/cart/validate/')) {
          return new Response(
            JSON.stringify({
              valid: true,
              subtotal: '3990.00',
              discount_amount: '0.00',
              shipping_charge: '0.00',
              cod_charge: '0.00',
              tax_amount: '0.00',
              total_amount: '3990.00',
              shipping_info: { serviceable: true, cod_available: true, cod_charge: '99.00', estimated_delivery: '2-3 days' },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.includes('/enquiries/')) {
          return new Response(JSON.stringify({ id: 1 }), { status: 201, headers: { 'Content-Type': 'application/json' } })
        }
        return new Response(JSON.stringify({ count: 1, results: [sampleProduct] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      })
    )
  })

  it('1. formats INR prices accurately', () => {
    expect(formatINR(3990)).toContain('3,990')
    expect(formatINR('1499.00')).toContain('1,499')
    expect(formatINR('invalid')).toBe('₹0')
  })

  it('2. renders HomePage with single-line Mrida Living India branding, tagline, golden lotus logo, and client catalogue photography', async () => {
    wrap(<HomePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Your Vision/i)
    expect(screen.getAllByText(/Mrida Living India/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/Customise Your/i)).toBeInTheDocument()

    const imgs = Array.from(document.querySelectorAll('img')).map((i) => i.getAttribute('src'))
    const expected = [
      '/images/hero-bg.webp',
      '/images/catalogues/wedding/the-bridesmaid-box.webp',
      '/images/catalogues/corporate/signature-everyday-set.webp',
      '/images/candles-collection.webp',
      '/images/build-your-own-hamper.webp',
      '/images/customise-hamper-bg.webp',
    ]
    for (const src of expected) {
      expect(imgs).toContain(src)
    }
  })

  it('3. renders ProductCard with discount badge, adds to cart, and toggles wishlist', () => {
    wrap(<ProductCard product={sampleProduct} />)
    expect(screen.getByText('Royal Olive Wedding Hamper')).toBeInTheDocument()
    expect(screen.getByText('Save 11%')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Add to wishlist'))
    expect(useWishlistStore.getState().has(101)).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }))
    expect(useCartStore.getState().itemCount()).toBe(1)
    expect(useCartStore.getState().subtotal()).toBe(3990)
  })

  it('4. updates quantities, removes items, and computes cart subtotal accurately in CartDrawer', () => {
    useCartStore.getState().addItem({
      item_type: 'PRODUCT',
      product_id: 101,
      slug: sampleProduct.slug,
      title: sampleProduct.title,
      unit_price: 3990,
      packaging_price: 350,
      packaging_label: 'Ivory Linen Chest',
      quantity: 1,
      image_url: '/images/wedding-hampers.webp',
    })

    wrap(<CartDrawer />)
    expect(screen.getByText('Your Curated Bag')).toBeInTheDocument()
    expect(useCartStore.getState().subtotal()).toBe(4340)

    fireEvent.click(screen.getByLabelText('Increase quantity'))
    expect(useCartStore.getState().itemCount()).toBe(2)
    expect(useCartStore.getState().subtotal()).toBe(8680)

    fireEvent.click(screen.getByLabelText('Remove item'))
    expect(useCartStore.getState().itemCount()).toBe(0)
    expect(screen.getByText('Your bag is empty')).toBeInTheDocument()
  })

  it('5. disables Add to Cart button when product is out of stock', () => {
    wrap(<ProductCard product={{ ...sampleProduct, in_stock: false, stock_quantity: 0 }} />)
    expect(screen.getByText('Sold Out')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /add to cart/i })).toBeDisabled()
  })

  it('6. validates Guest Checkout Step 1 fields before advancing', async () => {
    useCartStore.getState().addItem({
      item_type: 'PRODUCT',
      product_id: 101,
      title: sampleProduct.title,
      unit_price: 3990,
      packaging_price: 0,
      quantity: 1,
      image_url: '/images/wedding-hampers.webp',
    })
    wrap(<CheckoutPage />)
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    await waitFor(() => {
      expect(screen.getByText(/Please enter your full name/i)).toBeInTheDocument()
    })
  })

  it('7. renders all 8 verified Corporate Catalogue collections with exact contents, zero invented ₹0 prices, and submits enquiry', async () => {
    wrap(<CorporateGiftingPage />)
    const corpExpected: [string, string[]][] = [
      ['A Signature Everyday Set', ['Branded canvas tote', 'Journal', 'Pen', 'Drinkware', 'Matching key accessory']],
      ['The Executive Desk & Daily Ritual Set', ['Reusable bottle', 'Notebook', 'Pen', 'Hot chocolate', 'Refined presentation box']],
      ['The Keepsake Glassware Set', ['Decorative glassware', 'Rich, fabric-lined keepsake case']],
      ['The Coffee & Cocoa Duo', ['Two textured ceramic mugs', '80 g hot chocolate pack', 'Festive greeting card']],
      ['The Festive Cocoa Box', ['Statement mug', 'Hot chocolate', 'Seasonal message card', 'Festive presentation box']],
      ['The Honey & Glow Hamper', ['Handcrafted floral candle', 'Honey', 'Sweet treats', 'Nut pouch']],
      ['The Bloom & Comfort Hamper', ['Decorative candle', 'Petite vase with floral accents', 'Honey', 'Treats', 'Premium gift box']],
      ['The Donut Glow Hamper', ['Sculptural donut-style décor piece', 'Floral candle', 'Honey', 'Treats']],
    ]
    for (const [title, items] of corpExpected) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
      for (const item of items) {
        expect(screen.getAllByText(item).length).toBeGreaterThanOrEqual(1)
      }
    }
    expect(screen.queryByText(/₹\s*0\b/)).not.toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Your Name *'), { target: { value: 'Vikram' } })
    fireEvent.change(screen.getByPlaceholderText('Company Name *'), { target: { value: 'Acme India' } })
    fireEvent.change(screen.getByPlaceholderText('Work Email *'), { target: { value: 'v@acme.example' } })
    fireEvent.change(screen.getByPlaceholderText('Phone Number *'), { target: { value: '9845011122' } })
    fireEvent.click(screen.getByRole('button', { name: /submit corporate enquiry/i }))
    await waitFor(() => {
      expect(screen.getByText('Enquiry Received')).toBeInTheDocument()
    })
  })

  it('8. renders all 6 verified Wedding Catalogue collections with exact contents & prices and submits enquiry', async () => {
    wrap(<WeddingGiftingPage />)
    const weddingExpected: [string, string, string[]][] = [
      ['The Bridesmaid Box', '₹999', ['Satin scrunchie', 'Compact mirror', 'Mini scented candle', 'Chocolate', 'Personalised bridesmaid note']],
      ['Welcome Essentials', '₹799', ['Travel pouch', 'Mini personal care essentials', 'Chocolates', 'Snack pack', 'Wedding welcome note']],
      ['Golden Bloom', '₹899', ['Mrida handcrafted candle', 'Honey bottle', 'Premium tea sachets', 'Gourmet cookies', 'Personalised tag']],
      ['The Wedding Guest Box', '₹499', ['Mini scented candle', 'Wedding keepsake magnet', 'Chocolate', 'Personalised thank-you tag']],
      ['The Haldi & Mehendi Box', '₹699', ['Traditional bangles', 'Floral hair accessory', 'Mini scented candle', 'Chocolates', 'Occasion-themed packaging']],
      ['Heart & Honey', '₹899', ['Mrida scented candle', 'Honey bottle', 'Premium chocolates', 'Gourmet cookies', 'Couple greeting card']],
    ]
    for (const [title, price, items] of weddingExpected) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
      expect(screen.getAllByText(price).length).toBeGreaterThanOrEqual(1)
      for (const item of items) {
        expect(screen.getAllByText(item).length).toBeGreaterThanOrEqual(1)
      }
    }
    // Regression guard: old wrong placeholder items must never appear
    expect(screen.queryByText('1 Tumbler')).not.toBeInTheDocument()
    expect(screen.queryByText('1 Glass Sipper')).not.toBeInTheDocument()
    expect(screen.queryByText('1 Heart Mug')).not.toBeInTheDocument()
    expect(screen.queryByText('1 Handmade Soap')).not.toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Your Name *'), { target: { value: 'Nandini' } })
    fireEvent.change(screen.getByPlaceholderText('Email *'), { target: { value: 'n@example.com' } })
    fireEvent.change(screen.getByPlaceholderText('Phone / WhatsApp *'), { target: { value: '9845011133' } })
    fireEvent.change(screen.getByPlaceholderText('Event City *'), { target: { value: 'Hyderabad' } })
    fireEvent.click(screen.getByRole('button', { name: /submit wedding enquiry/i }))
    await waitFor(() => {
      expect(screen.getByText('Wedding Enquiry Received')).toBeInTheDocument()
    })
  })

  it('9. renders LotusLogo with golden lotus mark, single-line Mrida Living India on homepage, and Mrida Living on other pages', async () => {
    const { LotusLogo } = await import('../components/LotusLogo')
    const { unmount } = wrap(<LotusLogo fullName />)
    const brandText = screen.getByText('Mrida Living India')
    expect(brandText).toBeInTheDocument()
    expect(brandText.className).toContain('whitespace-nowrap')
    expect(document.querySelector('img[src="/images/brand/mrida-lotus-mark.webp"]')).toBeInTheDocument()
    unmount()

    wrap(<LotusLogo />)
    expect(screen.getByText('Mrida Living')).toBeInTheDocument()
    expect(screen.queryByText('Mrida Living India')).not.toBeInTheDocument()
  })

  it('10. reflects Admin DB edits live on WeddingGiftingPage and CorporateGiftingPage without hardcoded data overriding DB', async () => {
    const editedWeddingProduct: Product = {
      ...sampleProduct,
      id: 901,
      title: 'The Bridesmaid Box — Royal Edition',
      slug: 'the-bridesmaid-box',
      catalogue_segment: 'WEDDING',
      catalogue_source_key: 'wedding-the-bridesmaid-box',
      regular_price: '1199.00',
      discount_price: null,
      effective_price: '1199.00',
      is_quotation_only: false,
      description: 'Updated directly from Admin Dashboard.',
      whats_included: ['Silk scrunchie', 'Gold pocket mirror', 'Bespoke wax-sealed note'],
      primary_image: '/images/catalogues/wedding/the-bridesmaid-box.webp',
    }
    const editedCorporateProduct: Product = {
      ...sampleProduct,
      id: 902,
      title: 'A Signature Everyday Set — Executive Pro',
      slug: 'signature-everyday-set',
      catalogue_segment: 'CORPORATE',
      catalogue_source_key: 'corporate-signature-everyday-set',
      regular_price: null,
      discount_price: null,
      effective_price: null,
      is_quotation_only: true,
      description: 'Updated corporate executive kit from Admin Dashboard.',
      whats_included: ['Monogrammed canvas tote', 'Leatherette journal', 'Branded pen'],
      primary_image: '/images/catalogues/corporate/signature-everyday-set.webp',
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('catalogue_segment=WEDDING')) {
          return new Response(JSON.stringify({ count: 1, results: [editedWeddingProduct] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        if (url.includes('catalogue_segment=CORPORATE')) {
          return new Response(JSON.stringify({ count: 1, results: [editedCorporateProduct] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(JSON.stringify({ count: 0, results: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      })
    )

    const { unmount } = wrap(<WeddingGiftingPage />)
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'The Bridesmaid Box — Royal Edition' })).toBeInTheDocument()
      expect(screen.getByText('Silk scrunchie')).toBeInTheDocument()
      expect(screen.getByText('Gold pocket mirror')).toBeInTheDocument()
    })
    unmount()

    wrap(<CorporateGiftingPage />)
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'A Signature Everyday Set — Executive Pro' })).toBeInTheDocument()
      expect(screen.getByText('Monogrammed canvas tote')).toBeInTheDocument()
      expect(screen.queryByText(/₹\s*0\b/)).not.toBeInTheDocument()
    })
  })

  it('11. respects segment_managed_in_db authority so unpublished items never reappear and computes live Estimated Total Budget', async () => {
    const onlyPublishedWedding: Product = {
      ...sampleProduct,
      id: 905,
      title: 'The Bridesmaid Box',
      slug: 'the-bridesmaid-box',
      catalogue_segment: 'WEDDING',
      catalogue_source_key: 'wedding-the-bridesmaid-box',
      regular_price: '999.00',
      discount_price: null,
      effective_price: '999.00',
      is_quotation_only: false,
      whats_included: ['Satin scrunchie', 'Compact mirror'],
      primary_image: '/images/catalogues/wedding/the-bridesmaid-box.webp',
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('catalogue_segment=WEDDING')) {
          return new Response(
            JSON.stringify({ count: 1, segment_managed_in_db: true, results: [onlyPublishedWedding] }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({ count: 0, results: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      })
    )

    wrap(<WeddingGiftingPage />)
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'The Bridesmaid Box' })).toBeInTheDocument()
      // Unpublished items must NOT reappear from static fallback when DB manages the segment
      expect(screen.queryByRole('heading', { name: 'Welcome Essentials' })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Golden Bloom' })).not.toBeInTheDocument()
    })

    // Live Estimated Total Budget calculation (100 * ₹900 = ₹90,000)
    fireEvent.change(screen.getByLabelText(/Required Quantity/i), { target: { value: '100' } })
    fireEvent.change(screen.getByLabelText(/Budget per Hamper/i), { target: { value: '900' } })
    expect(screen.getByText(/₹90,000/)).toBeInTheDocument()
    expect(screen.getByText(/not a confirmed quotation/i)).toBeInTheDocument()
  })

  it('12. hides EventHospitalityPage behind NotFoundPage while show_event_hospitality_segment is disabled', async () => {
    const { EventHospitalityPage } = await import('../pages/EventHospitalityPage')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ show_event_hospitality_segment: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    )
    wrap(<EventHospitalityPage />)
    await waitFor(() => {
      expect(screen.getByText(/Page Not Found/i)).toBeInTheDocument()
    })
  })

  it('13. renders AdminNotificationsPage with Gmail SMTP config, never exposes App Password, toggles guide, and sends test email', async () => {
    const { AdminNotificationsPage } = await import('../admin/AdminNotificationsPage')
    const mockSettings = {
      enabled: true,
      smtp_provider: 'GMAIL',
      smtp_host: 'smtp.gmail.com',
      smtp_port: 587,
      smtp_use_tls: true,
      sender_name: 'Mrida Living India',
      sender_email: 'mridaliving11@gmail.com',
      has_app_password: true,
      app_password_updated_at: '2026-12-09T10:00:00Z',
      encryption_key_configured: true,
      recipient_email: 'mridaliving11@gmail.com',
      additional_recipients: '',
      reply_to_email: 'mridaliving11@gmail.com',
      notify_wedding_enquiries: true,
      notify_corporate_enquiries: true,
      notify_event_hospitality_enquiries: true,
      notify_contact_enquiries: true,
      notify_customer_feedback: true,
      notify_merchant_new_order: false,
      notify_merchant_utr_submitted: false,
      notify_merchant_low_stock: false,
      notify_customer_order_confirmed: false,
      notify_customer_payment_verified: false,
      notify_customer_payment_rejected: false,
      notify_customer_shipment_dispatched: false,
      notify_customer_tracking_updated: false,
      notify_customer_order_delivered: false,
      last_test_status: 'CONFIGURATION_SAVED',
      last_test_message: '',
      last_test_at: null,
      updated_at: '2026-12-09T10:00:00Z',
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/admin/notifications/test-email/') && init?.method === 'POST') {
          return new Response(
            JSON.stringify({
              success: true,
              status_code: 'TEST_ACCEPTED',
              message: 'Test email accepted by SMTP server for mridaliving11@gmail.com.',
              settings: { ...mockSettings, last_test_status: 'TEST_ACCEPTED' },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        if (url.includes('/admin/notifications/settings/')) {
          return new Response(JSON.stringify(mockSettings), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(JSON.stringify({ results: [], counts: { total: 0, sent: 0, failed: 0, pending: 0 } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      })
    )

    wrap(<AdminNotificationsPage />)
    await waitFor(() => {
      expect(screen.getByText('Email & Notifications')).toBeInTheDocument()
      expect(screen.getByText(/smtp\.gmail\.com · Port 587 · STARTTLS/)).toBeInTheDocument()
      expect(screen.getByText(/App Password Configured/i)).toBeInTheDocument()
    })

    const pwdInput = screen.getByLabelText(/Gmail App Password/i) as HTMLInputElement
    expect(pwdInput.value).toBe('')

    fireEvent.click(screen.getByRole('button', { name: /How to Generate a Gmail App Password/i }))
    expect(screen.getByText(/2-Step Verification/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Send Test Email/i }))
    await waitFor(() => {
      expect(screen.getAllByText(/Test email accepted by SMTP server/i).length).toBeGreaterThanOrEqual(1)
    })
  })

  it('14. sets canonical, Open Graph, Twitter cards, JSON-LD Organization/WebSite, and noindex on NotFoundPage', async () => {
    const { NotFoundPage } = await import('../pages/StaticPages')
    const { unmount } = wrap(<HomePage />)
    await waitFor(() => {
      expect(document.title).toContain('Mrida Living India')
      expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBeTruthy()
      expect(document.querySelector('meta[property="og:site_name"]')?.getAttribute('content')).toBe('Mrida Living India')
      expect(document.querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe('summary_large_image')
      expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow')
      const jsonLdEl = document.getElementById('mrida-jsonld-structured-data')
      expect(jsonLdEl).toBeInTheDocument()
      const parsed = JSON.parse(jsonLdEl?.textContent || '{}')
      expect(JSON.stringify(parsed)).toContain('Organization')
      expect(JSON.stringify(parsed)).toContain('WebSite')
    })
    unmount()

    wrap(<NotFoundPage />)
    await waitFor(() => {
      expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
    })
  })

  it('15. renders FeedbackPage, validates rating/fields, submits feedback, and shows confirmation', async () => {
    const { FeedbackPage } = await import('../pages/FeedbackPage')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/feedback/') && init?.method === 'POST') {
          return new Response(
            JSON.stringify({
              id: 7,
              customer_name: 'Meera Iyer',
              rating: 5,
              category: 'PRODUCT',
              category_label: 'Product',
              message: 'Thank you! Your feedback has been submitted successfully.',
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } })
      })
    )

    wrap(<FeedbackPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Share Your Experience/i)

    fireEvent.click(screen.getByRole('button', { name: /Submit Feedback/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your name/i)

    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: 'Meera Iyer' } })
    fireEvent.click(screen.getByRole('radio', { name: /5 Stars/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Product' }))
    fireEvent.change(screen.getByLabelText(/Your Feedback or Suggestions/i), {
      target: { value: 'The wedding hampers looked gorgeous and arrived right on time.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Submit Feedback/i }))

    await waitFor(() => {
      expect(screen.getByText(/Thank You, Meera Iyer/i)).toBeInTheDocument()
      expect(screen.getByText(/Feedback Received/i)).toBeInTheDocument()
    })
  })

  it('16. renders AdminFeedbackPage with shareable WhatsApp link, summary metrics, and full feedback reader', async () => {
    const { AdminFeedbackPage } = await import('../admin/AdminFeedbackPage')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/admin/feedback/')) {
          return new Response(
            JSON.stringify({
              summary: {
                total_count: 2,
                filtered_count: 2,
                public_count: 1,
                average_rating: 4.5,
                rating_breakdown: { '1': 0, '2': 0, '3': 0, '4': 1, '5': 1 },
              },
              results: [
                {
                  id: 1,
                  customer_name: 'Ananya Rao',
                  phone: '+91 98765 43210',
                  rating: 5,
                  category: 'PRODUCT',
                  category_label: 'Product',
                  message: 'Beautifully curated bridesmaid hampers with lovely packaging.',
                  is_public: true,
                  created_at: '2026-12-23T10:00:00Z',
                },
                {
                  id: 2,
                  customer_name: 'Karthik',
                  phone: '',
                  rating: 4,
                  category: 'DELIVERY',
                  category_label: 'Delivery',
                  message: 'Fast Bengaluru delivery and neat protective wrapping.',
                  is_public: false,
                  created_at: '2026-12-23T11:00:00Z',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } })
      })
    )

    wrap(<AdminFeedbackPage />)
    await waitFor(() => {
      expect(screen.getByText('Customer Feedback')).toBeInTheDocument()
      expect(screen.getByText('4.5')).toBeInTheDocument()
      expect(screen.getByText('Ananya Rao')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Copy Link/i })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: /Share via WhatsApp/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Publish/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Hide/i })).toBeInTheDocument()
    })
  })
})

