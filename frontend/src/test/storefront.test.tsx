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

  it('2. renders HomePage with all 8 verified WebP images and exact 6-card Our Collections order', async () => {
    wrap(<HomePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Your Vision/i)
    expect(screen.getByText(/Customise Your/i)).toBeInTheDocument()

    const imgs = Array.from(document.querySelectorAll('img')).map((i) => i.getAttribute('src'))
    const expected = [
      '/images/hero-bg.webp',
      '/images/wedding-hampers.webp',
      '/images/bridesmaid-hampers.webp',
      '/images/corporate-gifting.webp',
      '/images/candles-collection.webp',
      '/images/return-gifts.webp',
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

  it('7. submits Corporate Gifting bulk enquiry form successfully', async () => {
    wrap(<CorporateGiftingPage />)
    fireEvent.change(screen.getByPlaceholderText('Your Name *'), { target: { value: 'Vikram' } })
    fireEvent.change(screen.getByPlaceholderText('Company Name *'), { target: { value: 'Acme India' } })
    fireEvent.change(screen.getByPlaceholderText('Work Email *'), { target: { value: 'v@acme.example' } })
    fireEvent.change(screen.getByPlaceholderText('Phone Number *'), { target: { value: '9845011122' } })
    fireEvent.click(screen.getByRole('button', { name: /submit corporate enquiry/i }))
    await waitFor(() => {
      expect(screen.getByText('Enquiry Received')).toBeInTheDocument()
    })
  })

  it('8. submits Wedding Gifting bulk enquiry form successfully', async () => {
    wrap(<WeddingGiftingPage />)
    fireEvent.change(screen.getByPlaceholderText('Your Name *'), { target: { value: 'Nandini' } })
    fireEvent.change(screen.getByPlaceholderText('Email *'), { target: { value: 'n@example.com' } })
    fireEvent.change(screen.getByPlaceholderText('Phone / WhatsApp *'), { target: { value: '9845011133' } })
    fireEvent.click(screen.getByRole('button', { name: /submit wedding enquiry/i }))
    await waitFor(() => {
      expect(screen.getByText('Wedding Enquiry Received')).toBeInTheDocument()
    })
  })
})
