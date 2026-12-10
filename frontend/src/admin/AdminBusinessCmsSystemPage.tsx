import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, ExternalLink, KeyRound, Save } from 'lucide-react'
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
  const queryClient = useQueryClient()
  const { data, refetch } = useQuery({
    queryKey: ['admin-web-settings'],
    queryFn: () => apiRequest('/admin/settings/website/'),
  })
  const [form, setForm] = useState<any>({})
  const [weddingPdf, setWeddingPdf] = useState<File | null>(null)
  const [corporatePdf, setCorporatePdf] = useState<File | null>(null)
  const [socialShareImage, setSocialShareImage] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const validatePdfFile = (file: File | null): string | null => {
    if (!file) return null
    if (!file.name.toLowerCase().endsWith('.pdf')) return `"${file.name}" must be a .pdf document.`
    if (file.size > 20 * 1024 * 1024) return `"${file.name}" exceeds the 20 MB PDF upload limit.`
    return null
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaved('')
    setErrorMsg('')
    const pdfErr = validatePdfFile(weddingPdf) || validatePdfFile(corporatePdf)
    if (pdfErr) {
      setErrorMsg(pdfErr)
      return
    }
    setSaving(true)
    try {
      const fd = new FormData()
      const fields = [
        'brand_name', 'tagline', 'announcement_bar_text', 'announcement_bar_enabled',
        'color_primary_olive', 'color_deep_forest', 'color_champagne_gold', 'color_warm_ivory',
        'heading_font', 'body_font', 'contact_email', 'contact_phone', 'whatsapp_number',
        'studio_address', 'legal_business_name', 'gst_number', 'tax_enabled', 'tax_rate_percent',
        'show_wedding_catalogue', 'show_corporate_catalogue',
        'default_seo_title', 'default_seo_description', 'google_site_verification',
      ]
      for (const k of fields) {
        if (form[k] !== undefined && form[k] !== null) fd.append(k, String(form[k]))
      }
      if (weddingPdf) fd.append('wedding_catalogue_pdf', weddingPdf)
      if (corporatePdf) fd.append('corporate_catalogue_pdf', corporatePdf)
      if (socialShareImage) fd.append('social_share_image', socialShareImage)
      await apiRequest('/admin/settings/website/', { method: 'PATCH', body: fd, isFormData: true })
      setWeddingPdf(null)
      setCorporatePdf(null)
      setSocialShareImage(null)
      setSaved('Website branding, SEO settings, catalogues, colours, and business details saved.')
      await refetch()
      queryClient.invalidateQueries({ queryKey: ['website-settings'] })
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save website settings.')
    } finally {
      setSaving(false)
    }
  }

  const weddingStatus = form.wedding_catalogue_status
  const corporateStatus = form.corporate_catalogue_status

  return (
    <div className="max-w-4xl space-y-8">
      <form onSubmit={handleSave} className="space-y-6">
        <h1 className="font-serif-luxury text-3xl text-[#252E17]">Storefront Branding, Colours & Tax Settings</h1>
      {saved && <div className="p-3 bg-[#FAF6ED] border border-[#39451F] text-xs text-[#39451F]">{saved}</div>}
      {errorMsg && <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700">{errorMsg}</div>}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#EDE2D2]">
          <div className="space-y-2 p-3.5 rounded-lg bg-[#FAF6ED]/70 border border-[#EDE2D2]">
            <label className="flex items-center gap-2 font-medium text-[#252E17]">
              <input type="checkbox" checked={form.show_wedding_catalogue !== false} onChange={(e) => setForm({ ...form, show_wedding_catalogue: e.target.checked })} />
              Show Wedding Catalogue View / Download on Storefront
            </label>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className={`px-2 py-0.5 rounded-full font-medium ${weddingStatus?.available ? 'bg-[#39451F]/15 text-[#39451F]' : 'bg-amber-100 text-amber-800'}`}>
                {weddingStatus?.source === 'uploaded'
                  ? 'Stored in Persistent Media'
                  : weddingStatus?.source === 'bundled'
                  ? 'Active (Server Fallback)'
                  : 'PDF Missing — Upload Below'}
              </span>
              {weddingStatus?.available && form.wedding_catalogue_url && (
                <>
                  <a href={form.wedding_catalogue_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#39451F] underline">
                    <ExternalLink className="w-3 h-3" /> View
                  </a>
                  <a href={`${form.wedding_catalogue_url}?download=1`} className="inline-flex items-center gap-1 text-[#39451F] underline">
                    <Download className="w-3 h-3" /> Download
                  </a>
                </>
              )}
            </div>
            <label className="block uppercase text-[#6B645A] pt-1">Upload / Replace Wedding Catalogue PDF (max 20 MB)</label>
            <input type="file" accept="application/pdf,.pdf" onChange={(e) => setWeddingPdf(e.target.files?.[0] || null)} className="w-full" />
            {weddingPdf && <p className="text-[11px] text-[#39451F]">Selected: {weddingPdf.name}</p>}
          </div>
          <div className="space-y-2 p-3.5 rounded-lg bg-[#FAF6ED]/70 border border-[#EDE2D2]">
            <label className="flex items-center gap-2 font-medium text-[#252E17]">
              <input type="checkbox" checked={form.show_corporate_catalogue !== false} onChange={(e) => setForm({ ...form, show_corporate_catalogue: e.target.checked })} />
              Show Corporate Catalogue View / Download on Storefront
            </label>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className={`px-2 py-0.5 rounded-full font-medium ${corporateStatus?.available ? 'bg-[#39451F]/15 text-[#39451F]' : 'bg-amber-100 text-amber-800'}`}>
                {corporateStatus?.source === 'uploaded'
                  ? 'Stored in Persistent Media'
                  : corporateStatus?.source === 'bundled'
                  ? 'Active (Server Fallback)'
                  : 'PDF Missing — Upload Below'}
              </span>
              {corporateStatus?.available && form.corporate_catalogue_url && (
                <>
                  <a href={form.corporate_catalogue_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#39451F] underline">
                    <ExternalLink className="w-3 h-3" /> View
                  </a>
                  <a href={`${form.corporate_catalogue_url}?download=1`} className="inline-flex items-center gap-1 text-[#39451F] underline">
                    <Download className="w-3 h-3" /> Download
                  </a>
                </>
              )}
            </div>
            <label className="block uppercase text-[#6B645A] pt-1">Upload / Replace Corporate Catalogue PDF (max 20 MB)</label>
            <input type="file" accept="application/pdf,.pdf" onChange={(e) => setCorporatePdf(e.target.files?.[0] || null)} className="w-full" />
            {corporatePdf && <p className="text-[11px] text-[#39451F]">Selected: {corporatePdf.name}</p>}
          </div>
        </div>
        <div className="space-y-4 pt-4 border-t border-[#EDE2D2]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-luxury text-xl text-[#252E17]">SEO &amp; Google Search Console</h2>
              <p className="text-[11px] text-[#6B645A]">Control homepage search metadata, social preview image, and Google Search Console HTML meta tag verification.</p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#39451F] underline"><ExternalLink className="w-3 h-3" /> sitemap.xml</a>
              <a href="/robots.txt" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#39451F] underline"><ExternalLink className="w-3 h-3" /> robots.txt</a>
            </div>
          </div>
          <div>
            <label className="block uppercase text-[#6B645A] mb-1">Homepage SEO Title (recommended 50–65 chars)</label>
            <input
              value={form.default_seo_title || ''}
              onChange={(e) => setForm({ ...form, default_seo_title: e.target.value })}
              placeholder="Mrida Living India | Premium Gift Hampers & Customized Corporate Gifting in Bengaluru"
              className="w-full border border-[#EDE2D2] px-3 py-2"
            />
          </div>
          <div>
            <label className="block uppercase text-[#6B645A] mb-1">Homepage Meta Description (recommended 120–160 chars)</label>
            <textarea
              rows={2}
              value={form.default_seo_description || ''}
              onChange={(e) => setForm({ ...form, default_seo_description: e.target.value })}
              placeholder="Discover luxury gift hampers, customized corporate gifting, wedding return gifts, and Build Your Own Hamper in Bengaluru with pan-India delivery."
              className="w-full border border-[#EDE2D2] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block uppercase text-[#6B645A] mb-1">Google Search Console Verification Token</label>
              <input
                value={form.google_site_verification || ''}
                onChange={(e) => setForm({ ...form, google_site_verification: e.target.value })}
                placeholder="Paste content value from Google meta tag"
                className="w-full border border-[#EDE2D2] px-3 py-2 font-mono"
              />
              <p className="text-[10px] text-[#6B645A] mt-1">Only paste the token string (not the full meta tag). Leave blank to use the build/environment token.</p>
            </div>
            <div>
              <label className="block uppercase text-[#6B645A] mb-1">Social Sharing Preview Image (Open Graph / Twitter)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSocialShareImage(e.target.files?.[0] || null)}
                className="w-full"
              />
              {form.social_share_image_url && (
                <p className="text-[10px] text-[#39451F] mt-1">Active: {form.social_share_image_url}</p>
              )}
            </div>
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-olive px-6 py-2.5 text-xs uppercase tracking-widest inline-flex items-center gap-1.5 disabled:opacity-50">
          <Save className="w-4 h-4" /> {saving ? 'Saving & Uploading...' : 'Save Website Settings'}
        </button>
      </div>
      </form>
      <AdminPasswordChangeCard />
    </div>
  )
}

function AdminPasswordChangeCard() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'ok' | 'err' } | null>(null)

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    if (!currentPassword || !newPassword) {
      setFeedback({ text: 'Please fill in both your current and new password.', type: 'err' })
      return
    }
    if (newPassword.length < 10) {
      setFeedback({ text: 'New password must be at least 10 characters long.', type: 'err' })
      return
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ text: 'New password and confirmation do not match.', type: 'err' })
      return
    }
    setSubmitting(true)
    try {
      const res = await apiRequest('/admin/auth/change-password/', {
        method: 'POST',
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setFeedback({ text: res.message || 'Password updated securely.', type: 'ok' })
    } catch (err: any) {
      setFeedback({ text: err.message || 'Could not update password.', type: 'err' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handlePasswordChange} className="bg-white border border-[#EDE2D2] p-6 space-y-4 text-xs">
      <div className="flex items-center gap-2 text-[#252E17]">
        <KeyRound className="w-4 h-4 text-[#C6A46B]" />
        <h2 className="font-serif-luxury text-2xl">Account Security — Change Admin Password</h2>
      </div>
      <p className="text-[#6B645A]">Use at least 10 characters with a mix of letters, numbers, and symbols. Your active session stays authenticated securely.</p>
      {feedback && (
        <div className={`p-3 border ${feedback.type === 'err' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-[#FAF6ED] border-[#39451F] text-[#39451F]'}`}>
          {feedback.text}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block uppercase text-[#6B645A] mb-1">Current Password *</label>
          <input type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full border border-[#EDE2D2] px-3 py-2" />
        </div>
        <div>
          <label className="block uppercase text-[#6B645A] mb-1">New Password (10+ chars) *</label>
          <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full border border-[#EDE2D2] px-3 py-2" />
        </div>
        <div>
          <label className="block uppercase text-[#6B645A] mb-1">Confirm New Password *</label>
          <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full border border-[#EDE2D2] px-3 py-2" />
        </div>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="btn-olive px-6 py-2.5 text-xs uppercase tracking-widest inline-flex items-center gap-1.5 disabled:opacity-50"
      >
        <KeyRound className="w-4 h-4" /> {submitting ? 'Updating Password...' : 'Update Admin Password'}
      </button>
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
