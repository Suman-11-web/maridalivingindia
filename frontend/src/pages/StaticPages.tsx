import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { apiRequest } from '../services/api'
import { usePageSEO, useSiteSettings } from '../hooks/useSiteSettings'

export function ContentPageView({ forcedSlug }: { forcedSlug?: string }) {
  const { slug: paramSlug } = useParams()
  const slug = forcedSlug || paramSlug || 'about'
  const { data: page, isLoading } = useQuery({
    queryKey: ['content-page', slug],
    queryFn: () => apiRequest(`/pages/${slug}/`),
  })

  usePageSEO(page?.seo_title || page?.title, page?.seo_description || page?.subtitle)

  if (isLoading) return <div className="luxury-container py-20 text-center text-sm text-[#6B645A]">Loading...</div>
  if (!page) return <NotFoundPage />

  return (
    <div className="luxury-container py-14 max-w-4xl">
      <div className="border-b border-[#EDE2D2] pb-8 mb-8">
        <p className="text-[11px] uppercase tracking-[0.25em] text-[#C6A46B]">Mrida Living India</p>
        <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">{page.title}</h1>
        {page.subtitle && <p className="mt-2 text-sm text-[#6B645A]">{page.subtitle}</p>}
        {page.is_draft_notice && (
          <div className="mt-4 p-3.5 bg-[#FAF6ED] border border-[#C6A46B] text-xs text-[#252E17]">
            <strong>Editable Legal Draft:</strong> Administrators can customise this policy directly in Admin Studio → Website → Legal Pages before commercial launch.
          </div>
        )}
      </div>

      {slug === 'about' && (
        <img
          src="/images/build-your-own-hamper.webp"
          alt="Mrida Living India Bengaluru Atelier"
          className="w-full aspect-[16/9] object-cover mb-10 rounded-2xl border border-[#EDE2D2]"
        />
      )}

      <div className="space-y-8">
        {(page.sections || []).map((sec: { heading: string; body: string }, i: number) => (
          <section key={i} className="bg-white border border-[#EDE2D2] p-7">
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">{sec.heading}</h2>
            <p className="mt-2.5 text-sm text-[#6B645A] leading-relaxed whitespace-pre-line">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  )
}

export function ContactPage() {
  usePageSEO('Contact Us')
  const { data: siteData } = useSiteSettings()
  const s = siteData?.settings
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', subject: '', message: '' })
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await apiRequest('/contact/', { method: 'POST', body: JSON.stringify(form) })
      setSent(true)
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div className="luxury-container py-14 grid grid-cols-1 lg:grid-cols-2 gap-12">
      <div>
        <p className="text-[11px] uppercase tracking-[0.25em] text-[#C6A46B]">Bengaluru Concierge</p>
        <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Get in Touch</h1>
        <p className="mt-3 text-sm text-[#6B645A] leading-relaxed">
          Have a question about custom hampers, wedding timelines, or an active order? Write to us or visit our Bengaluru atelier by appointment.
        </p>

        <div className="mt-8 space-y-4 text-sm text-[#29251F]">
          <p className="flex items-start gap-3"><MapPin className="w-5 h-5 text-[#C6A46B] shrink-0" /> {s?.studio_address || 'Bengaluru, Karnataka, India'}</p>
          <p className="flex items-center gap-3">
            <Phone className="w-5 h-5 text-[#C6A46B]" />
            {s?.contact_phone && !s.contact_phone.includes('98450') ? s.contact_phone : '+91 63607 46618'}
          </p>
          <a
            href={`https://wa.me/${(s?.whatsapp_number && !s.whatsapp_number.includes('98450') ? s.whatsapp_number : '916360746618').replace(/\D/g, '')}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2.5 text-[#39451F] font-medium hover:text-[#C6A46B] transition"
          >
            <MessageCircle className="w-5 h-5 text-[#C6A46B]" /> Chat on WhatsApp (+91 63607 46618)
          </a>
          {s?.contact_email && <p className="flex items-center gap-3"><Mail className="w-5 h-5 text-[#C6A46B]" /> {s.contact_email}</p>}
        </div>
      </div>

      <div className="bg-white border border-[#EDE2D2] p-8">
        {sent ? (
          <div className="text-center py-8 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-[#39451F] mx-auto" />
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">Message Sent</h2>
            <p className="text-xs text-[#6B645A]">Thank you for reaching out. Our concierge team will respond shortly.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="p-3 bg-red-50 text-red-700 text-xs">{error}</div>}
            <input required placeholder="Full Name *" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
              <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
            </div>
            <input required placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
            <textarea required rows={4} placeholder="Your Message *" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm" />
            <button type="submit" className="btn-olive px-8 py-3.5 text-xs uppercase tracking-[0.2em]">Send Message</button>
          </form>
        )}
      </div>
    </div>
  )
}

export function NotFoundPage() {
  usePageSEO('Page Not Found')
  return (
    <div className="luxury-container py-24 text-center">
      <p className="text-xs tracking-[0.26em] uppercase text-[#C6A46B]">404</p>
      <h1 className="font-serif-luxury text-5xl text-[#252E17] mt-2">Page Not Found</h1>
      <p className="text-sm text-[#6B645A] mt-3">The creation or page you’re looking for may have moved.</p>
      <Link to="/" className="mt-7 inline-block btn-olive px-8 py-3.5 text-xs uppercase tracking-[0.2em]">
        Return Home
      </Link>
    </div>
  )
}
