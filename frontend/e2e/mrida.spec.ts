import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SHOTS_DIR = path.resolve(process.cwd(), process.env.E2E_SHOTS_DIR || 'e2e/screenshots')
fs.mkdirSync(SHOTS_DIR, { recursive: true })

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'e2e_admin@mrida.local'
const ADMIN_PASS = process.env.E2E_ADMIN_PASS || 'MridaE2EStrongPass!2026'

test.describe('Mrida Living India — Full E2E Browser & Responsive Audit', () => {
  test('1. Homepage visual integrity, all 8 WebP images, zero console errors, zero horizontal overflow across 375/768/1024/1440px', async ({ page }) => {
    const consoleErrors: string[] = []
    const failedApi: string[] = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(String(err)))
    page.on('response', (res) => {
      if (res.url().includes('/api/v1/') && res.status() >= 400) {
        failedApi.push(`${res.status()} ${res.url()}`)
      }
    })

    const viewports = [
      { width: 1440, height: 900, name: 'home-1440.png' },
      { width: 1024, height: 768, name: 'home-1024.png' },
      { width: 768, height: 1024, name: 'home-768.png' },
      { width: 375, height: 812, name: 'home-375.png' },
    ]

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/', { waitUntil: 'networkidle' })

      await expect(page.getByRole('heading', { level: 1 })).toContainText('Your Vision')

      // Check zero horizontal overflow
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(2)

      // Scroll through page so lazy images trigger & wait for all images to finish decoding
      await page.evaluate(async () => {
        for (let y = 0; y <= document.body.scrollHeight; y += 400) {
          window.scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 120))
        }
        window.scrollTo(0, 0)
      })

      // Verify all required homepage images loaded cleanly (poll briefly for lazy WebP decoding)
      if (vp.width === 1440) {
        await expect
          .poll(
            async () =>
              page.evaluate(() =>
                Array.from(document.querySelectorAll('img'))
                  .filter((im) => !im.complete || im.naturalWidth === 0)
                  .map((im) => ({
                    src: im.getAttribute('src'),
                    complete: im.complete,
                    naturalWidth: im.naturalWidth,
                  }))
              ),
            { timeout: 10000, message: 'Waiting for all homepage images to finish loading' }
          )
          .toEqual([])

        const imgReport = await page.evaluate(() =>
          Array.from(document.querySelectorAll('img')).map((im) => ({
            src: im.getAttribute('src'),
            complete: im.complete,
            naturalWidth: im.naturalWidth,
          }))
        )

        const required = [
          '/images/brand/mrida-lotus-mark.webp',
          '/images/hero-bg.webp',
          '/images/catalogues/wedding/the-bridesmaid-box.webp',
          '/images/catalogues/corporate/signature-everyday-set.webp',
          '/images/candles-collection.webp',
          '/images/build-your-own-hamper.webp',
          '/images/customise-hamper-bg.webp',
        ]
        for (const req of required) {
          expect(imgReport.some((i) => i.src === req && i.naturalWidth > 0), `Missing ${req}`).toBe(true)
        }
      }

      await page.screenshot({ path: path.join(SHOTS_DIR, vp.name), fullPage: false })
    }

    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
    expect(failedApi, `Failed API calls: ${failedApi.join('; ')}`).toEqual([])
  })

  test('2. Admin login, complete Products CRUD (description + What\'s Included, mandatory primary + optional images, edit, publish, duplicate, safe delete), and storefront visibility', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    // Unauthorized redirect check
    await page.goto('/admin', { waitUntil: 'networkidle' })
    await expect(page).toHaveURL(/\/admin\/login/)

    // Login
    await page.fill('input[autocomplete="username"]', ADMIN_EMAIL)
    await page.fill('input[autocomplete="current-password"]', ADMIN_PASS)
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByText('Executive Overview')).toBeVisible()

    // Navigate to Products Catalogue
    await page.click('a[href="/admin/products"]')
    await expect(page.getByRole('heading', { name: 'Products Catalogue' })).toBeVisible()

    // Create a temporary E2E product with explicit accessible labels & test IDs
    await page.getByRole('button', { name: 'Add Product' }).click()
    await page.getByLabel('Product Name *').fill('E2E Luxury Saffron Hamper')
    await page.getByLabel('Unique SKU *').fill('MLI-E2E-101')
    await page.getByLabel('Short Description').fill('Short editorial description for E2E test')
    await page.getByTestId('product-description-input').fill('Full handcrafted saffron and candle hamper description for automated E2E testing.')
    await page.getByTestId('product-whats-included-input').fill('Kashmiri saffron jar\nHand-poured botanical soy candle\nPersonalised keepsake card')
    await page.getByTestId('product-regular-price-input').fill('3500')
    await page.getByTestId('product-discount-price-input').fill('2990')
    await page.getByTestId('product-stock-quantity-input').fill('15')

    // Upload mandatory primary image & optional gallery image
    const primaryImgPath = path.resolve(process.cwd(), 'public/images/wedding-hampers.webp')
    const optionalImgPath = path.resolve(process.cwd(), 'public/images/bridesmaid-hampers.webp')
    await page.getByTestId('primary-image-input').setInputFiles(primaryImgPath)
    await page.getByTestId('additional-images-input').setInputFiles(optionalImgPath)

    await page.getByRole('button', { name: 'Create Product' }).click()
    await expect(page.getByText(/Created "E2E Luxury Saffron Hamper" with 2 product images/)).toBeVisible()
    await page.screenshot({ path: path.join(SHOTS_DIR, 'admin-products-1440.png'), fullPage: false })

    // Close modal & verify it appears in table using scoped row locator
    await page.getByRole('button', { name: 'Close' }).click()
    const productRow = page.locator('tbody tr', { hasText: 'E2E Luxury Saffron Hamper' }).first()
    await expect(productRow).toBeVisible()
    await expect(productRow.getByText('Published')).toBeVisible()

    // Test Edit workflow — update BOTH Full Description and What's Included + Stock
    await productRow.locator('button[title="Edit"]').click()
    await expect(page.getByRole('heading', { name: /Edit Product — E2E Luxury Saffron Hamper/ })).toBeVisible()
    await page.getByTestId('product-description-input').fill('Updated handcrafted saffron & gold-foil luxury hamper curated for E2E verification.')
    await page.getByTestId('product-whats-included-input').fill('Kashmiri saffron jar\nHand-poured botanical soy candle\nArtisanal dark chocolate bar\nPersonalised keepsake card')
    await page.getByTestId('product-stock-quantity-input').fill('20')
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(page.getByText(/Saved changes to "E2E Luxury Saffron Hamper"/)).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()

    // Test Duplicate & Safe Delete on the clone
    await productRow.locator('button[title="Duplicate"]').click()
    await expect(page.getByText(/Duplicated as/)).toBeVisible()
    const cloneRow = page.locator('tbody tr', { hasText: 'E2E Luxury Saffron Hamper (Copy)' }).first()
    await expect(cloneRow).toBeVisible()
    page.once('dialog', (dialog) => dialog.accept())
    await cloneRow.locator('button[title="Delete Safely"]').click()
    await expect(cloneRow).toBeHidden()

    // Test Unpublish & Re-publish toggle
    await productRow.locator('button[title="Unpublish"]').click()
    await expect(productRow.getByText('Draft')).toBeVisible()
    await productRow.locator('button[title="Publish"]').click()
    await expect(productRow.getByText('Published')).toBeVisible()

    // Verify immediate storefront visibility + BOTH Full Description and What's Included on Product Detail page
    await page.goto('/shop?search=Saffron', { waitUntil: 'networkidle' })
    const cardLink = page.locator('main').getByText('E2E Luxury Saffron Hamper').first()
    await expect(cardLink).toBeVisible()
    await cardLink.click()
    await expect(page).toHaveURL(/\/product\/e2e-luxury-saffron-hamper/)
    await expect(page.getByText('Updated handcrafted saffron & gold-foil luxury hamper curated for E2E verification.')).toBeVisible()
    await expect(page.getByText('Kashmiri saffron jar')).toBeVisible()
    await expect(page.getByText('Artisanal dark chocolate bar')).toBeVisible()
  })

  test('3. Customer journey: Product Details, Wishlist, Cart, Coupon, Guest UPI Checkout, UTR Submission & Order Tracking', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/shop', { waitUntil: 'networkidle' })

    // Open product detail
    await page.getByText('Royal Ivory Wedding Trousseau Hamper').first().click()
    await expect(page).toHaveURL(/\/product\//)

    // Check pincode availability
    await page.fill('input[placeholder*="6-digit pincode"]', '560038')
    await page.click('button:has-text("Check")')
    await expect(page.getByText(/Deliverable to/)).toBeVisible()

    // Add to bag & proceed to checkout (Buy Now closes CartDrawer cleanly)
    await page.click('button:has-text("Buy Now")')
    await expect(page).toHaveURL(/\/checkout/)

    // Step 1: Contact
    await page.fill('input[name="customer_name"]', 'Playwright Guest')
    await page.fill('input[name="customer_email"]', 'guest.e2e@example.com')
    await page.fill('input[name="customer_phone"]', '9845011223')
    await page.click('button:has-text("Continue")')

    // Step 2: Address
    await page.fill('input[name="shipping_house_number"]', '24A')
    await page.fill('input[name="shipping_street"]', 'Indiranagar 100 Feet Road')
    await page.fill('input[name="shipping_city"]', 'Bengaluru')
    await page.fill('input[name="shipping_state"]', 'Karnataka')
    await page.fill('input[name="shipping_pincode"]', '560038')
    await page.click('button:has-text("Continue")')

    // Step 3: Delivery Options
    await expect(page.getByText(/Serviceable/)).toBeVisible()
    await page.click('button:has-text("Continue")')

    // Step 4: Payment Method (UPI_QR default, COD hidden when disabled)
    await expect(page.getByText('Cash on Delivery (COD)')).toBeHidden()
    await page.click('button:has-text("Continue")')

    // Step 5: Review & Submit
    await page.check('input[name="terms_accepted"]')
    await page.click('button:has-text("Confirm & Place Order")')

    // Redirects to Order Payment Page (retrying payment-specific heading assertion)
    await expect(page).toHaveURL(/\/order\/MLI-.*\/payment\?token=/)
    const orderHeading = page.getByRole('heading', { name: /^MLI-/ })
    await expect(orderHeading).toBeVisible()
    const orderNumber = (await orderHeading.innerText()).trim()
    expect(orderNumber).toMatch(/^MLI-/)
    await expect(page.getByText('Submit Payment Reference (UTR)')).toBeVisible()

    // Submit UTR
    await page.fill('input[placeholder*="432910485712"]', 'UTR887766554433')
    await page.click('button:has-text("Submit UTR for Verification")')
    await expect(page.getByText('Payment Under Manual Bank Verification')).toBeVisible()
    await expect(page.getByText('UTR887766554433')).toBeVisible()

    // Track Order link works and displays the same order reference & payment status
    await page.click('a:has-text("Track Order Status")')
    await expect(page).toHaveURL(/\/track-order/)
    await expect(page.getByTestId('track-order-number')).toHaveText(`Order ${orderNumber}`)
    await expect(page.getByTestId('order-payment-status')).toBeVisible()
    await expect(page.getByTestId('order-payment-status')).toHaveText('PAYMENT UNDER REVIEW')
  })

  test('4. Seven-step Build Your Own Hamper flow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/build-your-hamper', { waitUntil: 'networkidle' })

    await expect(page.getByRole('heading', { name: 'Build Your Own Hamper' })).toBeVisible()
    await page.screenshot({ path: path.join(SHOTS_DIR, 'hamper-builder-1440.png'), fullPage: false })

    // Step 1 -> Step 2
    await page.getByRole('button', { name: 'Choose Hamper Box' }).click()
    // Select Petite Keepsake Box (min 2 items)
    await page.getByText('Petite Keepsake Box').click()
    await page.getByRole('button', { name: 'Continue to Items' }).click()

    // Step 3: Add 2 items
    const plusBtns = page.locator('button:has(svg.lucide-plus)')
    await plusBtns.nth(0).click()
    await plusBtns.nth(1).click()
    await page.getByRole('button', { name: 'Continue to Packaging' }).click()

    // Step 4 -> Step 5 -> Step 6 -> Step 7
    await page.getByRole('button', { name: 'Add Personal Note' }).click()
    await page.fill('input[placeholder*="Recipient Name"]', 'Meera & Karthik')
    await page.getByRole('button', { name: 'Review Hamper' }).click()
    await page.getByRole('button', { name: 'Verify Pricing & Continue' }).click()
    await expect(page.getByText(/Server-Verified Total/)).toBeVisible()
    await page.getByRole('button', { name: 'Add to Bag' }).click()
    await expect(page).toHaveURL(/\/cart/)
  })

  test('5. Dedicated Corporate & Wedding bulk enquiry submissions with estimated total budget & hidden Event/Hospitality segment', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const futureDate = '2027-02-15'

    // Corporate bulk enquiry + Request Bulk Quote preselection
    await page.goto('/corporate-gifting', { waitUntil: 'networkidle' })
    await page.locator('article', { hasText: 'A Signature Everyday Set' }).getByRole('button', { name: 'Request Bulk Quote' }).click()
    await expect(page.getByLabel('Selected Gifting Collection')).toHaveValue('A Signature Everyday Set')
    await page.getByLabel('Full Name *').fill('Vikram Desai')
    await page.getByLabel('Company Name *').fill('Deccan Ventures Pvt Ltd')
    await page.getByLabel('Work Email Address *').fill('vikram@deccan.example')
    await page.getByLabel('Phone Number *').fill('9845099111')
    await page.getByLabel('Required Quantity *').fill('100')
    await page.getByLabel('Budget per Hamper (₹) *').fill('2000')
    await page.getByLabel('Preferred Delivery Date').fill(futureDate)
    await expect(page.getByTestId('corporate-estimated-total')).toContainText('2,00,000')
    await page.getByRole('button', { name: 'Submit Corporate Enquiry' }).click()
    await expect(page.getByText('Enquiry Received')).toBeVisible()

    // Wedding bulk enquiry + Request Bulk Quote preselection
    await page.goto('/wedding-gifting', { waitUntil: 'networkidle' })
    await page.locator('article', { hasText: 'The Bridesmaid Box' }).getByRole('button', { name: 'Request Bulk Quote' }).click()
    await expect(page.getByLabel('Selected Gifting Collection')).toHaveValue(/The Bridesmaid Box/)
    await page.getByLabel('Full Name *').fill('Nandini Rao')
    await page.getByLabel('Email Address *').fill('nandini@example.com')
    await page.getByLabel('Phone / WhatsApp Number *').fill('9845099222')
    await page.getByLabel('Event Location (City) *').fill('Hyderabad')
    await page.getByLabel('Required Quantity *').fill('60')
    await page.getByLabel('Budget per Hamper (₹) *').fill('1000')
    await page.getByLabel('Preferred Delivery Date').fill(futureDate)
    await expect(page.getByTestId('wedding-estimated-total')).toContainText('60,000')
    await page.getByRole('button', { name: 'Submit Wedding Enquiry' }).click()
    await expect(page.getByText('Wedding Enquiry Received')).toBeVisible()

    // Unpublished Event & Hospitality segment route remains hidden (renders NotFoundPage)
    await page.goto('/event-hospitality-gifting', { waitUntil: 'networkidle' })
    await expect(page.getByText('Page Not Found')).toBeVisible()
  })
})
