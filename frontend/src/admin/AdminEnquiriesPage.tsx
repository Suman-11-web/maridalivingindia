import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Calendar, Download, Mail, Phone, Save, Search, X } from 'lucide-react'
import { apiRequest, formatINR, getApiBase } from '../services/api'

const ENQUIRY_STATUSES = [
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'QUOTATION_SENT', label: 'Quotation Sent' },
  { value: 'NEGOTIATION', label: 'Negotiation' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'CLOSED', label: 'Closed' },
]

const STATUS_BADGE: Record<string, string> = {
  NEW: 'bg-amber-100 text-amber-900',
  CONTACTED: 'bg-blue-100 text-blue-900',
  QUOTATION_SENT: 'bg-purple-100 text-purple-900',
  NEGOTIATION: 'bg-orange-100 text-orange-900',
  CONFIRMED: 'bg-[#39451F]/15 text-[#39451F]',
  COMPLETED: 'bg-emerald-100 text-emerald-900',
  CANCELLED: 'bg-red-100 text-red-800',
  CLOSED: 'bg-gray-200 text-gray-700',
}

export function AdminEnquiriesPage({
  initialSegment = 'ALL',
}: {
  initialSegment?: 'ALL' | 'WEDDING' | 'CORPORATE' | 'EVENT_HOSPITALITY'
}) {
  const [segment, setSegment] = useState<'ALL' | 'WEDDING' | 'CORPORATE' | 'EVENT_HOSPITALITY'>(initialSegment)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<any>(null)
  const [editStatus, setEditStatus] = useState('NEW')
  const [editNotes, setEditNotes] = useState('')
  const [editQuotationAmount, setEditQuotationAmount] = useState('')
  const [editQuotationRef, setEditQuotationRef] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'ok' | 'err' } | null>(null)

  useEffect(() => {
    setSegment(initialSegment)
    setSelected(null)
  }, [initialSegment])

  const qs = new URLSearchParams()
  qs.set('segment', segment)
  if (statusFilter) qs.set('status', statusFilter)
  if (search.trim()) qs.set('search', search.trim())

  const { data, refetch, isLoading, isError, error } = useQuery({
    queryKey: ['admin-bulk-enquiries', qs.toString()],
    queryFn: () => apiRequest(`/admin/enquiries/bulk/?${qs.toString()}`),
    retry: false,
  })

  const rows = data?.results || []
  const counts = data?.counts || { total: 0, wedding: 0, corporate: 0, event_hospitality: 0, new: 0 }

  const openManage = (row: any) => {
    setSelected(row)
    setEditStatus(row.status || 'NEW')
    setEditNotes(row.admin_notes || '')
    setEditQuotationAmount(row.quotation_amount || '')
    setEditQuotationRef(row.quotation_reference || '')
    setFeedback(null)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selected) return
    setSaving(true)
    setFeedback(null)
    try {
      const endpoint = `/admin/enquiries/${selected.resource}/${selected.id}/`
      await apiRequest(endpoint, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          admin_notes: editNotes,
          quotation_amount: editQuotationAmount ? editQuotationAmount : null,
          quotation_reference: editQuotationRef,
        }),
      })
      setFeedback({ text: `Updated enquiry #${selected.id} (${selected.customer_name}) to ${editStatus.replace(/_/g, ' ')}.`, type: 'ok' })
      setSelected((prev: any) => prev ? {
        ...prev,
        status: editStatus,
        admin_notes: editNotes,
        quotation_amount: editQuotationAmount || null,
        quotation_reference: editQuotationRef,
      } : null)
      refetch()
    } catch (err: any) {
      setFeedback({ text: err.message || 'Could not update enquiry.', type: 'err' })
    } finally {
      setSaving(false)
    }
  }

  const exportUrl = `${getApiBase()}/admin/enquiries/bulk/export-csv/?${qs.toString()}`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-luxury text-3xl text-[#252E17]">Bulk Gifting Enquiries</h1>
          <p className="text-xs text-[#6B645A]">
            Manage Wedding, Corporate, and upcoming Event &amp; Hospitality bulk enquiries. Enquiries are never automatically converted into paid orders.
          </p>
        </div>
        <a
          href={exportUrl}
          target="_blank"
          rel="noreferrer"
          className="btn-olive px-4 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Export CSV
        </a>
      </div>

      {/* Segment Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'ALL', label: `All Bulk (${counts.total})` },
          { key: 'WEDDING', label: `Wedding (${counts.wedding})` },
          { key: 'CORPORATE', label: `Corporate (${counts.corporate})` },
          { key: 'EVENT_HOSPITALITY', label: `Event & Hospitality (${counts.event_hospitality})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSegment(tab.key as any)}
            className={`px-4 py-2 text-xs font-medium rounded-xs border transition ${
              segment === tab.key
                ? 'bg-[#252E17] text-[#FAF6ED] border-[#252E17]'
                : 'bg-white text-[#252E17] border-[#EDE2D2] hover:border-[#C6A46B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#929D79] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            aria-label="Search bulk enquiries"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, company, collection..."
            className="bg-white border border-[#EDE2D2] pl-8 pr-3.5 py-2 text-xs w-72"
          />
        </div>
        <select
          aria-label="Filter by enquiry status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs"
        >
          <option value="">All Statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      {feedback && (
        <div className={`p-3 text-xs border flex items-center justify-between ${
          feedback.type === 'err' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-[#FAF6ED] border-[#C6A46B] text-[#252E17]'
        }`}>
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Enquiries Table */}
      <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
            <tr>
              <th className="p-3">Segment</th>
              <th className="p-3">Customer / Company</th>
              <th className="p-3">Collection</th>
              <th className="p-3 text-right">Qty</th>
              <th className="p-3">Budget &amp; Est. Total</th>
              <th className="p-3">Delivery Date</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Contact &amp; Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE2D2]">
            {rows.map((r: any) => (
              <tr key={r.uid} className="hover:bg-[#FAF6ED]/60">
                <td className="p-3">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF6ED] border border-[#C6A46B]/50 text-[#252E17]">
                    {r.gifting_segment === 'WEDDING'
                      ? 'Wedding'
                      : r.gifting_segment === 'CORPORATE'
                      ? 'Corporate'
                      : 'Event & Hospitality'}
                  </span>
                </td>
                <td className="p-3">
                  <p className="font-medium text-[#252E17]">{r.customer_name}</p>
                  {r.company_or_family && <p className="text-[11px] text-[#6B645A]">{r.company_or_family}</p>}
                  <p className="text-[11px] text-[#929D79]">{r.email}</p>
                </td>
                <td className="p-3 max-w-[180px]">
                  <p className="truncate font-medium text-[#252E17]">{r.selected_collection || 'Bespoke / Open'}</p>
                  {r.occasion_or_event && <p className="text-[11px] text-[#6B645A] truncate">{r.occasion_or_event}</p>}
                </td>
                <td className="p-3 text-right font-semibold">{r.required_quantity}</td>
                <td className="p-3">
                  {r.budget_per_hamper ? (
                    <>
                      <p className="font-medium text-[#252E17]">{formatINR(r.budget_per_hamper)} / hamper</p>
                      {r.estimated_total_budget && (
                        <p className="text-[11px] text-[#39451F]">Est. {formatINR(r.estimated_total_budget)}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-[#6B645A]">{r.estimated_budget || '—'}</p>
                  )}
                </td>
                <td className="p-3 whitespace-nowrap">
                  {r.preferred_delivery_date ? (
                    <span className="inline-flex items-center gap-1 text-[#252E17]">
                      <Calendar className="w-3.5 h-3.5 text-[#C6A46B]" /> {r.preferred_delivery_date}
                    </span>
                  ) : (
                    <span className="text-[#929D79]">Flexible</span>
                  )}
                </td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_BADGE[r.status] || 'bg-gray-100 text-gray-700'}`}>
                    {String(r.status || 'NEW').replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="p-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <a
                      href={`mailto:${r.email}?subject=${encodeURIComponent(`Mrida Living India — Bulk Gifting Quotation (${r.selected_collection || r.gifting_segment})`)}`}
                      title={`Email ${r.email}`}
                      className="p-1.5 border border-[#EDE2D2] hover:border-[#39451F] text-[#39451F]"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={`tel:${r.phone}`}
                      title={`Call ${r.phone}`}
                      className="p-1.5 border border-[#EDE2D2] hover:border-[#39451F] text-[#39451F]"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openManage(r)}
                      className="px-3 py-1.5 bg-[#39451F] text-[#FAF6ED] text-[11px] uppercase tracking-wider hover:bg-[#252E17]"
                    >
                      Manage
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {isLoading && (
              <tr><td colSpan={8} className="p-8 text-center text-[#6B645A]">Loading bulk enquiries...</td></tr>
            )}
            {isError && (
              <tr><td colSpan={8} className="p-8 text-center text-red-700">Could not load enquiries: {(error as any)?.message || 'Server error.'}</td></tr>
            )}
            {!isLoading && !isError && !rows.length && (
              <tr>
                <td colSpan={8} className="p-10 text-center text-[#929D79]">
                  {segment === 'EVENT_HOSPITALITY'
                    ? 'Event & Hospitality gifting enquiries will appear here once the third segment is published.'
                    : 'No bulk enquiries match your current filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Selected Enquiry Detail & Management Panel */}
      {selected && (
        <div className="bg-white border-2 border-[#39451F] p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE2D2] pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C6A46B] font-semibold">
                {selected.gifting_segment} Bulk Enquiry #{selected.id}
              </p>
              <h2 className="font-serif-luxury text-2xl text-[#252E17] mt-0.5">
                {selected.customer_name} {selected.company_or_family ? `· ${selected.company_or_family}` : ''}
              </h2>
              <div className="flex flex-wrap items-center gap-4 mt-2">
                <a href={`mailto:${selected.email}`} className="inline-flex items-center gap-1 text-[#39451F] underline">
                  <Mail className="w-3.5 h-3.5" /> {selected.email}
                </a>
                <a href={`tel:${selected.phone}`} className="inline-flex items-center gap-1 text-[#39451F] underline">
                  <Phone className="w-3.5 h-3.5" /> {selected.phone}
                </a>
              </div>
            </div>
            <button type="button" onClick={() => setSelected(null)} aria-label="Close details">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#FAF6ED] p-4 border border-[#EDE2D2]">
            <div>
              <p className="uppercase text-[10px] text-[#6B645A]">Quantity &amp; Budget</p>
              <p className="font-semibold text-[#252E17] mt-0.5">{selected.required_quantity} hampers</p>
              <p className="text-[#6B645A]">
                {selected.budget_per_hamper ? `${formatINR(selected.budget_per_hamper)} / hamper` : selected.estimated_budget || '—'}
              </p>
              {selected.estimated_total_budget && (
                <p className="text-[#39451F] font-medium mt-0.5">
                  Est. Total: {formatINR(selected.estimated_total_budget)} (indicative)
                </p>
              )}
            </div>
            <div>
              <p className="uppercase text-[10px] text-[#6B645A]">Collection &amp; Schedule</p>
              <p className="font-semibold text-[#252E17] mt-0.5">{selected.selected_collection || 'Custom Curated'}</p>
              <p className="text-[#6B645A]">Delivery: {selected.preferred_delivery_date || 'Flexible'}</p>
              <p className="text-[#6B645A]">
                Occasion: {selected.occasion_or_event || '—'}{selected.event_city ? ` · ${selected.event_city}` : ''}
              </p>
            </div>
            <div>
              <p className="uppercase text-[10px] text-[#6B645A]">Design &amp; Packaging</p>
              <p className="text-[#252E17] mt-0.5">Theme: {selected.preferred_color_theme || '—'}</p>
              <p className="text-[#6B645A]">Packaging: {selected.packaging_preferences || '—'}</p>
              {selected.greeting_card_requirements && (
                <p className="text-[#6B645A]">Cards: {selected.greeting_card_requirements}</p>
              )}
              {selected.logo_customization_requirements && (
                <p className="text-[#6B645A]">Logo: {selected.logo_customization_requirements}</p>
              )}
            </div>
          </div>

          {(selected.custom_branding_requirements || selected.customisation_preferences || selected.additional_message) && (
            <div className="space-y-2 border-b border-[#EDE2D2] pb-4">
              {selected.custom_branding_requirements && (
                <p><strong>Corporate Branding Requirements:</strong> {selected.custom_branding_requirements}</p>
              )}
              {selected.customisation_preferences && (
                <p><strong>Personalisation &amp; Customisation:</strong> {selected.customisation_preferences}</p>
              )}
              {selected.additional_message && (
                <p><strong>Additional Instructions:</strong> {selected.additional_message}</p>
              )}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="admin-enq-status" className="block uppercase text-[#6B645A] mb-1">Enquiry Status</label>
                <select
                  id="admin-enq-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full border border-[#EDE2D2] px-3 py-2 bg-white"
                >
                  {ENQUIRY_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="admin-enq-quote" className="block uppercase text-[#6B645A] mb-1">Quoted Amount (₹)</label>
                <input
                  id="admin-enq-quote"
                  type="number"
                  step="0.01"
                  value={editQuotationAmount}
                  onChange={(e) => setEditQuotationAmount(e.target.value)}
                  placeholder="Optional formal quote"
                  className="w-full border border-[#EDE2D2] px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="admin-enq-ref" className="block uppercase text-[#6B645A] mb-1">Quotation Reference</label>
                <input
                  id="admin-enq-ref"
                  value={editQuotationRef}
                  onChange={(e) => setEditQuotationRef(e.target.value)}
                  placeholder="e.g., QT-2026-014"
                  className="w-full border border-[#EDE2D2] px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label htmlFor="admin-enq-notes" className="block uppercase text-[#6B645A] mb-1">Internal Notes &amp; Follow-up Log</label>
              <textarea
                id="admin-enq-notes"
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Log customer calls, sample box dispatches, or quotation revisions..."
                className="w-full border border-[#EDE2D2] px-3 py-2"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#6B645A]">
                Updating status to Confirmed or Completed records the quote outcome without creating an unpaid/paid storefront order.
              </p>
              <button
                type="submit"
                disabled={saving}
                className="btn-olive px-6 py-2.5 uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Enquiry Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
