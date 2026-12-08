import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Package, Search, Truck } from 'lucide-react'
import { apiRequest, formatINR, getApiBase } from '../services/api'
import type { OrderResponse } from '../types'
import { usePageSEO } from '../hooks/useSiteSettings'

export function TrackOrderPage() {
  usePageSEO('Track Your Order')
  const [params] = useSearchParams()
  const [orderNumber, setOrderNumber] = useState(params.get('order') || '')
  const [token, setToken] = useState(params.get('token') || '')
  const [order, setOrder] = useState<OrderResponse | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const lookup = async (num: string, tok: string) => {
    if (!num.trim() || !tok.trim()) return
    setLoading(true)
    setError('')
    try {
      const data = await apiRequest<OrderResponse>(`/orders/${encodeURIComponent(num.trim())}/?token=${encodeURIComponent(tok.trim())}`)
      setOrder(data)
    } catch (err: any) {
      setOrder(null)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (params.get('order') && params.get('token')) {
      lookup(params.get('order')!, params.get('token')!)
    }
  }, [])

  return (
    <div className="luxury-container py-12 max-w-4xl">
      <div className="text-center mb-10">
        <p className="text-[11px] tracking-[0.25em] uppercase text-[#C6A46B]">Secure Guest Tracking</p>
        <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1">Track Your Order</h1>
        <p className="text-sm text-[#6B645A] mt-2">
          Enter your order number and private access token from your order confirmation.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          lookup(orderNumber, token)
        }}
        className="bg-white border border-[#EDE2D2] p-6 grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8"
      >
        <input
          type="text"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order Number (MLI-...)"
          className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm"
          required
        />
        <input
          type="text"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Secure Access Token"
          className="border border-[#EDE2D2] px-3.5 py-2.5 text-sm"
          required
        />
        <button type="submit" disabled={loading} className="btn-olive py-2.5 px-5 text-xs uppercase tracking-widest inline-flex items-center justify-center gap-2">
          <Search className="w-4 h-4" /> {loading ? 'Searching...' : 'Track Order'}
        </button>
      </form>

      {error && <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-sm mb-6">{error}</div>}

      {order && (
        <div className="bg-white border border-[#C6A46B]/30 p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDE2D2] pb-5">
            <div>
              <p data-testid="track-order-number" className="text-xs uppercase tracking-widest text-[#929D79]">Order {order.order_number}</p>
              <h2 className="font-serif-luxury text-3xl text-[#252E17] mt-0.5">{order.fulfilment_status.replace(/_/g, ' ')}</h2>
              <p className="text-xs text-[#6B645A] mt-1">
                Payment Status: <strong data-testid="order-payment-status">{order.payment_status.replace(/_/g, ' ')}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {order.payment_method === 'UPI_QR' && ['PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(order.payment_status) && (
                <Link
                  to={`/order/${order.order_number}/payment?token=${encodeURIComponent(order.access_token)}`}
                  className="btn-olive px-4 py-2 text-xs uppercase tracking-widest"
                >
                  Complete UPI Payment
                </Link>
              )}
              <a
                href={`${getApiBase()}/orders/${order.order_number}/invoice/?token=${encodeURIComponent(order.access_token)}`}
                target="_blank"
                rel="noreferrer"
                className="border border-[#39451F] text-[#39451F] px-4 py-2 text-xs uppercase tracking-widest inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Invoice PDF
              </a>
            </div>
          </div>

          {order.shipment && (order.shipment.tracking_number || order.shipment.courier_name) && (
            <div className="p-5 bg-[#FAF6ED] border border-[#C6A46B]/40 rounded-sm space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Truck className="w-5 h-5 text-[#39451F] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#252E17]">
                      Courier: {order.shipment.courier_name || 'Assigned Courier'}
                    </p>
                    {order.shipment.tracking_number && (
                      <p className="text-xs text-[#6B645A] font-mono mt-0.5">
                        AWB / Tracking #: {order.shipment.tracking_number}
                      </p>
                    )}
                    {order.shipment.shipment_status && (
                      <p className="text-xs text-[#39451F] font-medium mt-1">
                        Shipment Status: {String(order.shipment.shipment_status).replace(/_/g, ' ')}
                      </p>
                    )}
                  </div>
                </div>
                {order.shipment.tracking_url && /^https?:\/\//i.test(order.shipment.tracking_url) && (
                  <a
                    href={order.shipment.tracking_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-olive px-4 py-2 text-xs uppercase tracking-widest"
                  >
                    Track Shipment
                  </a>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#EDE2D2] text-xs text-[#6B645A]">
                {order.shipment.shipment_date && (
                  <p>
                    Dispatched On: <strong className="text-[#252E17]">{order.shipment.shipment_date}</strong>
                  </p>
                )}
                {order.shipment.estimated_delivery_date && (
                  <p>
                    Estimated Delivery: <strong className="text-[#252E17]">{order.shipment.estimated_delivery_date}</strong>
                  </p>
                )}
              </div>
            </div>
          )}

          <div>
            <h3 className="font-serif-luxury text-2xl text-[#252E17] mb-3 flex items-center gap-2">
              <Package className="w-5 h-5 text-[#C6A46B]" /> Order Items
            </h3>
            <div className="divide-y divide-[#EDE2D2] border border-[#EDE2D2]">
              {order.items.map((item: any) => (
                <div key={item.id} className="p-4 flex justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-[#252E17]">{item.title_snapshot} × {item.quantity}</p>
                    {item.variant_snapshot && <p className="text-xs text-[#6B645A]">{item.variant_snapshot}</p>}
                    {item.packaging_snapshot && <p className="text-xs text-[#929D79]">Packaging: {item.packaging_snapshot}</p>}
                  </div>
                  <span className="font-semibold">{formatINR(item.line_total)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 text-right text-lg font-semibold text-[#252E17]">
              Grand Total: {formatINR(order.total_amount)}
            </div>
          </div>

          {order.status_history && order.status_history.length > 0 && (
            <div>
              <h3 className="font-serif-luxury text-2xl text-[#252E17] mb-3">Timeline</h3>
              <ul className="space-y-2.5 border-l-2 border-[#C6A46B] pl-4">
                {order.status_history.map((h: any) => (
                  <li key={h.id} className="text-xs">
                    <p className="font-semibold text-[#252E17]">{h.new_status.replace(/_/g, ' ')}</p>
                    <p className="text-[#6B645A]">{h.note}</p>
                    <p className="text-[11px] text-[#929D79]">{new Date(h.created_at).toLocaleString('en-IN')}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
