import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, CheckCircle2, Download, Eye, FileText, Gift, Sparkles, X } from 'lucide-react'
import { apiRequest } from '../services/api'
import { usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'
import {
  WEDDING_CATALOGUE_ITEMS,
  WEDDING_CUSTOMIZATION_BULLETS,
  type WeddingCatalogueItem,
} from '../data/clientCatalogues'

export function WeddingGiftingPage() {
  usePageSEO(
    'Wedding & Occasion Gifting',
    'Curated wedding hampers, bridesmaid boxes, welcome essentials, Haldi & Mehendi favours, and bespoke bulk gifting across India.'
  )
  const { data: siteData } = useSiteSettings()
  const settings = siteData?.settings
  const showCatalogue = settings?.show_wedding_catalogue !== false
  const catalogueUrl = settings?.wedding_catalogue_url || '/api/v1/catalogues/wedding/'

  const formRef = useRef<HTMLElement | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<WeddingCatalogueItem | null>(null)
  const [form, setForm] = useState({
    customer_name: '',
    couple_or_family_name: '',
    email: '',
    phone: '',
    selected_collection: '',
    event_type: 'Wedding Room Hampers & Return Gifts',
    event_date: '',
    event_city: '',
    required_quantity: '50',
    estimated_budget: '₹500 – ₹1,000 per hamper',
    preferred_color_theme: '',
    packaging_preferences: '',
    greeting_card_requirements: '',
    customisation_preferences: '',
    additional_message: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const prefillCollection = (item: WeddingCatalogueItem, notePrefix?: string) => {
    setForm((prev) => ({
      ...prev,
      selected_collection: `${item.title} (${item.priceDisplay})`,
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
    setSubmitting(true)
    setError('')
    try {
      await apiRequest('/enquiries/wedding/', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          required_quantity: Number(form.required_quantity) || 50,
          event_date: form.event_date || null,
        }),
      })
      setSubmitted(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative py-20 sm:py-24 bg-[#39451F] text-[#FAF6ED] overflow-hidden">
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
              Explore 6 Collections
            </a>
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

      {/* 6 Official Wedding Catalogue Collections */}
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {WEDDING_CATALOGUE_ITEMS.map((item, idx) => (
            <motion.article
              key={item.key}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.45, delay: idx * 0.05 }}
              className="bg-white rounded-2xl border border-[#E8DFCE] overflow-hidden flex flex-col shadow-[0_8px_28px_-16px_rgba(37,46,23,0.16)] hover:border-[#C6A46B] transition"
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
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[#3E3932]">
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
                    className="w-full rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] py-2.5 px-4 text-xs font-medium tracking-wide transition"
                  >
                    Request Bulk Quote
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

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

      {/* Wedding Customisation & Bulk Quote Enquiry Form */}
      <section ref={formRef} className="luxury-container pb-16 max-w-3xl">
        <div className="bg-white rounded-3xl border border-[#C6A46B]/35 p-8 sm:p-10 shadow-xs">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#C6A46B] font-semibold">Bespoke Wedding Quote</p>
          <h2 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17] mt-1 mb-2">
            Book a Wedding Gifting Consultation
          </h2>
          <p className="text-xs text-[#6B645A] mb-6">
            Share your ceremony dates, guest count, colour palette, and packaging preferences — our curators will prepare a tailored wedding proposal.
          </p>

          {submitted ? (
            <div className="p-6 rounded-2xl bg-[#FAF6ED] border border-[#39451F] text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#39451F] mx-auto" />
              <p className="font-serif-luxury text-2xl text-[#252E17]">Wedding Enquiry Received</p>
              <p className="text-xs text-[#6B645A]">
                Our wedding curation specialists will reach out with a tailored proposal and sample options.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required placeholder="Your Name *" value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input placeholder="Couple / Family Name" value={form.couple_or_family_name} onChange={(e) => setForm({ ...form, couple_or_family_name: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Phone / WhatsApp *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <select
                  value={form.selected_collection}
                  onChange={(e) => setForm({ ...form, selected_collection: e.target.value })}
                  className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm bg-white"
                >
                  <option value="">Select Wedding Collection (Optional)</option>
                  {WEDDING_CATALOGUE_ITEMS.map((item) => (
                    <option key={item.key} value={`${item.title} (${item.priceDisplay})`}>
                      {item.title} ({item.priceDisplay})
                    </option>
                  ))}
                  <option value="Custom Bespoke Wedding Hamper">Custom Bespoke Wedding Hamper</option>
                </select>
                <input required placeholder="Event Type (Wedding, Haldi, Mehendi, Return Gifts) *" value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Event City *" value={form.event_city} onChange={(e) => setForm({ ...form, event_city: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required type="number" min={10} placeholder="Estimated Hamper Quantity (10–500+) *" value={form.required_quantity} onChange={(e) => setForm({ ...form, required_quantity: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Estimated Budget per Hamper *" value={form.estimated_budget} onChange={(e) => setForm({ ...form, estimated_budget: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input placeholder="Preferred Colour Theme / Palette" value={form.preferred_color_theme} onChange={(e) => setForm({ ...form, preferred_color_theme: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input placeholder="Packaging Preferences (Box, Ribbon, Sleeve)" value={form.packaging_preferences} onChange={(e) => setForm({ ...form, packaging_preferences: e.target.value })} className="rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              </div>
              <input placeholder="Greeting Card / Monogram / Couple Initials Requirements" value={form.greeting_card_requirements} onChange={(e) => setForm({ ...form, greeting_card_requirements: e.target.value })} className="w-full rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <textarea rows={2} placeholder="Item swaps or customisation preferences" value={form.customisation_preferences} onChange={(e) => setForm({ ...form, customisation_preferences: e.target.value })} className="w-full rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <textarea rows={3} placeholder="Additional notes or destination delivery details" value={form.additional_message} onChange={(e) => setForm({ ...form, additional_message: e.target.value })} className="w-full rounded-xl border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <button type="submit" disabled={submitting} className="rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] px-8 py-3.5 text-xs font-medium uppercase tracking-[0.2em] transition">
                {submitting ? 'Submitting...' : 'Submit Wedding Enquiry'}
              </button>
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
                <ul className="mt-4 space-y-1.5 text-xs text-[#252E17] flex-1">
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
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
