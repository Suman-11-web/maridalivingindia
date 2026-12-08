import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Clock, Copy, Download, ExternalLink, ShieldCheck, Upload } from 'lucide-react'
import { apiRequest, formatINR, getApiBase } from '../services/api'
import { usePageSEO } from '../hooks/useSiteSettings'

export function OrderPaymentPage() {
  usePageSEO('Order Payment & Verification')
  const { orderNumber = '' } = useParams()
  const [params] = useSearchParams()
  const token = params.get('token') || ''

  const [utr, setUtr] = useState('')
  const [payerVpa, setPayerVpa] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const { data: payData, refetch, isLoading } = useQuery({
    queryKey: ['order-payment', orderNumber, token],
    queryFn: () => apiRequest(`/orders/${orderNumber}/payment/?token=${encodeURIComponent(token)}`),
    enabled: Boolean(orderNumber && token),
  })

  const handleCopyUpi = () => {
    if (!payData?.merchant_upi_id) return
    navigator.clipboard.writeText(payData.merchant_upi_id)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!utr.trim()) {
      setError('Please enter your 12-digit UTR / transaction reference number.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('order_number', orderNumber)
      fd.append('access_token', token)
      fd.append('utr_number', utr.trim())
      if (payerVpa.trim()) fd.append('payer_vpa', payerVpa.trim())
      if (note.trim()) fd.append('customer_note', note.trim())
      if (file) fd.append('screenshot', file)
      await apiRequest('/payments/submit/', { method: 'POST', body: fd, isFormData: true })
      await refetch()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (!token) {
    return (
      <div className="luxury-container py-20 text-center">
        <h1 className="font-serif-luxury text-4xl text-[#252E17]">Secure Access Token Required</h1>
        <p className="text-sm text-[#6B645A] mt-2">Use the secure link provided after checkout or visit Track Order.</p>
        <Link to="/track-order" className="mt-5 inline-block btn-olive px-7 py-3 text-xs uppercase tracking-widest">Track Order</Link>
      </div>
    )
  }

  if (isLoading || !payData) {
    return <div className="luxury-container py-20 text-center text-sm text-[#6B645A]">Loading order payment details...</div>
  }

  const invoiceUrl = `${getApiBase()}/orders/${orderNumber}/invoice/?token=${encodeURIComponent(token)}`
  const trackUrl = `/track-order?order=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(token)}`

  return (
    <div className="luxury-container py-12 max-w-4xl">
      {/* Status Banner */}
      <div className="bg-white border border-[#C6A46B]/40 p-7 mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#C6A46B]">Order Reference</p>
            <h1 className="font-serif-luxury text-3xl sm:text-4xl text-[#252E17]">{payData.order_number}</h1>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#6B645A]">Payable Amount</p>
            <p className="font-serif-luxury text-3xl font-semibold text-[#39451F]">{formatINR(payData.payable_amount)}</p>
          </div>
        </div>

        {/* Status-specific messages */}
        <div className="mt-5 pt-5 border-t border-[#EDE2D2]">
          {payData.payment_status === 'PAID' && (
            <div className="flex items-start gap-3 text-[#39451F]">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-semibold">Payment Approved & Verified</p>
                <p className="text-xs text-[#6B645A] mt-0.5">Your bank transfer has been confirmed by our team. Your hamper is now entering curation.</p>
              </div>
            </div>
          )}
          {payData.payment_status === 'PAYMENT_UNDER_REVIEW' && (
            <div className="flex items-start gap-3 text-amber-800">
              <Clock className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-semibold">Payment Under Manual Bank Verification</p>
                <p className="text-xs mt-0.5">
                  We received your UTR reference (<strong>{payData.latest_utr}</strong>). Our team verifies every UPI transfer directly against our bank statement before confirming your order.
                </p>
              </div>
            </div>
          )}
          {payData.payment_status === 'PAYMENT_REJECTED' && (
            <div className="flex items-start gap-3 text-red-700">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-semibold">Payment Verification Issue — Action Needed</p>
                <p className="text-xs mt-0.5">Reason: {payData.rejection_reason || 'Submitted reference could not be matched.'} Please re-verify and submit the correct UTR below.</p>
              </div>
            </div>
          )}
          {payData.payment_status === 'COD_PENDING' && (
            <div className="flex items-start gap-3 text-[#39451F]">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-semibold">Cash on Delivery Order Placed</p>
                <p className="text-xs text-[#6B645A] mt-0.5">Our Bengaluru team will review and confirm your COD order shortly. Payment will be collected upon delivery.</p>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={trackUrl} className="btn-olive px-5 py-2.5 text-xs uppercase tracking-widest">
            Track Order Status
          </Link>
          <a href={invoiceUrl} target="_blank" rel="noreferrer" className="border border-[#39451F] text-[#39451F] px-5 py-2.5 text-xs uppercase tracking-widest inline-flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Download Invoice PDF
          </a>
        </div>
      </div>

      {/* UPI Payment Section (shown for UPI orders awaiting verification or needing resubmission) */}
      {payData.payment_method === 'UPI_QR' && ['PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(payData.payment_status) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white border border-[#EDE2D2] p-6 text-center space-y-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C6A46B]">Scan & Pay via Any UPI App</p>
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">{payData.merchant_display_name}</h2>
            <img
              src={payData.qr_image_url || '/images/branding/demo-upi-qr.webp'}
              alt="Official Mrida Living India UPI QR Code"
              className="w-56 h-56 mx-auto object-contain border border-[#EDE2D2] p-2 bg-[#FAF6ED]"
            />

            {payData.merchant_upi_id && (
              <div className="flex items-center justify-center gap-2 bg-[#FAF6ED] border border-[#EDE2D2] px-3 py-2 text-xs">
                <span className="font-mono font-medium text-[#252E17]">{payData.merchant_upi_id}</span>
                <button onClick={handleCopyUpi} className="text-[#39451F] hover:text-[#C6A46B] inline-flex items-center gap-1">
                  <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}

            {payData.upi_intent_url && (
              <a
                href={payData.upi_intent_url}
                className="btn-olive w-full py-3 text-xs uppercase tracking-widest inline-flex items-center justify-center gap-2"
              >
                Pay via UPI App <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <p className="text-[11px] text-[#6B645A] whitespace-pre-line text-left bg-[#FAF6ED] p-3.5 border border-[#EDE2D2]">
              {payData.payment_instructions}
            </p>
          </div>

          <form onSubmit={handleSubmitProof} className="bg-white border border-[#EDE2D2] p-6 space-y-4">
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">Submit Payment Reference (UTR)</h2>
            <p className="text-xs text-[#6B645A]">
              After completing your transfer of <strong>{formatINR(payData.payable_amount)}</strong>, submit your UTR below so our team can verify it.
            </p>

            {error && <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs">{error}</div>}

            <div>
              <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">UTR / Transaction Reference *</label>
              <input
                type="text"
                required
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g., 432910485712"
                className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Your UPI ID (Optional)</label>
              <input
                type="text"
                value={payerVpa}
                onChange={(e) => setPayerVpa(e.target.value)}
                placeholder="yourname@okaxis"
                className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Payment Screenshot (Optional · JPG/PNG/WebP)</label>
              <label className="flex items-center justify-center gap-2 border border-dashed border-[#C6A46B] p-4 bg-[#FAF6ED] cursor-pointer text-xs text-[#252E17]">
                <Upload className="w-4 h-4 text-[#39451F]" />
                <span>{file ? file.name : 'Choose screenshot image (stored privately)'}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
              </label>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Note (Optional)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Paid from HDFC GPay"
                className="w-full border border-[#EDE2D2] px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-olive w-full py-3.5 text-xs uppercase tracking-[0.2em] disabled:opacity-50"
            >
              {submitting ? 'Submitting Reference...' : 'Submit UTR for Verification'}
            </button>

            <p className="text-[11px] text-[#6B645A] flex items-start gap-2 pt-2">
              <ShieldCheck className="w-4 h-4 text-[#39451F] shrink-0" />
              <span>Mrida Living India will never ask for your UPI PIN, OTP, or card passwords.</span>
            </p>
          </form>
        </div>
      )}
    </div>
  )
}
