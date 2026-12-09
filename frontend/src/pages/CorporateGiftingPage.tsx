import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Briefcase, Check, CheckCircle2, Download, FileText, Gift, Sparkles, Users } from 'lucide-react'
import { apiRequest } from '../services/api'
import { usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'
import {
  CORPORATE_ADDONS,
  CORPORATE_CATALOGUE_ITEMS,
  CORPORATE_DISCLAIMER,
  type CorporateCatalogueItem,
} from '../data/clientCatalogues'

export function CorporateGiftingPage() {
  usePageSEO(
    'Corporate & Bulk Gifting',
    'Bespoke corporate gifting hampers, employee onboarding kits, client appreciation boxes, and custom branding across India by Mrida Living.'
  )
  const { data: siteData } = useSiteSettings()
  const settings = siteData?.settings
  const showCatalogue = settings?.show_corporate_catalogue !== false
  const catalogueUrl = settings?.corporate_catalogue_url || '/api/v1/catalogues/corporate/'

  const formRef = useRef<HTMLElement | null>(null)
  const [form, setForm] = useState({
    customer_name: '',
    company_name: '',
    email: '',
    phone: '',
    selected_collection: '',
    required_quantity: '50',
    estimated_budget: '₹1,500 – ₹3,500 per box',
    required_delivery_date: '',
    gifting_occasion: 'Client Appreciation',
    custom_branding_requirements: '',
    additional_message: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const prefillCollection = (item: CorporateCatalogueItem, customNote?: string) => {
    setForm((prev) => ({
      ...prev,
      selected_collection: item.title,
      custom_branding_requirements: customNote
        ? `${customNote} (${item.title})`
        : prev.custom_branding_requirements,
    }))
    setSubmitted(false)
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await apiRequest('/enquiries/corporate/', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          required_quantity: Number(form.required_quantity) || 25,
          required_delivery_date: form.required_delivery_date || null,
        }),
      })
      setSubmitted(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const pillars = [
    { icon: Users, title: 'Employee Gifting', text: 'Onboarding welcome kits, work anniversaries, and leadership milestones.' },
    { icon: Briefcase, title: 'Client Appreciation', text: 'Boardroom-worthy hampers that reflect your brand’s stature.' },
    { icon: Sparkles, title: 'Festival Gifting', text: 'Refined Diwali, New Year, and seasonal bulk hampers delivered across India.' },
    { icon: Gift, title: 'Custom Branding', text: 'Gold-foil company logos, custom ribbon palettes, and branded sleeves.' },
  ]

  return (
    <div>
      {/* Editorial Hero featuring official Corporate Catalogue cover visual */}
      <section className="relative py-20 sm:py-24 bg-[#252E17] text-[#FAF6ED] overflow-hidden">
        <img
          src="/images/catalogues/corporate/corporate-collection-hero.webp"
          alt="Mrida Living Corporate Gifting Collection"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1D2512]/95 via-[#252E17]/85 to-[#252E17]/65" />
        <div className="luxury-container relative z-10 max-w-3xl">
          <p className="text-xs tracking-[0.26em] uppercase text-[#C6A46B]">
            Corporate Orders · Custom Curation · Bulk Gifting
          </p>
          <h1 className="font-serif-luxury text-4xl sm:text-6xl mt-2 leading-tight">
            Corporate Gifting <em className="italic text-[#E6D0A2]">Collection</em>
          </h1>
          <p className="mt-4 text-base text-[#EDE2D2]/90 leading-relaxed">
            Thoughtful gifts. Beautifully presented. Made memorable. Bespoke executive hampers with custom branding and multi-address pan-India delivery.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#corporate-collections"
              className="rounded-full bg-[#E6D0A2] hover:bg-[#F5E6C4] text-[#252E17] px-6 py-3 text-xs font-semibold uppercase tracking-wider transition"
            >
              Explore 8 Collections
            </a>
            {showCatalogue && (
              <>
                <a
                  href={catalogueUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-white/10 hover:bg-white/20 border border-[#E6D0A2]/50 text-[#FAF6ED] px-5 py-3 text-xs font-medium inline-flex items-center gap-2 transition"
                >
                  <FileText className="w-4 h-4 text-[#E6D0A2]" /> View Corporate Catalogue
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

      {/* 4 Corporate Pillars */}
      <section className="luxury-container pt-14 pb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {pillars.map((p) => (
          <div key={p.title} className="bg-white rounded-2xl border border-[#EDE2D2] p-6 shadow-2xs">
            <p.icon className="w-6 h-6 text-[#C6A46B] mb-3" />
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">{p.title}</h2>
            <p className="text-xs text-[#6B645A] mt-1.5 leading-relaxed">{p.text}</p>
          </div>
        ))}
      </section>

      {/* 8 Official Corporate Quotation-Only Collections (NO invented prices, NEVER ₹0) */}
      <section id="corporate-collections" className="luxury-container py-10">
        <div className="mb-10">
          <p className="text-[11px] tracking-[0.24em] uppercase text-[#C6A46B] font-semibold">
            Quotation-Only Catalogue
          </p>
          <h2 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">
            Curated Corporate Sets
          </h2>
          <p className="text-sm text-[#6B645A] mt-2 max-w-2xl">
            Every corporate collection is priced transparently on request based on order quantity, logo branding, and packaging customisations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {CORPORATE_CATALOGUE_ITEMS.map((item, idx) => (
            <motion.article
              key={item.key}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.45, delay: idx * 0.04 }}
              className="bg-white rounded-2xl border border-[#E8DFCE] overflow-hidden flex flex-col shadow-[0_8px_26px_-16px_rgba(37,46,23,0.16)] hover:border-[#C6A46B] transition"
            >
              <div className="relative aspect-[4/4] bg-[#F4EDE0] overflow-hidden">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#252E17]/88 text-[#E6D0A2] text-[10px] font-semibold uppercase tracking-wider">
                  Custom Quote
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="font-serif-luxury text-xl text-[#252E17] font-medium leading-snug">{item.title}</h3>
                <p className="text-xs italic text-[#8D7344] mt-1">{item.tagline}</p>
                <p className="text-xs text-[#6B645A] mt-2 leading-relaxed">{item.description}</p>
                <ul className="mt-3.5 pt-3 border-t border-[#F0E7D8] space-y-1 text-xs text-[#3E3932] flex-1">
                  {item.items.map((entry) => (
                    <li key={entry} className="inline-flex items-start gap-1.5 w-full">
                      <Check className="w-3.5 h-3.5 text-[#39451F] shrink-0 mt-0.5" />
                      <span>{entry}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 pt-3.5 border-t border-[#F0E7D8] flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => prefillCollection(item)}
                    className="w-full rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] py-2.5 px-4 text-xs font-medium tracking-wide transition"
                  >
                    Request a Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => prefillCollection(item, 'Customise items, branding & packaging')}
                    className="w-full rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] py-2 px-4 text-xs font-medium transition"
                  >
                    Customize This Hamper
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

        {/* Make It Extra Special Add-Ons & Official Catalogue Disclaimer */}
        <div className="mt-10 bg-[#F3ECE0] rounded-3xl border border-[#E2D6C1] p-7 sm:p-9">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-[10px] tracking-[0.24em] uppercase text-[#9A7B46] font-semibold">
                Make It Extra Special
              </p>
              <h3 className="font-serif-luxury text-3xl text-[#252E17] mt-0.5">Optional Add-Ons &amp; Branding</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {CORPORATE_ADDONS.map((addon) => (
                <span
                  key={addon}
                  className="px-4 py-2 rounded-full bg-white border border-[#E2D6C1] text-xs font-medium text-[#252E17]"
                >
                  {addon}
                </span>
              ))}
            </div>
          </div>
          <p className="mt-5 pt-4 border-t border-[#E2D6C1] text-xs text-[#6B645A] leading-relaxed">
            {CORPORATE_DISCLAIMER}
          </p>
        </div>
      </section>

      {/* Corporate Quotation Form */}
      <section ref={formRef} className="luxury-container py-12 max-w-3xl">
        <div className="bg-white rounded-3xl border border-[#C6A46B]/35 p-8 sm:p-10 shadow-xs">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A46B] font-semibold">
            Your Vision, Beautifully Curated.
          </p>
          <h2 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1 mb-2">
            Request a Corporate Quotation
          </h2>
          <p className="text-xs text-[#6B645A] mb-6">
            Our corporate gifting specialists respond within 1 business day with tailored pricing, branding mockups, and delivery timelines.
          </p>

          {submitted ? (
            <div className="p-6 rounded-2xl bg-[#FAF6ED] border border-[#39451F] text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#39451F] mx-auto" />
              <p className="font-serif-luxury text-2xl text-[#252E17]">Enquiry Received</p>
              <p className="text-xs text-[#6B645A]">
                Thank you! Our corporate concierge has logged your request and will contact you shortly with a custom quotation.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required placeholder="Your Name *" value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Company Name *" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required type="email" placeholder="Work Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Phone Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <select
                  value={form.selected_collection}
                  onChange={(e) => setForm({ ...form, selected_collection: e.target.value })}
                  className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm bg-white sm:col-span-2"
                >
                  <option value="">Select Corporate Collection (Optional)</option>
                  {CORPORATE_CATALOGUE_ITEMS.map((item) => (
                    <option key={item.key} value={item.title}>
                      {item.title}
                    </option>
                  ))}
                  <option value="Custom Curated Corporate Hamper">Custom Curated Corporate Hamper</option>
                </select>
                <input required type="number" min={10} placeholder="Required Quantity *" value={form.required_quantity} onChange={(e) => setForm({ ...form, required_quantity: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Estimated Budget per Box *" value={form.estimated_budget} onChange={(e) => setForm({ ...form, estimated_budget: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input type="date" value={form.required_delivery_date} onChange={(e) => setForm({ ...form, required_delivery_date: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Gifting Occasion *" value={form.gifting_occasion} onChange={(e) => setForm({ ...form, gifting_occasion: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              </div>
              <textarea rows={2} placeholder="Custom branding requirements (foil logo, branded sleeve, ribbon colour, optional candles/snacks...)" value={form.custom_branding_requirements} onChange={(e) => setForm({ ...form, custom_branding_requirements: e.target.value })} className="w-full rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <textarea rows={3} placeholder="Additional message or delivery locations" value={form.additional_message} onChange={(e) => setForm({ ...form, additional_message: e.target.value })} className="w-full rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <button type="submit" disabled={submitting} className="rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] px-8 py-3.5 text-xs font-medium uppercase tracking-[0.2em] transition">
                {submitting ? 'Submitting...' : 'Submit Corporate Enquiry'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
