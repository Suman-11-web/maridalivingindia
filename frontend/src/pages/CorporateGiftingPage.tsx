import { useState } from 'react'
import { Briefcase, CheckCircle2, Gift, Sparkles, Users } from 'lucide-react'
import { apiRequest } from '../services/api'
import { usePageSEO } from '../hooks/useSiteSettings'

export function CorporateGiftingPage() {
  usePageSEO('Corporate & Bulk Gifting in Bengaluru', 'Bespoke employee gifting, client appreciation boxes, festival hampers, and custom foil branding by Mrida Living India.')
  const [form, setForm] = useState({
    customer_name: '',
    company_name: '',
    email: '',
    phone: '',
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
    { icon: Sparkles, title: 'Festival Gifting', text: 'Opulent Diwali, New Year, and Ugadi bulk hampers across India.' },
    { icon: Gift, title: 'Custom Branding', text: 'Gold-foil company monograms, custom ribbon palettes, and branded sleeves.' },
  ]

  return (
    <div>
      <section className="relative py-24 bg-[#252E17] text-[#FAF6ED] overflow-hidden">
        <img src="/images/banners/corporate-hero.webp" alt="Corporate Gifting" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        <div className="luxury-container relative z-10 max-w-3xl">
          <p className="text-xs tracking-[0.26em] uppercase text-[#C6A46B]">Corporate & Bulk Concierge</p>
          <h1 className="font-serif-luxury text-4xl sm:text-6xl mt-2">
            Corporate Gifting, <em className="italic text-[#C6A46B]">Elevated</em>
          </h1>
          <p className="mt-4 text-base text-[#EDE2D2]/90">
            Thoughtfully curated executive hampers with custom foil branding and multi-address pan-India delivery from our Bengaluru atelier.
          </p>
        </div>
      </section>

      <section className="luxury-container py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {pillars.map((p) => (
          <div key={p.title} className="bg-white border border-[#EDE2D2] p-6">
            <p.icon className="w-6 h-6 text-[#C6A46B] mb-3" />
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">{p.title}</h2>
            <p className="text-xs text-[#6B645A] mt-1.5 leading-relaxed">{p.text}</p>
          </div>
        ))}
      </section>

      <section className="luxury-container pb-16 max-w-3xl">
        <div className="bg-white border border-[#C6A46B]/30 p-8">
          <h2 className="font-serif-luxury text-3xl text-[#252E17] mb-2">Request a Corporate Quotation</h2>
          <p className="text-xs text-[#6B645A] mb-6">Our corporate gifting specialists respond within 1 business day with a curated lookbook and pricing.</p>

          {submitted ? (
            <div className="p-6 bg-[#FAF6ED] border border-[#39451F] text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#39451F] mx-auto" />
              <p className="font-serif-luxury text-2xl text-[#252E17]">Enquiry Received</p>
              <p className="text-xs text-[#6B645A]">Thank you! Our Bengaluru corporate concierge has logged your request and will contact you shortly.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required placeholder="Your Name *" value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Company Name *" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required type="email" placeholder="Work Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Phone Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required type="number" min={10} placeholder="Required Quantity *" value={form.required_quantity} onChange={(e) => setForm({ ...form, required_quantity: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Estimated Budget per Box *" value={form.estimated_budget} onChange={(e) => setForm({ ...form, estimated_budget: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input type="date" value={form.required_delivery_date} onChange={(e) => setForm({ ...form, required_delivery_date: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
                <input required placeholder="Gifting Occasion *" value={form.gifting_occasion} onChange={(e) => setForm({ ...form, gifting_occasion: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              </div>
              <textarea rows={2} placeholder="Custom branding requirements (foil logo, branded sleeve, ribbon colour...)" value={form.custom_branding_requirements} onChange={(e) => setForm({ ...form, custom_branding_requirements: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <textarea rows={3} placeholder="Additional message or delivery locations" value={form.additional_message} onChange={(e) => setForm({ ...form, additional_message: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <button type="submit" disabled={submitting} className="btn-olive px-8 py-3.5 text-xs uppercase tracking-[0.2em]">
                {submitting ? 'Submitting...' : 'Submit Corporate Enquiry'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
