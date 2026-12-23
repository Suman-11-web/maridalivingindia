import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Calendar, Check, CheckCircle2, Download, Eye, FileText, Gift,
  IndianRupee, Loader2, Package, Sparkles, X,
} from 'lucide-react'
import { apiRequest, formatINR } from '../services/api'
import { GoldSparkleBurst, NativeShareButton } from '../components/LuxuryUI'
import { buildBreadcrumbJsonLd, usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'
import type { Product } from '../types'
import {
  mergeWeddingCatalogueItems,
  WEDDING_CUSTOMIZATION_BULLETS,
  type WeddingCatalogueItem,
} from '../data/clientCatalogues'

interface CatalogueApiResponse {
  results?: Product[]
  segment_managed_in_db?: boolean
}

export function WeddingGiftingPage() {
  usePageSEO(
    'Wedding Hampers & Wedding Return Gifts Bengaluru',
    'Curated wedding gift hampers, bridesmaid boxes, guest welcome essentials, Haldi & Mehendi favours, and customized wedding return gifts in Bengaluru with pan-India delivery by Mrida Living India.',
    {
      canonicalPath: '/wedding-gifting',
      ogImage: '/images/catalogues/wedding/the-bridesmaid-box.webp',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Wedding Gifting', path: '/wedding-gifting' },
          ]),
        ],
      },
    }
  )
  const { data: siteData } = useSiteSettings()
  const settings = siteData?.settings
  const showCatalogue = settings?.show_wedding_catalogue !== false
  const catalogueUrl = settings?.wedding_catalogue_url || '/api/v1/catalogues/wedding/'

  const { data: apiWeddingRes } = useQuery<CatalogueApiResponse | Product[]>({
    queryKey: ['wedding-catalogue-products'],
    queryFn: () => apiRequest('/products/?catalogue_segment=WEDDING'),
    staleTime: 30_000,
  })

  const weddingItems = useMemo(() => {
    const isArr = Array.isArray(apiWeddingRes)
    const list = isArr ? apiWeddingRes : apiWeddingRes?.results
    const managedInDb = isArr ? undefined : apiWeddingRes?.segment_managed_in_db
    return mergeWeddingCatalogueItems(list, managedInDb)
  }, [apiWeddingRes])

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const formRef = useRef<HTMLElement | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<WeddingCatalogueItem | null>(null)
  const [form, setForm] = useState({
    customer_name: '',
    couple_or_family_name: '',
    email: '',
    phone: '',
    selected_collection: '',
    event_type: 'Wedding Room Hampers & Return Gifts',
    required_delivery_date: '',
    event_city: '',
    required_quantity: '50',
    budget_per_hamper: '899',
    preferred_color_theme: '',
    packaging_preferences: '',
    greeting_card_requirements: '',
    customisation_preferences: '',
    additional_message: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const numericQty = Math.max(0, parseInt(form.required_quantity, 10) || 0)
  const numericBudget = Math.max(0, parseFloat(form.budget_per_hamper) || 0)
  const estimatedTotal = numericQty > 0 && numericBudget > 0 ? numericQty * numericBudget : 0

  const prefillCollection = (item: WeddingCatalogueItem, notePrefix?: string) => {
    setForm((prev) => ({
      ...prev,
      selected_collection: `${item.title} (${item.priceDisplay})`,
      budget_per_hamper: item.price > 0 ? String(Math.round(item.price)) : prev.budget_per_hamper,
      customisation_preferences: notePrefix
        ? `${notePrefix} — ${item.title}`
        : prev.customisation_preferences,
    }))
    setSelectedDetail(null)
    setSubmitted(false)
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const qty = parseInt(form.required_quantity, 10)
    const perHamper = parseFloat(form.budget_per_hamper)
    if (!Number.isFinite(qty) || qty < 10) {
      setError('Minimum bulk order quantity is 10 hampers.')
      return
    }
    if (!Number.isFinite(perHamper) || perHamper < 100) {
      setError('Please enter a budget per hamper of at least ₹100.')
      return
    }
    if (form.required_delivery_date && form.required_delivery_date < todayIso) {
      setError('Preferred delivery date cannot be in the past.')
      return
    }
    setSubmitting(true)
    try {
      await apiRequest('/enquiries/wedding/', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          required_quantity: qty,
          budget_per_hamper: perHamper.toFixed(2),
          estimated_budget: `${formatINR(perHamper)} per hamper (Est. ${formatINR(qty * perHamper)} total)`,
          required_delivery_date: form.required_delivery_date || null,
          event_date: form.required_delivery_date || null,
        }),
      })
      setSubmitted(true)
    } catch (err: any) {
      setError(err.message || 'Could not submit your wedding bulk enquiry. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="pb-20 lg:pb-0">
      {/* Editorial Hero */}
      <section className="relative py-20 sm:py-24 bg-[#39451F] text-[#FAF6ED] overflow-hidden luxury-grain">
        <img
          src="/images/catalogues/wedding/the-bridesmaid-box.webp"
          alt="Mrida Living Wedding Gifting Collection"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#252E17]/95 via-[#252E17]/80 to-[#252E17]/60" />
        <div className="luxury-container relative z-10 max-w-3xl">
          <p className="text-xs tracking-[0.26em] uppercase text-[#C6A46B]">Wedding &amp; Celebration Concierge</p>
          <h1 className="font-serif-luxury text-4xl sm:text-6xl mt-2 leading-tight">
            Heirloom Wedding <em className="italic text-[#E6D0A2]">Collection</em>
          </h1>
          <p className="mt-4 text-base text-[#EDE2D2]/90 leading-relaxed">
            Curated bridesmaid boxes, guest welcome essentials, Haldi &amp; Mehendi favours, and personalised return hampers crafted to match your celebration palette.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#wedding-collections"
              className="rounded-full bg-[#E6D0A2] hover:bg-[#F5E6C4] text-[#252E17] px-6 py-3 text-xs font-semibold uppercase tracking-wider transition"
            >
              Explore {weddingItems.length > 0 ? `${weddingItems.length} ` : ''}Collections
            </a>
            <a
              href="#wedding-bulk-enquiry"
              className="rounded-full bg-white/10 hover:bg-white/20 border border-[#E6D0A2]/60 text-[#FAF6ED] px-5 py-3 text-xs font-medium transition"
            >
              Request Bulk Quote
            </a>
            <NativeShareButton
              title="Wedding Hampers — Mrida Living India"
              text="Explore curated wedding gift hampers & return gifts by Mrida Living India"
              className="bg-white/10 hover:bg-white/20 border-white/30 text-[#FAF6ED] py-3 px-4"
            />
            {showCatalogue && (
              <>
                <a
                  href={catalogueUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-white/10 hover:bg-white/20 border border-[#E6D0A2]/50 text-[#FAF6ED] px-5 py-3 text-xs font-medium inline-flex items-center gap-2 transition"
                >
                  <FileText className="w-4 h-4 text-[#E6D0A2]" /> View Wedding Catalogue
                </a>
                <a
                  href={`${catalogueUrl}${catalogueUrl.includes('?') ? '&' : '?'}download=1`}
                  className="rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-[#FAF6ED] px-5 py-3 text-xs font-medium inline-flex items-center gap-2 transition"
                >
                  <Download className="w-4 h-4 text-[#E6D0A2]" /> Download PDF
                </a>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Official Wedding Catalogue Collections (Django DB authoritative) */}
      <section id="wedding-collections" className="luxury-container py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">
              Official Wedding Catalogue
            </p>
            <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">
              Curated Wedding Hampers
            </h2>
            <p className="text-sm text-[#6B645A] mt-2 max-w-2xl">
              Indicative catalogue pricing per box. Every hamper is made to order and customizable for intimate or destination weddings from 10 to 500+ boxes.
            </p>
          </div>
          <Link
            to="/build-your-hamper"
            className="rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] px-5 py-2.5 text-xs font-medium inline-flex items-center gap-2 self-start md:self-auto transition"
          >
            <Sparkles className="w-3.5 h-3.5" /> Build Custom Hamper
          </Link>
        </div>

        {weddingItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E8DFCE] p-10 text-center space-y-3">
            <p className="font-serif-luxury text-2xl text-[#252E17]">Bespoke Wedding Curations Available on Request</p>
            <p className="text-xs text-[#6B645A] max-w-lg mx-auto">
              Our seasonal wedding collections are being refreshed. Share your celebration requirements in the bulk enquiry section below for a tailored proposal.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {weddingItems.map((item, idx) => (
              <motion.article
                key={item.key}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.45, delay: idx * 0.05 }}
                className="group bg-white rounded-2xl border border-[#E8DFCE] overflow-hidden flex flex-col shadow-[0_8px_28px_-16px_rgba(37,46,23,0.16)] hover:-translate-y-1.5 hover:shadow-[0_24px_48px_-22px_rgba(37,46,23,0.22)] hover:border-[#C6A46B] transition-all duration-300"
              >
                <div className="relative aspect-[4/3] bg-[#F4EDE0] overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                  />
                  <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#252E17]/90 text-[#E6D0A2] text-sm font-semibold shadow-sm">
                    {item.priceDisplay}
                  </span>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="font-serif-luxury text-2xl text-[#252E17] font-medium">{item.title}</h3>
                  <p className="text-xs text-[#6B645A] mt-1.5 leading-relaxed">{item.description}</p>
                  <div className="mt-4 pt-3.5 border-t border-[#F0E7D8] flex-1">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#9A7B46] font-semibold mb-2">
                      What&apos;s Included
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-[#3E3932]">
                      {item.items.map((entry) => (
                        <li key={entry} className="inline-flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-[#39451F] shrink-0 mt-0.5" />
                          <span>{entry}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-5 pt-4 border-t border-[#F0E7D8] flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDetail(item)}
                      className="flex-1 rounded-full border border-[#E2D6C1] hover:border-[#39451F] text-[#252E17] py-2 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => prefillCollection(item, 'Customise hamper contents & wedding theme')}
                      className="flex-1 rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] py-2 px-3 text-xs font-medium transition"
                    >
                      Customize Hamper
                    </button>
                    <button
                      type="button"
                      onClick={() => prefillCollection(item)}
                      className="w-full btn-olive rounded-full py-2.5 px-4 text-xs font-medium tracking-wide transition"
                    >
                      Request Bulk Quote
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}

        {/* Customization Highlights from Official Catalogue */}
        <div className="mt-12 bg-[#252E17] text-[#FAF6ED] rounded-3xl p-8 sm:p-10 border border-[#C6A46B]/30">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5">
              <p className="text-[11px] tracking-[0.24em] uppercase text-[#E6D0A2]">Tailored To Your Celebration</p>
              <h3 className="font-serif-luxury text-3xl sm:text-4xl mt-1">Customize Every Detail</h3>
              <p className="text-xs sm:text-sm text-[#EDE2D2]/85 mt-2.5 leading-relaxed">
                From intimate bridal showers to multi-day destination weddings, our curators personalise boxes, ribbons, notes, and assortments to suit your vision.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WEDDING_CUSTOMIZATION_BULLETS.map((bullet) => (
                <div
                  key={bullet}
                  className="flex items-center gap-2.5 rounded-xl bg-white/8 border border-white/12 px-4 py-3 text-xs sm:text-sm text-[#FAF6ED]"
                >
                  <Gift className="w-4 h-4 text-[#E6D0A2] shrink-0" />
                  <span>{bullet}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="luxury-container pb-10">
        <div className="gold-divider-foil" aria-hidden="true" />
      </div>

      {/* Dedicated Wedding Bulk-Order Enquiry Section */}
      <section
        id="wedding-bulk-enquiry"
        ref={formRef}
        className="luxury-container pb-20 max-w-4xl scroll-mt-24"
      >
        <div className="bg-white rounded-3xl border border-[#C6A46B]/45 p-7 sm:p-10 shadow-[0_18px_50px_-24px_rgba(37,46,23,0.2)]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#EFE6D7]">
            <div>
              <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">
                Dedicated Wedding Bulk-Order Desk
              </p>
              <h2 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1">
                Request a Wedding Bulk Quotation
              </h2>
              <p className="text-xs sm:text-sm text-[#6B645A] mt-1.5 max-w-2xl">
                Share your guest count, target budget per hamper, delivery date, and personalisation details — our wedding curators will prepare a custom quotation and sample options.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF6ED] border border-[#E2D6C1] text-[11px] font-medium text-[#39451F] self-start sm:self-auto shrink-0">
              <Package className="w-3.5 h-3.5 text-[#C6A46B]" /> 10 to 500+ Hampers
            </span>
          </div>

          {submitted ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 p-8 rounded-2xl bg-[#FAF6ED] border border-[#39451F]/40 text-center space-y-3"
            >
              <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
                <GoldSparkleBurst />
                <CheckCircle2 className="w-10 h-10 text-[#39451F] relative z-10" />
              </div>
              <p className="font-serif-luxury text-3xl text-[#252E17]">Wedding Enquiry Received</p>
              <p className="text-xs sm:text-sm text-[#6B645A] max-w-md mx-auto">
                Thank you, {form.customer_name || 'dear guest'}. Our wedding curation specialists have logged your bulk order enquiry for{' '}
                <strong>{numericQty} hampers</strong> and will contact you shortly with a tailored proposal.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#39451F] underline hover:text-[#252E17]"
              >
                Submit another enquiry
              </button>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-6" data-testid="wedding-bulk-enquiry-form">
              {error && (
                <div role="alert" className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
                  {error}
                </div>
              )}

              {/* Contact & Celebration Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wed-name" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="wed-name"
                    required
                    placeholder="Your Name *"
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div>
                  <label htmlFor="wed-couple" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Couple / Family Name
                  </label>
                  <input
                    id="wed-couple"
                    placeholder="e.g., Ananya & Rohan"
                    value={form.couple_or_family_name}
                    onChange={(e) => setForm({ ...form, couple_or_family_name: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div>
                  <label htmlFor="wed-email" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Email Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="wed-email"
                    required
                    type="email"
                    placeholder="Email *"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div>
                  <label htmlFor="wed-phone" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Phone / WhatsApp Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="wed-phone"
                    required
                    type="tel"
                    placeholder="Phone / WhatsApp *"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div>
                  <label htmlFor="wed-occasion" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Wedding or Occasion Type <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="wed-occasion"
                    required
                    placeholder="Wedding, Haldi, Mehendi, Return Gifts"
                    value={form.event_type}
                    onChange={(e) => setForm({ ...form, event_type: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div>
                  <label htmlFor="wed-city" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Event Location (City) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="wed-city"
                    required
                    placeholder="Event City *"
                    value={form.event_city}
                    onChange={(e) => setForm({ ...form, event_city: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
              </div>

              {/* Quantity, Budget & Delivery Date */}
              <div className="p-5 rounded-2xl bg-[#FAF6ED] border border-[#E8DFCE] space-y-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7B46] font-semibold">
                  Order Quantity, Budget &amp; Delivery Schedule
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="wed-quantity" className="block text-xs font-medium text-[#252E17] mb-1.5">
                      Required Quantity <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="wed-quantity"
                      required
                      type="number"
                      min={10}
                      max={100000}
                      value={form.required_quantity}
                      onChange={(e) => setForm({ ...form, required_quantity: e.target.value })}
                      className="w-full rounded-xl bg-white border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                    />
                  </div>
                  <div>
                    <label htmlFor="wed-budget" className="block text-xs font-medium text-[#252E17] mb-1.5">
                      Budget per Hamper (₹) <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <IndianRupee className="w-3.5 h-3.5 text-[#9A7B46] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="wed-budget"
                        required
                        type="number"
                        min={100}
                        max={500000}
                        step={1}
                        value={form.budget_per_hamper}
                        onChange={(e) => setForm({ ...form, budget_per_hamper: e.target.value })}
                        className="w-full rounded-xl bg-white border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none pl-8 pr-3.5 py-2.5 text-sm transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="wed-delivery-date" className="block text-xs font-medium text-[#252E17] mb-1.5">
                      Preferred Delivery Date
                    </label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 text-[#9A7B46] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="wed-delivery-date"
                        type="date"
                        min={todayIso}
                        value={form.required_delivery_date}
                        onChange={(e) => setForm({ ...form, required_delivery_date: e.target.value })}
                        className="w-full rounded-xl bg-white border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none pl-9 pr-3.5 py-2.5 text-sm transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Estimated Total Budget Summary */}
                <div
                  data-testid="wedding-estimated-total"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3.5 border-t border-[#E6DAC6]"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#252E17]">
                      Estimated Total Budget ({numericQty || 0} hampers × {formatINR(numericBudget)})
                    </p>
                    <p className="text-[11px] text-[#6B645A]">
                      Indicative estimate only — not a confirmed quotation. Final pricing depends on customisation &amp; delivery.
                    </p>
                  </div>
                  <p className="font-serif-luxury text-2xl sm:text-3xl font-semibold text-[#39451F] shrink-0">
                    {estimatedTotal > 0 ? formatINR(estimatedTotal) : '—'}
                  </p>
                </div>
              </div>

              {/* Collection, Theme & Personalisation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label htmlFor="wed-collection" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Selected Gifting Collection
                  </label>
                  <select
                    id="wed-collection"
                    value={form.selected_collection}
                    onChange={(e) => setForm({ ...form, selected_collection: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm bg-white transition"
                  >
                    <option value="">Select Wedding Collection (Optional)</option>
                    {weddingItems.map((item) => (
                      <option key={item.key} value={`${item.title} (${item.priceDisplay})`}>
                        {item.title} ({item.priceDisplay})
                      </option>
                    ))}
                    <option value="Custom Bespoke Wedding Hamper">Custom Bespoke Wedding Hamper</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="wed-theme" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Preferred Colour Theme
                  </label>
                  <input
                    id="wed-theme"
                    placeholder="e.g., Ivory, Olive & Champagne Gold"
                    value={form.preferred_color_theme}
                    onChange={(e) => setForm({ ...form, preferred_color_theme: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div>
                  <label htmlFor="wed-packaging" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Packaging Preferences
                  </label>
                  <input
                    id="wed-packaging"
                    placeholder="e.g., Rigid keepsake box, satin ribbon, custom sleeve"
                    value={form.packaging_preferences}
                    onChange={(e) => setForm({ ...form, packaging_preferences: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="wed-card" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Greeting Card &amp; Monogram Preferences
                  </label>
                  <input
                    id="wed-card"
                    placeholder="e.g., Gold-foil couple initials, custom thank-you message card"
                    value={form.greeting_card_requirements}
                    onChange={(e) => setForm({ ...form, greeting_card_requirements: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="wed-customisation" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Personalization &amp; Customization Requirements
                  </label>
                  <textarea
                    id="wed-customisation"
                    rows={2}
                    placeholder="Item swaps, monogrammed tags, fragrance notes, or hamper modifications"
                    value={form.customisation_preferences}
                    onChange={(e) => setForm({ ...form, customisation_preferences: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="wed-notes" className="block text-xs font-medium text-[#252E17] mb-1.5">
                    Additional Instructions
                  </label>
                  <textarea
                    id="wed-notes"
                    rows={3}
                    placeholder="Destination delivery schedule, venue coordination, or sample box requests"
                    value={form.additional_message}
                    onChange={(e) => setForm({ ...form, additional_message: e.target.value })}
                    className="w-full rounded-xl border border-[#E2D6C1] focus:border-[#39451F] focus:outline-none px-3.5 py-2.5 text-sm transition"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <p className="text-[11px] text-[#6B645A]">
                  No payment is charged now. Our concierge confirms final pricing &amp; availability personally.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-olive rounded-full disabled:opacity-60 px-8 py-3.5 text-xs font-medium uppercase tracking-[0.2em] inline-flex items-center gap-2 transition shadow-sm"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Submitting...' : 'Submit Wedding Enquiry'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Collection Detail Modal */}
      <AnimatePresence>
        {selectedDetail && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedDetail(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="bg-[#FAF6ED] max-w-2xl w-full rounded-3xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 border border-[#E8DFCE] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedDetail.image}
                alt={selectedDetail.title}
                className="w-full h-64 sm:h-full object-cover"
              />
              <div className="p-6 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#C6A46B] font-semibold">
                    Wedding Catalogue
                  </p>
                  <button type="button" onClick={() => setSelectedDetail(null)} aria-label="Close">
                    <X className="w-5 h-5 text-[#252E17]" />
                  </button>
                </div>
                <h3 className="font-serif-luxury text-3xl text-[#252E17] mt-1">{selectedDetail.title}</h3>
                <p className="text-xl font-semibold text-[#39451F] mt-1">{selectedDetail.priceDisplay}</p>
                <p className="text-xs text-[#6B645A] mt-2.5 leading-relaxed">{selectedDetail.description}</p>
                <p className="mt-4 text-[10px] uppercase tracking-[0.2em] text-[#9A7B46] font-semibold">
                  What&apos;s Included
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-[#252E17] flex-1">
                  {selectedDetail.items.map((entry) => (
                    <li key={entry} className="inline-flex items-center gap-2 w-full">
                      <Check className="w-3.5 h-3.5 text-[#39451F] shrink-0" /> {entry}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => prefillCollection(selectedDetail)}
                    className="rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] py-3 text-xs font-medium uppercase tracking-wider transition"
                  >
                    Request Bulk Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => prefillCollection(selectedDetail, 'Customise hamper contents & wedding theme')}
                    className="rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] py-2.5 text-xs font-medium uppercase tracking-wider transition"
                  >
                    Customize This Hamper
                  </button>
                  {selectedDetail.isPublishedInDb && selectedDetail.slug && (
                    <Link
                      to={`/product/${selectedDetail.slug}`}
                      className="text-center text-[11px] text-[#39451F] hover:underline pt-1"
                    >
                      Open Product Page &rarr;
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Glassmorphic Mobile Quote Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF6ED]/92 backdrop-blur-md border-t border-[#C6A46B]/30 px-4 py-3 shadow-[0_-10px_28px_rgba(37,46,23,0.1)]">
        <div className="flex items-center justify-between gap-3 max-w-xl mx-auto">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#9A7B46] font-semibold">Wedding Concierge</p>
            <p className="text-xs font-medium text-[#252E17]">10 to 500+ Custom Hampers</p>
          </div>
          <a
            href="#wedding-bulk-enquiry"
            className="btn-olive rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider shadow-sm"
          >
            Get Instant Quote
          </a>
        </div>
      </div>
    </div>
  )
}
