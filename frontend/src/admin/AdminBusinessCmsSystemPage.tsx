import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Save } from 'lucide-react'
import { apiRequest, getApiBase } from '../services/api'

export function AdminPaymentSettingsPage() {
  const { data, refetch } = useQuery({
    queryKey: ['admin-pay-settings'],
    queryFn: () => apiRequest('/admin/settings/payment/'),
  })
  const [form, setForm] = useState<any>({})
  const [qrFile, setQrFile] = useState<File | null>(null)
  const [saved, setSaved] = useState('')

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaved('')
    const fd = new FormData()
    for (const k of ['merchant_upi_id', 'merchant_display_name', 'payment_instructions', 'upi_enabled', 'payment_expiry_minutes', 'cod_enabled', 'cod_charge', 'cod_min_order_value', 'cod_max_order_value']) {
      if (form[k] !== undefined) fd.append(k, String(form[k]))
    }
    if (qrFile) fd.append('static_qr_image', qrFile)
    await apiRequest('/admin/settings/payment/', { method: 'PATCH', body: fd, isFormData: true })
    setSaved('Payment settings updated.')
    refetch()
  }

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      <h1 className="font-serif-luxury text-3xl text-[#252E17]">UPI & COD Payment Settings</h1>
      {saved && <div className="p-3 bg-[#FAF6ED] border border-[#39451F] text-xs text-[#39451F]">{saved}</div>}
      <div className="bg-white border border-[#EDE2D2] p-6 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block uppercase text-[#6B645A] mb-1">Merchant UPI ID (VPA)</label>
            <input value={form.merchant_upi_id || ''} onChange={(e) => setForm({ ...form, merchant_upi_id: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
          </div>
          <div>
            <label className="block uppercase text-[#6B645A] mb-1">Merchant Display Name</label>
            <input value={form.merchant_display_name || ''} onChange={(e) => setForm({ ...form, merchant_display_name: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
          </div>
        </div>
        <div>
          <label className="block uppercase text-[#6B645A] mb-1">Upload Official Static UPI QR Image</label>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setQrFile(e.target.files?.[0] || null)} />
        </div>
        <div>
          <label className="block uppercase text-[#6B645A] mb-1">Customer Payment Instructions</label>
          <textarea rows={4} value={form.payment_instructions || ''} onChange={(e) => setForm({ ...form, payment_instructions: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.upi_enabled)} onChange={(e) => setForm({ ...form, upi_enabled: e.target.checked })} /> UPI Enabled</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.cod_enabled)} onChange={(e) => setForm({ ...form, cod_enabled: e.target.checked })} /> COD Enabled</label>
          <div>
            <label className="block uppercase text-[#6B645A] mb-1">COD Fee (₹)</label>
            <input type="number" value={form.cod_charge || 0} onChange={(e) => setForm({ ...form, cod_charge: e.target.value })} className="w-full border border-[#EDE2D2] px-2 py-1.5" />
          </div>
          <div>
            <label className="block uppercase text-[#6B645A] mb-1">Max COD Order (₹)</label>
            <input type="number" value={form.cod_max_order_value || 15000} onChange={(e) => setForm({ ...form, cod_max_order_value: e.target.value })} className="w-full border border-[#EDE2D2] px-2 py-1.5" />
          </div>
        </div>
        <button type="submit" className="btn-olive px-6 py-2.5 text-xs uppercase tracking-widest inline-flex items-center gap-1.5">
          <Save className="w-4 h-4" /> Save Payment Settings
        </button>
      </div>
    </form>
  )
}

export function AdminWebsiteSettingsPage() {
  const { data, refetch } = useQuery({
    queryKey: ['admin-web-settings'],
    queryFn: () => apiRequest('/admin/settings/website/'),
  })
  const [form, setForm] = useState<any>({})
  const [saved, setSaved] = useState('')

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    await apiRequest('/admin/settings/website/', {
      method: 'PATCH',
      body: JSON.stringify({
        brand_name: form.brand_name,
        tagline: form.tagline,
        announcement_bar_text: form.announcement_bar_text,
        announcement_bar_enabled: form.announcement_bar_enabled,
        color_primary_olive: form.color_primary_olive,
        color_deep_forest: form.color_deep_forest,
        color_champagne_gold: form.color_champagne_gold,
        color_warm_ivory: form.color_warm_ivory,
        heading_font: form.heading_font,
        body_font: form.body_font,
        contact_email: form.contact_email,
        contact_phone: form.contact_phone,
        whatsapp_number: form.whatsapp_number,
        studio_address: form.studio_address,
        legal_business_name: form.legal_business_name,
        gst_number: form.gst_number,
        tax_enabled: form.tax_enabled,
        tax_rate_percent: form.tax_rate_percent,
      }),
    })
    setSaved('Website branding, colours, and business details saved.')
    refetch()
  }

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6">
      <h1 className="font-serif-luxury text-3xl text-[#252E17]">Storefront Branding, Colours & Tax Settings</h1>
      {saved && <div className="p-3 bg-[#FAF6ED] border border-[#39451F] text-xs text-[#39451F]">{saved}</div>}
      <div className="bg-white border border-[#EDE2D2] p-6 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="block uppercase text-[#6B645A] mb-1">Brand Name</label><input value={form.brand_name || ''} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
          <div><label className="block uppercase text-[#6B645A] mb-1">Tagline</label><input value={form.tagline || ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
        </div>
        <div>
          <label className="block uppercase text-[#6B645A] mb-1">Announcement Bar Text</label>
          <input value={form.announcement_bar_text || ''} onChange={(e) => setForm({ ...form, announcement_bar_text: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div><label className="block uppercase text-[#6B645A] mb-1">Primary Olive</label><input type="color" value={form.color_primary_olive || '#39451F'} onChange={(e) => setForm({ ...form, color_primary_olive: e.target.value })} className="w-full h-9" /></div>
          <div><label className="block uppercase text-[#6B645A] mb-1">Deep Forest</label><input type="color" value={form.color_deep_forest || '#252E17'} onChange={(e) => setForm({ ...form, color_deep_forest: e.target.value })} className="w-full h-9" /></div>
          <div><label className="block uppercase text-[#6B645A] mb-1">Champagne Gold</label><input type="color" value={form.color_champagne_gold || '#C6A46B'} onChange={(e) => setForm({ ...form, color_champagne_gold: e.target.value })} className="w-full h-9" /></div>
          <div><label className="block uppercase text-[#6B645A] mb-1">Warm Ivory</label><input type="color" value={form.color_warm_ivory || '#FAF6ED'} onChange={(e) => setForm({ ...form, color_warm_ivory: e.target.value })} className="w-full h-9" /></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div><label className="block uppercase text-[#6B645A] mb-1">Contact Email</label><input value={form.contact_email || ''} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
          <div><label className="block uppercase text-[#6B645A] mb-1">Phone</label><input value={form.contact_phone || ''} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
          <div><label className="block uppercase text-[#6B645A] mb-1">WhatsApp Number</label><input value={form.whatsapp_number || ''} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#EDE2D2]">
          <div><label className="block uppercase text-[#6B645A] mb-1">GSTIN (Optional — only if registered)</label><input value={form.gst_number || ''} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
          <label className="flex items-center gap-2 pt-5"><input type="checkbox" checked={Boolean(form.tax_enabled)} onChange={(e) => setForm({ ...form, tax_enabled: e.target.checked })} /> Enable Invoice Tax</label>
          <div><label className="block uppercase text-[#6B645A] mb-1">Tax Rate %</label><input type="number" step="0.01" value={form.tax_rate_percent || 0} onChange={(e) => setForm({ ...form, tax_rate_percent: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
        </div>
        <button type="submit" className="btn-olive px-6 py-2.5 text-xs uppercase tracking-widest inline-flex items-center gap-1.5">
          <Save className="w-4 h-4" /> Save Website Settings
        </button>
      </div>
    </form>
  )
}

export function AdminReportsPage() {
  const [days, setDays] = useState(30)
  const base = getApiBase()
  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="font-serif-luxury text-3xl text-[#252E17]">Reports & CSV Exports</h1>
      <p className="text-xs text-[#6B645A]">All CSV exports sanitize spreadsheet formula characters to prevent formula injection.</p>
      <div className="bg-white border border-[#EDE2D2] p-6 space-y-4">
        <div>
          <label className="block text-xs uppercase text-[#6B645A] mb-1">Date Window</label>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="border border-[#EDE2D2] px-3 py-2 text-xs">
            <option value={7}>Last 7 Days (Weekly)</option>
            <option value={30}>Last 30 Days (Monthly)</option>
            <option value={90}>Last 90 Days</option>
            <option value={365}>Last 12 Months</option>
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a href={`${base}/admin/reports/export/?type=sales&days=${days}`} target="_blank" rel="noreferrer" className="btn-olive p-3 text-center text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5">
            <Download className="w-4 h-4" /> Sales Report CSV
          </a>
          <a href={`${base}/admin/reports/export/?type=payments&days=${days}`} target="_blank" rel="noreferrer" className="btn-olive p-3 text-center text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5">
            <Download className="w-4 h-4" /> Payments Report CSV
          </a>
          <a href={`${base}/admin/reports/export/?type=inventory`} target="_blank" rel="noreferrer" className="btn-olive p-3 text-center text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5">
            <Download className="w-4 h-4" /> Inventory Report CSV
          </a>
        </div>
      </div>
    </div>
  )
}
