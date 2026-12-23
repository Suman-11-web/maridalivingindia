import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Lock,
  MessageCircle,
  MessageSquare,
  Phone,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { apiRequest } from '../services/api'
import { SITE_URL } from '../hooks/useSiteSettings'

interface FeedbackItem {
  id: number
  customer_name: string
  phone: string
  rating: number
  category: string
  category_label: string
  message: string
  is_public: boolean
  created_at: string
}

interface FeedbackResponse {
  summary: {
    total_count: number
    filtered_count: number
    public_count?: number
    average_rating: number
    rating_breakdown: Record<string, number>
  }
  results: FeedbackItem[]
}

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'PRODUCT', label: 'Product' },
  { value: 'WEBSITE', label: 'Website' },
  { value: 'DELIVERY', label: 'Delivery' },
  { value: 'CUSTOMER_SERVICE', label: 'Customer Service' },
  { value: 'OTHER', label: 'Other' },
]

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export function AdminFeedbackPage() {
  const [ratingFilter, setRatingFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<FeedbackItem | null>(null)
  const [copied, setCopied] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [notice, setNotice] = useState<{ text: string; type: 'ok' | 'err' } | null>(null)

  const feedbackPublicUrl = `${
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : SITE_URL
  }/feedback/`

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Thank you for choosing Mrida Living India! We would love to hear about your experience. Please share your feedback here: ${feedbackPublicUrl}`
  )}`

  const qs = new URLSearchParams()
  if (ratingFilter) qs.set('rating', ratingFilter)
  if (categoryFilter) qs.set('category', categoryFilter)
  if (search.trim()) qs.set('search', search.trim())

  const { data, isLoading, isError, error, refetch } = useQuery<FeedbackResponse>({
    queryKey: ['admin-customer-feedback', qs.toString()],
    queryFn: () => apiRequest(`/admin/feedback/${qs.toString() ? `?${qs.toString()}` : ''}`),
    retry: false,
  })

  const rows = data?.results || []
  const summary = data?.summary || {
    total_count: 0,
    filtered_count: 0,
    public_count: 0,
    average_rating: 0,
    rating_breakdown: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(feedbackPublicUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      const input = document.createElement('input')
      input.value = feedbackPublicUrl
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  const handleDelete = async (item: FeedbackItem) => {
    if (!window.confirm(`Delete feedback from "${item.customer_name}" (${item.rating}★)? This action cannot be undone.`)) {
      return
    }
    setDeletingId(item.id)
    setNotice(null)
    try {
      await apiRequest(`/admin/feedback/${item.id}/`, { method: 'DELETE' })
      if (selected?.id === item.id) setSelected(null)
      setNotice({ text: `Deleted feedback from ${item.customer_name}.`, type: 'ok' })
      refetch()
    } catch (err: any) {
      setNotice({ text: err?.message || 'Could not delete feedback entry.', type: 'err' })
    } finally {
      setDeletingId(null)
    }
  }

  const handleTogglePublic = async (item: FeedbackItem) => {
    setTogglingId(item.id)
    setNotice(null)
    const nextPublic = !item.is_public
    try {
      const updated: FeedbackItem = await apiRequest(`/admin/feedback/${item.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ is_public: nextPublic }),
      })
      if (selected?.id === item.id) setSelected(updated)
      setNotice({
        text: nextPublic
          ? `Published feedback from ${item.customer_name} to the website (phone number stays private).`
          : `Hid feedback from ${item.customer_name} (now private to Admin only).`,
        type: 'ok',
      })
      refetch()
    } catch (err: any) {
      setNotice({ text: err?.message || 'Could not update feedback visibility.', type: 'err' })
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif-luxury text-3xl text-[#252E17]">Customer Feedback</h1>
          <p className="text-xs text-[#6B645A] mt-0.5">
            All submitted feedback is private (Admin-only) by default. Publish selected reviews to show them on /feedback/ — customer phone numbers are never shown publicly.
          </p>
        </div>
      </div>

      {/* Shareable Feedback Link Card */}
      <div className="bg-[#252E17] text-[#FAF6ED] p-5 rounded-sm border border-[#39451F] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#C6A46B] font-semibold">
            Shareable Customer Feedback Link
          </p>
          <p className="text-sm font-mono break-all text-[#FAF6ED]">{feedbackPublicUrl}</p>
          <p className="text-[11px] text-[#EDE2D2]/80">
            Customers can open this link directly on mobile or desktop with no login required.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#C6A46B] text-[#252E17] hover:bg-[#D5B57E] inline-flex items-center gap-1.5 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied' : 'Copy Link'}
          </button>
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 text-xs uppercase tracking-wider border border-[#C6A46B]/60 text-[#FAF6ED] hover:bg-white/10 inline-flex items-center gap-1.5 transition"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#C6A46B]" /> Share via WhatsApp
          </a>
          <a
            href="/feedback/"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 text-xs border border-white/20 text-[#EDE2D2] hover:bg-white/10 inline-flex items-center gap-1 transition"
            title="Open public feedback page"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open
          </a>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#EDE2D2] p-5">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#6B645A]">Total Feedback</p>
          <p className="font-serif-luxury text-4xl text-[#252E17] mt-1">{summary.total_count}</p>
          <p className="text-[11px] text-[#929D79] mt-1">
            {summary.public_count ?? 0} published · {Math.max(0, summary.total_count - (summary.public_count ?? 0))} private
          </p>
        </div>
        <div className="bg-white border border-[#EDE2D2] p-5">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#6B645A]">Average Rating</p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="font-serif-luxury text-4xl text-[#252E17]">
              {summary.total_count > 0 ? summary.average_rating.toFixed(1) : '—'}
            </p>
            {summary.total_count > 0 && <span className="text-xs text-[#6B645A]">/ 5.0</span>}
          </div>
          <div className="flex items-center gap-1 mt-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-3.5 h-3.5 ${
                  star <= Math.round(summary.average_rating)
                    ? 'fill-[#C6A46B] text-[#C6A46B]'
                    : 'text-[#DDD3C3]'
                }`}
              />
            ))}
          </div>
        </div>
        <div className="bg-white border border-[#EDE2D2] p-5">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#6B645A] mb-2">Rating Breakdown</p>
          <div className="space-y-1 text-[11px]">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = summary.rating_breakdown?.[String(star)] || 0
              const pct = summary.total_count > 0 ? Math.round((count / summary.total_count) * 100) : 0
              return (
                <div key={star} className="flex items-center gap-2">
                  <span className="w-7 text-[#252E17] font-medium">{star}★</span>
                  <div className="flex-1 h-1.5 bg-[#FAF6ED] overflow-hidden">
                    <div className="h-full bg-[#C6A46B]" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-6 text-right text-[#6B645A]">{count}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#929D79] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            aria-label="Search feedback"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, or feedback..."
            className="bg-white border border-[#EDE2D2] pl-8 pr-3.5 py-2 text-xs w-64"
          />
        </div>
        <select
          aria-label="Filter by rating"
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs"
        >
          <option value="">All Ratings</option>
          {[5, 4, 3, 2, 1].map((star) => (
            <option key={star} value={String(star)}>
              {star} {star === 1 ? 'Star' : 'Stars'}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        {(ratingFilter || categoryFilter || search) && (
          <button
            type="button"
            onClick={() => {
              setRatingFilter('')
              setCategoryFilter('')
              setSearch('')
            }}
            className="text-xs text-[#39451F] underline px-2 py-1"
          >
            Clear filters
          </button>
        )}
      </div>

      {notice && (
        <div
          className={`p-3 text-xs border flex items-center justify-between ${
            notice.type === 'err'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-[#FAF6ED] border-[#C6A46B] text-[#252E17]'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Feedback Table */}
      <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
            <tr>
              <th className="p-3">Customer</th>
              <th className="p-3">Rating</th>
              <th className="p-3">Category</th>
              <th className="p-3">Visibility</th>
              <th className="p-3">Feedback</th>
              <th className="p-3">Submitted</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE2D2]">
            {rows.map((item) => (
              <tr key={item.id} className="hover:bg-[#FAF6ED]/60">
                <td className="p-3 whitespace-nowrap">
                  <p className="font-medium text-[#252E17]">{item.customer_name}</p>
                  {item.phone && (
                    <a
                      href={`tel:${item.phone}`}
                      className="text-[11px] text-[#6B645A] hover:text-[#39451F] inline-flex items-center gap-1 mt-0.5"
                    >
                      <Phone className="w-3 h-3" /> {item.phone}
                    </a>
                  )}
                </td>
                <td className="p-3 whitespace-nowrap">
                  <div className="inline-flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= item.rating ? 'fill-[#C6A46B] text-[#C6A46B]' : 'text-[#DDD3C3]'
                        }`}
                      />
                    ))}
                    <span className="ml-1.5 font-semibold text-[#252E17]">{item.rating}/5</span>
                  </div>
                </td>
                <td className="p-3 whitespace-nowrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF6ED] border border-[#C6A46B]/50 text-[#252E17]">
                    {item.category_label}
                  </span>
                </td>
                <td className="p-3 whitespace-nowrap">
                  {item.is_public ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800">
                      <Globe className="w-3 h-3" /> Public
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F5F2EB] border border-[#DDD3C3] text-[#6B645A]">
                      <Lock className="w-3 h-3" /> Private
                    </span>
                  )}
                </td>
                <td className="p-3 max-w-md">
                  <p className="text-[#252E17] line-clamp-2">{item.message}</p>
                </td>
                <td className="p-3 whitespace-nowrap text-[#6B645A]">{formatDate(item.created_at)}</td>
                <td className="p-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={togglingId === item.id}
                      onClick={() => handleTogglePublic(item)}
                      className={`px-2.5 py-1.5 text-[11px] uppercase tracking-wider border inline-flex items-center gap-1 disabled:opacity-50 transition ${
                        item.is_public
                          ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                          : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                      }`}
                    >
                      {item.is_public ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {item.is_public ? 'Hide' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected(item)}
                      className="px-3 py-1.5 bg-[#39451F] text-[#FAF6ED] text-[11px] uppercase tracking-wider hover:bg-[#252E17] inline-flex items-center gap-1"
                    >
                      <MessageSquare className="w-3 h-3" /> Read
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item)}
                      title="Delete feedback"
                      aria-label={`Delete feedback from ${item.customer_name}`}
                      className="p-1.5 border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {isLoading && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-[#6B645A]">
                  Loading customer feedback...
                </td>
              </tr>
            )}
            {isError && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-red-700">
                  Could not load customer feedback: {(error as any)?.message || 'Server error.'}
                </td>
              </tr>
            )}
            {!isLoading && !isError && !rows.length && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-[#929D79]">
                  {summary.total_count === 0
                    ? 'No customer feedback submitted yet. Share the link above via WhatsApp to start collecting responses.'
                    : 'No feedback entries match your current filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Full Feedback Detail Panel */}
      {selected && (
        <div className="bg-white border-2 border-[#39451F] p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE2D2] pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C6A46B] font-semibold">
                {selected.category_label} Feedback · #{selected.id}
              </p>
              <h2 className="font-serif-luxury text-2xl text-[#252E17] mt-0.5">{selected.customer_name}</h2>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[#6B645A]">
                <span className="inline-flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= selected.rating ? 'fill-[#C6A46B] text-[#C6A46B]' : 'text-[#DDD3C3]'
                      }`}
                    />
                  ))}
                  <span className="ml-1 font-semibold text-[#252E17]">{selected.rating}/5</span>
                </span>
                <span>· {formatDate(selected.created_at)}</span>
                {selected.phone && (
                  <a href={`tel:${selected.phone}`} className="text-[#39451F] underline inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {selected.phone}
                  </a>
                )}
              </div>
            </div>
            <button type="button" onClick={() => setSelected(null)} aria-label="Close feedback details">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="bg-[#FAF6ED] border border-[#EDE2D2] p-4 text-sm text-[#252E17] leading-relaxed whitespace-pre-wrap">
            {selected.message}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={togglingId === selected.id}
              onClick={() => handleTogglePublic(selected)}
              className={`px-4 py-2 border text-xs uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-50 ${
                selected.is_public
                  ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                  : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              {selected.is_public ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {selected.is_public ? 'Hide from Website' : 'Publish to Website'}
            </button>
            <button
              type="button"
              disabled={deletingId === selected.id}
              onClick={() => handleDelete(selected)}
              className="px-4 py-2 border border-red-300 text-red-700 hover:bg-red-50 text-xs uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Feedback
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
