import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { apiRequest } from '../services/api'
import { usePageSEO } from '../hooks/useSiteSettings'

export function WeddingGiftingPage() {
  usePageSEO('Wedding & Event Gifting', 'Bespoke wedding hampers, bridesmaid boxes, room welcome baskets, and return gifts curated in Bengaluru.')
  const [form, setForm] = useState({
    customer_name: '',
    couple_or_family_name: '',
    email: '',
    phone: '',
    event_type: 'Wedding Room Hampers & Return Gifts',
    event_date: '',
    event_city: 'Bengaluru',
    required_quantity: '100',
    estimated_budget: '₹1,200 – ₹4,500 per hamper',
    customisation_preferences: '',
    additional_message: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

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
      <section className="relative py-24 bg-[#39451F] text-[#FAF6ED] overflow-hidden">
        <img src="/images/banners/wedding-hero.webp" alt="Wedding Gifting" className="absolute inset-0 w-full h-full object-cover opacity-45" />
        <div className="luxury-container relative z-10 max-w-3xl">
          <p className="text-xs tracking-[0.26em] uppercase text-[#C6A46B]">Wedding & Celebration Concierge</p>
          <h1 className="font-serif-luxury text-4xl sm:text-6xl mt-2">
            Heirloom Wedding <em className="italic text-[#C6A46B]">Gifting</em>
          </h1>
          <p className="mt-4 text-base text-[#EDE2D2]/90">
            Monogrammed room baskets, bridesmaid proposal boxes, Haldi & Sangeet favours, and royal return hampers crafted to your wedding palette.
          </p>
        </div>
      </section>

      <section className="luxury-container py-16 max-w-3xl">
        <div className="bg-white border border-[#C6A46B]/30 p-8">
          <h2 className="font-serif-luxury text-3xl text-[#252E17] mb-2">Book a Wedding Gifting Consultation</h2>
          <p className="text-xs text-[#6B645A] mb-6">Share your ceremony dates, guest count, and palette preferences—our curators will craft bespoke options for you.</p>

          {submitted ? (
            <div className="p-6 bg-[#FAF6ED] border border-[#39451F] text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#39451F] mx-auto" />
              <p className="font-serif-luxury text-2xl text-[#252E17]">Wedding Enquiry Received</p>
              <p className="text-xs text-[#6B645A]">Our wedding curation specialists will reach out with a tailored proposal.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required placeholder="Your Name *" value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input placeholder="Couple / Family Name" value={form.couple_or_family_name} onChange={(e) => setForm({ ...form, couple_or_family_name: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Phone / WhatsApp *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Event Type (Wedding, Mehendi, Return Gifts) *" value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Event City *" value={form.event_city} onChange={(e) => setForm({ ...form, event_city: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required type="number" min={10} placeholder="Estimated Hamper Quantity *" value={form.required_quantity} onChange={(e) => setForm({ ...form, required_quantity: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              </div>
              <input required placeholder="Estimated Budget *" value={form.estimated_budget} onChange={(e) => setForm({ ...form, estimated_budget: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <textarea rows={2} placeholder="Colour palette, monogram initials, or preferred contents" value={form.customisation_preferences} onChange={(e) => setForm({ ...form, customisation_preferences: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <textarea rows={3} placeholder="Additional notes" value={form.additional_message} onChange={(e) => setForm({ ...form, additional_message: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <button type="submit" disabled={submitting} className="btn-olive px-8 py-3.5 text-xs uppercase tracking-[0.2em]">
                {submitting ? 'Submitting...' : 'Submit Wedding Enquiry'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
