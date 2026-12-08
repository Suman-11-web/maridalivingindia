import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Download, ExternalLink, X } from 'lucide-react'
import { apiRequest, formatINR, getApiBase } from '../services/api'

export function AdminOrdersPage() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<any>(null)
  const [courier, setCourier] = useState('')
  const [trackingNo, setTrackingNo] = useState('')
  const [feedback, setFeedback] = useState('')

  const qs = new URLSearchParams()
  if (search) qs.set('search', search)
  if (statusFilter) qs.set('fulfilment_status', statusFilter)
  qs.set('page', String(page))

  const { data, refetch, isLoading, isError, error } = useQuery({
    queryKey: ['admin-orders', qs.toString()],
    queryFn: () => apiRequest(`/admin/orders/?${qs.toString()}`),
    retry: false,
  })

  const orders = data?.results || []

  const updateFulfilment = async (orderId: number, nextStatus: string) => {
    setFeedback('')
    try {
      const updated = await apiRequest(`/admin/orders/${orderId}/fulfilment/`, {
        method: 'POST',
        body: JSON.stringify({ fulfilment_status: nextStatus }),
      })
      setSelected(updated)
      refetch()
      setFeedback(`Order updated to ${nextStatus}`)
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  const saveTracking = async (orderId: number) => {
    try {
      const updated = await apiRequest(`/admin/orders/${orderId}/tracking/`, {
        method: 'POST',
        body: JSON.stringify({ courier_name: courier, tracking_number: trackingNo }),
      })
      setSelected(updated)
      refetch()
      setFeedback('Tracking saved.')
    } catch (err: any) {
      setFeedback(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif-luxury text-3xl text-[#252E17]">Order Management</h1>
        <a
          href={`${getApiBase()}/admin/orders/export-csv/`}
          target="_blank"
          rel="noreferrer"
          className="btn-olive px-4 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Export CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order #, name, email, phone..."
          className="bg-white border border-[#EDE2D2] px-3.5 py-2 text-xs w-64"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs"
        >
          <option value="">All Fulfilment Statuses</option>
          {['PENDING_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RETURNED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {feedback && <div className="p-3 bg-[#FAF6ED] border border-[#C6A46B] text-xs text-[#252E17]">{feedback}</div>}

      <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
            <tr>
              <th className="p-3">Order #</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Method</th>
              <th className="p-3">Payment</th>
              <th className="p-3">Fulfilment</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE2D2]">
            {orders.map((o: any) => (
              <tr key={o.id} className="hover:bg-[#FAF6ED]/60">
                <td className="p-3 font-mono font-medium">{o.order_number}</td>
                <td className="p-3">{o.customer_name}<br /><span className="text-[#929D79]">{o.customer_phone}</span></td>
                <td className="p-3">{o.payment_method}</td>
                <td className="p-3 font-medium">{o.payment_status}</td>
                <td className="p-3">{o.fulfilment_status}</td>
                <td className="p-3 text-right font-semibold">{formatINR(o.total_amount)}</td>
                <td className="p-3 text-right space-x-2">
                  <button
                    onClick={() => {
                      setSelected(o)
                      setCourier(o.shipment?.courier_name || '')
                      setTrackingNo(o.shipment?.tracking_number || '')
                    }}
                    className="text-[#39451F] underline"
                  >
                    Manage
                  </button>
                  <a href={`${getApiBase()}/admin/orders/${o.id}/invoice/`} target="_blank" rel="noreferrer" className="text-[#C6A46B] underline">
                    PDF
                  </a>
                </td>
              </tr>
            ))}
            {isLoading && <tr><td colSpan={7} className="p-8 text-center text-[#6B645A]">Loading orders...</td></tr>}
            {isError && <tr><td colSpan={7} className="p-8 text-center text-red-700">Could not load orders: {(error as any)?.message || 'Access denied or server error.'}</td></tr>}
            {!isLoading && !isError && !orders.length && <tr><td colSpan={7} className="p-8 text-center text-[#929D79]">No orders match your filter.</td></tr>}
          </tbody>
        </table>
      </div>

      {data && (data.next || data.previous) && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button disabled={!data.previous} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Previous</button>
          <span className="px-2 text-[#6B645A]">Page {page}</span>
          <button disabled={!data.next} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Next</button>
        </div>
      )}

      {selected && (
        <div className="bg-white border-2 border-[#39451F] p-6 space-y-4">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="font-serif-luxury text-2xl text-[#252E17]">Order {selected.order_number}</h2>
              <p className="text-xs text-[#6B645A]">{selected.customer_name} · {selected.customer_email} · {selected.customer_phone}</p>
              <p className="text-xs text-[#6B645A] mt-0.5">
                {selected.shipping_house_number}, {selected.shipping_street}, {selected.shipping_city}, {selected.shipping_state} - {selected.shipping_pincode}
              </p>
            </div>
            <button onClick={() => setSelected(null)}><X className="w-5 h-5" /></button>
          </div>

          <div className="flex flex-wrap gap-2">
            {['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                onClick={() => updateFulfilment(selected.id, st)}
                className="px-3 py-1.5 text-[11px] uppercase border border-[#EDE2D2] hover:bg-[#39451F] hover:text-white transition"
              >
                Mark {st.replace(/_/g, ' ')}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#EDE2D2]">
            <input value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="Manual Courier Name (Fallback)" className="border border-[#EDE2D2] px-3 py-2 text-xs" />
            <input value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} placeholder="Manual Tracking Number" className="border border-[#EDE2D2] px-3 py-2 text-xs" />
            <button onClick={() => saveTracking(selected.id)} className="btn-olive px-4 py-2 text-xs uppercase tracking-wider">Save Manual Tracking</button>
          </div>

          {/* Shiprocket Integration Controls */}
          <div className="p-4 bg-[#FAF6ED] border border-[#C6A46B]/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#252E17]">
                Shiprocket Logistics ({selected.shipment?.provider || 'MANUAL'})
              </p>
              {selected.shipment?.awb_code && (
                <span className="text-xs font-mono bg-white px-2.5 py-0.5 border border-[#EDE2D2]">
                  {selected.shipment?.is_mock && (
                    <strong className="text-amber-700 mr-1.5">[MOCK TEST DATA]</strong>
                  )}
                  AWB: {selected.shipment.awb_code} · {selected.shipment.shiprocket_status}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={async () => {
                  try {
                    const res = await apiRequest(`/admin/shipping/shiprocket/${selected.id}/create/`, { method: 'POST' })
                    setSelected({ ...selected, shipment: res })
                    setFeedback(`Shiprocket shipment created (AWB: ${res.awb_code})`)
                    refetch()
                  } catch (e: any) { setFeedback(e.message) }
                }}
                className="btn-olive px-3.5 py-1.5 text-[11px] uppercase tracking-wider"
              >
                Create Shiprocket Shipment
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await apiRequest(`/admin/shipping/shiprocket/${selected.id}/label/`, { method: 'POST' })
                    setSelected({ ...selected, shipment: res })
                    setFeedback('Shipping label generated.')
                  } catch (e: any) { setFeedback(e.message) }
                }}
                className="border border-[#39451F] text-[#39451F] px-3.5 py-1.5 text-[11px] uppercase tracking-wider"
              >
                Generate Label
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await apiRequest(`/admin/shipping/shiprocket/${selected.id}/pickup/`, { method: 'POST' })
                    setSelected({ ...selected, shipment: res })
                    setFeedback('Pickup scheduled with Shiprocket.')
                  } catch (e: any) { setFeedback(e.message) }
                }}
                className="border border-[#39451F] text-[#39451F] px-3.5 py-1.5 text-[11px] uppercase tracking-wider"
              >
                Schedule Pickup
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await apiRequest(`/admin/shipping/shiprocket/${selected.id}/track/`, { method: 'POST' })
                    setSelected({ ...selected, shipment: res })
                    setFeedback(`Tracking synced: ${res.shiprocket_status}`)
                  } catch (e: any) { setFeedback(e.message) }
                }}
                className="border border-[#39451F] text-[#39451F] px-3.5 py-1.5 text-[11px] uppercase tracking-wider"
              >
                Sync Tracking
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await apiRequest(`/admin/shipping/shiprocket/${selected.id}/cancel/`, { method: 'POST' })
                    setSelected({ ...selected, shipment: res })
                    setFeedback('Shiprocket shipment cancelled.')
                  } catch (e: any) { setFeedback(e.message) }
                }}
                className="border border-red-300 text-red-700 px-3.5 py-1.5 text-[11px] uppercase tracking-wider"
              >
                Cancel Shipment
              </button>
            </div>
          </div>

          <div className="border-t border-[#EDE2D2] pt-3">
            <p className="text-xs uppercase tracking-wider text-[#929D79] mb-2">Items & Custom Hamper Breakdown</p>
            {selected.items.map((it: any) => (
              <div key={it.id} className="text-xs py-1.5 border-b border-[#EDE2D2]/60">
                <span className="font-medium">{it.title_snapshot} × {it.quantity}</span> — {formatINR(it.line_total)}
                {it.hamper_details && (
                  <p className="text-[#6B645A] mt-0.5">
                    Hamper Contents: {it.hamper_details.components.map((c: any) => `${c.name} (×${c.quantity})`).join(', ')} · Ribbon: {it.hamper_details.ribbon_color}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function AdminPaymentsPage() {
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [msg, setMsg] = useState('')

  const pqs = new URLSearchParams()
  if (statusFilter) pqs.set('status', statusFilter)
  pqs.set('page', String(page))

  const { data, refetch, isLoading, isError, error } = useQuery({
    queryKey: ['admin-payments', pqs.toString()],
    queryFn: () => apiRequest(`/admin/payments/?${pqs.toString()}`),
    retry: false,
  })
  const payments = data?.results || []

  const approve = async (p: any) => {
    const utr = p.submissions?.[0]?.utr_number || window.prompt('Enter verified bank UTR:')
    if (!utr) return
    try {
      await apiRequest(`/admin/payments/${p.id}/approve/`, {
        method: 'POST',
        body: JSON.stringify({ received_amount: p.expected_amount, verified_utr: utr, notes: 'Verified in bank statement' }),
      })
      setMsg(`Approved UPI payment for ${p.order_number}`)
      refetch()
    } catch (err: any) {
      setMsg(err.message)
    }
  }

  const reject = async (p: any) => {
    const reason = window.prompt('Reason for rejecting payment:')
    if (!reason) return
    try {
      await apiRequest(`/admin/payments/${p.id}/reject/`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
      setMsg(`Rejected payment for ${p.order_number}`)
      refetch()
    } catch (err: any) {
      setMsg(err.message)
    }
  }

  const collectCod = async (p: any) => {
    try {
      await apiRequest(`/admin/payments/${p.id}/collect-cod/`, {
        method: 'POST',
        body: JSON.stringify({ collected_amount: p.expected_amount }),
      })
      setMsg(`COD collection confirmed for ${p.order_number}`)
      refetch()
    } catch (err: any) {
      setMsg(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-luxury text-3xl text-[#252E17]">Manual Payment Verification</h1>
          <p className="text-xs text-[#6B645A]">Verify actual bank credit & UTR before approving UPI orders. Screenshots are served privately to staff only.</p>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-white border border-[#EDE2D2] px-3 py-2 text-xs">
          <option value="">All Statuses</option>
          <option value="PAYMENT_UNDER_REVIEW">Under Review</option>
          <option value="PAYMENT_PENDING">Pending</option>
          <option value="PAID">Paid</option>
          <option value="COD_PENDING">COD Pending</option>
          <option value="COD_COLLECTED">COD Collected</option>
          <option value="PAYMENT_REJECTED">Rejected</option>
        </select>
      </div>

      {msg && <div className="p-3 bg-[#FAF6ED] border border-[#C6A46B] text-xs">{msg}</div>}

      <div className="space-y-4">
        {payments.map((p: any) => (
          <div key={p.id} className="bg-white border border-[#EDE2D2] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-mono text-sm font-semibold text-[#252E17]">{p.order_number} · {formatINR(p.expected_amount)}</p>
              <p className="text-[#6B645A]">{p.customer_name} ({p.customer_phone}) · Method: <strong>{p.method}</strong> · Status: <strong>{p.status}</strong></p>
              {p.submissions?.map((s: any) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="font-mono bg-[#FAF6ED] px-2 py-0.5 border border-[#EDE2D2]">UTR: {s.utr_number}</span>
                  {s.has_screenshot && (
                    <a
                      href={`${getApiBase().replace(/\/api\/v1$/, '')}${s.screenshot_endpoint}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#39451F] underline inline-flex items-center gap-1"
                    >
                      View Private Screenshot <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {p.method === 'UPI_QR' && ['PAYMENT_UNDER_REVIEW', 'PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(p.status) && (
                <>
                  <button onClick={() => approve(p)} className="btn-olive px-4 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Approve Paid
                  </button>
                  <button onClick={() => reject(p)} className="border border-red-300 text-red-700 px-4 py-2 text-xs uppercase tracking-wider">
                    Reject
                  </button>
                </>
              )}
              {p.method === 'COD' && p.status === 'COD_PENDING' && (
                <button onClick={() => collectCod(p)} className="btn-olive px-4 py-2 text-xs uppercase tracking-wider">
                  Confirm COD Collected
                </button>
              )}
            </div>
          </div>
        ))}
        {isLoading && <div className="bg-white border border-[#EDE2D2] p-10 text-center text-xs text-[#6B645A]">Loading payments...</div>}
        {isError && <div className="bg-white border border-red-200 p-10 text-center text-xs text-red-700">Could not load payments: {(error as any)?.message || 'Access denied or server error.'}</div>}
        {!isLoading && !isError && !payments.length && <div className="bg-white border border-[#EDE2D2] p-10 text-center text-xs text-[#929D79]">No payment records found.</div>}
      </div>
      {data && (data.next || data.previous) && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button disabled={!data.previous} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Previous</button>
          <span className="px-2 text-[#6B645A]">Page {page}</span>
          <button disabled={!data.next} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border border-[#EDE2D2] bg-white disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  )
}
