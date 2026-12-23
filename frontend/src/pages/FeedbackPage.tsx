import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, Heart, Loader2, Quote, Send, Sparkles, Star } from 'lucide-react'
import { apiRequest } from '../services/api'
import { buildBreadcrumbJsonLd, SITE_URL, usePageSEO } from '../hooks/useSiteSettings'
import { GoldSparkleBurst, NativeShareButton } from '../components/LuxuryUI'

interface PublicFeedbackReview {
  id: number
  customer_name: string
  rating: number
  category: string
  category_label: string
  message: string
  created_at: string
}

interface PublicFeedbackResponse {
  summary: {
    total_count: number
    average_rating: number
  }
  results: PublicFeedbackReview[]
}

const FEEDBACK_CATEGORIES = [
  { value: 'PRODUCT', label: 'Product' },
  { value: 'WEBSITE', label: 'Website' },
  { value: 'DELIVERY', label: 'Delivery' },
  { value: 'CUSTOMER_SERVICE', label: 'Customer Service' },
  { value: 'OTHER', label: 'Other' },
] as const

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Exceptional',
}

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] as const },
  }),
}

export function FeedbackPage() {
  usePageSEO(
    'Customer Feedback | Mrida Living India',
    'Share your experience with Mrida Living India gift hampers, delivery, website, or customer service. Your feedback helps us craft even more thoughtful gifting experiences.',
    {
      canonicalPath: '/feedback',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            name: 'Customer Feedback — Mrida Living India',
            url: `${SITE_URL}/feedback`,
          },
          buildBreadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Customer Feedback', path: '/feedback' },
          ]),
        ],
      },
    }
  )

  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [rating, setRating] = useState<number>(0)
  const [hoverRating, setHoverRating] = useState<number>(0)
  const [category, setCategory] = useState<string>('PRODUCT')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState<{ customer_name: string; rating: number; category_label: string } | null>(null)

  const { data: publicFeedback } = useQuery<PublicFeedbackResponse>({
    queryKey: ['public-approved-feedback'],
    queryFn: () => apiRequest('/feedback/public/'),
    retry: false,
    staleTime: 60_000,
  })
  const approvedReviews = publicFeedback?.results || []

  const activeRating = hoverRating || rating

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    const trimmedName = customerName.trim()
    const trimmedMessage = message.trim()
    const trimmedPhone = phone.trim()

    if (trimmedName.length < 2) {
      setError('Please enter your name (at least 2 characters).')
      return
    }
    if (rating < 1 || rating > 5) {
      setError('Please select an overall experience rating between 1 and 5 stars.')
      return
    }
    if (trimmedPhone) {
      const digits = trimmedPhone.replace(/\D/g, '')
      if (digits.length < 10 || digits.length > 15) {
        setError('Please enter a valid 10–15 digit phone number, or leave it blank.')
        return
      }
    }
    if (trimmedMessage.length < 10) {
      setError('Please share at least 10 characters of feedback or suggestions.')
      return
    }

    setSubmitting(true)
    try {
      const res = await apiRequest('/feedback/', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: trimmedName,
          phone: trimmedPhone,
          rating,
          category,
          message: trimmedMessage,
          website,
        }),
      })
      setSubmitted({
        customer_name: res.customer_name || trimmedName,
        rating: res.rating || rating,
        category_label: res.category_label || FEEDBACK_CATEGORIES.find((c) => c.value === category)?.label || category,
      })
    } catch (err: any) {
      setError(err?.message || 'Unable to submit your feedback right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setCustomerName('')
    setPhone('')
    setRating(0)
    setHoverRating(0)
    setCategory('PRODUCT')
    setMessage('')
    setWebsite('')
    setError('')
    setSubmitted(null)
  }

  return (
    <div className="min-h-[80vh] bg-[#FAF6ED]">
      {/* Hero Banner */}
      <section className="luxury-grain luxury-ambient-glow bg-gradient-to-b from-[#F5EFE2] via-[#FAF6ED] to-[#FAF6ED] border-b border-[#E8DFCE] py-10 sm:py-14">
        <div className="luxury-container relative z-10 max-w-2xl text-center">
          <motion.p
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.26em] text-[#C6A46B] font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" /> Your Voice Matters
          </motion.p>
          <motion.h1
            initial="hidden"
            animate="visible"
            custom={1}
            variants={fadeUp}
            className="font-serif-luxury text-3xl sm:text-5xl text-[#252E17] mt-2 leading-tight"
          >
            Share Your Experience
          </motion.h1>
          <motion.p
            initial="hidden"
            animate="visible"
            custom={2}
            variants={fadeUp}
            className="mt-3 text-sm text-[#6B645A] leading-relaxed"
          >
            Thank you for choosing Mrida Living India. Tell us what delighted you or how we can make your next gifting moment even more memorable.
          </motion.p>
          <div className="mt-4 flex justify-center">
            <NativeShareButton
              title="Share Feedback — Mrida Living India"
              text="Share your experience with Mrida Living India"
              label="Share Feedback Link"
              className="bg-white border-[#E8DFCE] text-[#252E17] hover:border-[#C6A46B]"
            />
          </div>
        </div>
      </section>

      {/* Main Card */}
      <div className="luxury-container max-w-2xl py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="bg-white border border-[#E8DFCE] rounded-3xl p-5 sm:p-9 shadow-[0_18px_48px_rgba(37,46,23,0.06)]"
        >
          {submitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-8 sm:py-10 space-y-4"
            >
              <div className="relative w-16 h-16 rounded-full bg-[#39451F]/10 text-[#39451F] flex items-center justify-center mx-auto">
                <GoldSparkleBurst />
                <CheckCircle2 className="w-8 h-8 relative z-10" />
              </div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C6A46B] font-semibold">Feedback Received</p>
              <h2 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17]">
                Thank You, {submitted.customer_name}
              </h2>
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FAF6ED] border border-[#E8DFCE]">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className={`w-4 h-4 ${idx < submitted.rating ? 'fill-[#C6A46B] text-[#C6A46B]' : 'text-[#D6CCBA]'}`}
                  />
                ))}
                <span className="text-xs text-[#6B645A] ml-1.5">· {submitted.category_label}</span>
              </div>
              <p className="text-sm text-[#6B645A] max-w-md mx-auto leading-relaxed">
                We truly appreciate you taking a moment to share your thoughts. Our team reads every note to keep improving our hampers and service.
              </p>
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/shop"
                  className="w-full sm:w-auto btn-olive rounded-full px-7 py-3 text-xs uppercase tracking-[0.2em] inline-flex items-center justify-center gap-2"
                >
                  Explore Collections <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={resetForm}
                  className="w-full sm:w-auto rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] px-6 py-3 text-xs uppercase tracking-[0.18em] transition"
                >
                  Submit Another Response
                </button>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {error && (
                <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm">
                  {error}
                </div>
              )}

              {/* Hidden honeypot input for anti-spam */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="fb-website">Website</label>
                <input
                  id="fb-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              {/* Rating Selector */}
              <div>
                <label className="block text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-medium mb-2.5">
                  Overall Experience Rating *
                </label>
                <div
                  role="radiogroup"
                  aria-label="Overall experience rating"
                  className="flex flex-wrap items-center gap-2 sm:gap-3"
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = star <= activeRating
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`${star} ${star === 1 ? 'Star' : 'Stars'} - ${RATING_LABELS[star]}`}
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        className={`w-12 h-12 sm:w-13 sm:h-13 rounded-2xl border flex items-center justify-center transition-all focus:outline-none focus:ring-2 focus:ring-[#39451F]/40 ${
                          filled
                            ? 'bg-[#FAF6ED] border-[#C6A46B] shadow-xs scale-[1.03]'
                            : 'bg-white border-[#E8DFCE] hover:border-[#C6A46B]/60'
                        }`}
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            filled ? 'fill-[#C6A46B] text-[#C6A46B]' : 'text-[#CFC5B4]'
                          }`}
                        />
                      </button>
                    )
                  })}
                  <span className="text-xs sm:text-sm font-medium text-[#252E17] ml-1">
                    {activeRating ? `${activeRating}/5 · ${RATING_LABELS[activeRating]}` : 'Tap a star to rate'}
                  </span>
                </div>
              </div>

              {/* Category Pills */}
              <div>
                <label className="block text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-medium mb-2.5">
                  Feedback Category *
                </label>
                <div className="flex flex-wrap gap-2">
                  {FEEDBACK_CATEGORIES.map((cat) => {
                    const selected = category === cat.value
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setCategory(cat.value)}
                        aria-pressed={selected}
                        className={`px-4 py-2.5 rounded-full text-xs font-medium border transition-all ${
                          selected
                            ? 'bg-[#252E17] text-[#FAF6ED] border-[#252E17] shadow-xs'
                            : 'bg-[#FAF6ED]/60 text-[#252E17] border-[#E8DFCE] hover:border-[#C6A46B]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Name & Optional Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fb-name" className="block text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-medium mb-1.5">
                    Your Name *
                  </label>
                  <input
                    id="fb-name"
                    type="text"
                    required
                    maxLength={120}
                    placeholder="e.g., Priya Sharma"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm text-[#252E17] focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                  />
                </div>
                <div>
                  <label htmlFor="fb-phone" className="block text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-medium mb-1.5">
                    Phone Number <span className="normal-case tracking-normal text-[#929D79]">(Optional)</span>
                  </label>
                  <input
                    id="fb-phone"
                    type="tel"
                    maxLength={25}
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm text-[#252E17] focus:bg-white focus:outline-none focus:border-[#39451F] transition"
                  />
                </div>
              </div>

              {/* Feedback Message */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="fb-message" className="block text-[11px] uppercase tracking-[0.2em] text-[#6B645A] font-medium">
                    Your Feedback or Suggestions *
                  </label>
                  <span className="text-[11px] text-[#929D79]">{message.length} / 2000</span>
                </div>
                <textarea
                  id="fb-message"
                  required
                  rows={5}
                  maxLength={2000}
                  placeholder="Tell us about the hamper quality, packaging, delivery experience, or anything we can improve..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/40 px-4 py-3 text-sm text-[#252E17] focus:bg-white focus:outline-none focus:border-[#39451F] transition leading-relaxed"
                />
              </div>

              {/* Submit */}
              <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <p className="text-[11px] text-[#6B645A] inline-flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[#C6A46B] shrink-0" />
                  No login required · Shared directly with the Mrida Living team
                </p>
                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto btn-olive rounded-full px-8 py-3.5 text-xs uppercase tracking-[0.2em] inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" /> Submit Feedback
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          )}
        </motion.div>

        {/* Published Customer Reviews (only shown when admin has published reviews) */}
        {approvedReviews.length > 0 && (
          <section aria-labelledby="customer-reviews-heading" className="mt-12 sm:mt-16 space-y-6">
            <div className="text-center space-y-2">
              <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A46B] font-semibold">
                Verified Customer Reviews
              </p>
              <h2 id="customer-reviews-heading" className="font-serif-luxury text-2xl sm:text-4xl text-[#252E17]">
                What Our Customers Say
              </h2>
              {publicFeedback?.summary && publicFeedback.summary.total_count > 0 && (
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#E8DFCE] text-xs text-[#252E17]">
                  <Star className="w-3.5 h-3.5 fill-[#C6A46B] text-[#C6A46B]" />
                  <span className="font-semibold">{publicFeedback.summary.average_rating.toFixed(1)} / 5.0</span>
                  <span className="text-[#6B645A]">
                    · {publicFeedback.summary.total_count}{' '}
                    {publicFeedback.summary.total_count === 1 ? 'review' : 'reviews'}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {approvedReviews.map((review) => (
                <article
                  key={review.id}
                  className="bg-white border border-[#E8DFCE] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_8px_24px_rgba(37,46,23,0.04)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= review.rating ? 'fill-[#C6A46B] text-[#C6A46B]' : 'text-[#DDD3C3]'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#FAF6ED] border border-[#E8DFCE] text-[#6B645A]">
                        {review.category_label}
                      </span>
                    </div>
                    <p className="text-sm text-[#252E17] leading-relaxed whitespace-pre-line">
                      <Quote className="w-3.5 h-3.5 text-[#C6A46B] inline-block mr-1.5 -mt-1" />
                      {review.message}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#F2EAE0] flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#252E17]">{review.customer_name}</span>
                    <span className="text-[11px] text-[#929D79]">
                      {new Date(review.created_at).toLocaleDateString('en-IN', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
