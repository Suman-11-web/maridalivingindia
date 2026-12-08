import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Package, Save, Settings, Truck, X } from 'lucide-react'
import { apiRequest } from '../services/api'

const STATUS_TABS = [
  { key: '', label: 'All Shipments' },
  { key: 'AWAITING_SHIPMENT', label: 'Awaiting Shipment' },
  { key: 'PACKED', label: 'Packed' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'FAILED_DELIVERY', label: 'Failed' },
  { key: 'RETURNED', label: 'Returned' },
  { key: 'CANCELLED', label: 'Cancelled' },
]

export function AdminShippingDashboardPage() {
  const [activeTab, setActiveTab] = useState<'shipments' | 'settings' | 'pincodes'>('shipments')
  const [statusFilter, setStatusFilter] = useState('')
  const [editing, setEditing] = useState<any>(null)
  const [shipForm, setShipForm] = useState<any>({})
  const [labelFile, setLabelFile] = useState<File | null>(null)
  const [settingsForm, setSettingsForm] = useState<any>({})
  const [newPin, setNewPin] = useState({ pincode: '', city: '', state: 'Karnataka', is_serviceable: true, shipping_charge_override: '' })
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)

  const { data: shipData, refetch: refetchShipments } = useQuery({
    queryKey: ['admin-shipments', statusFilter],
    queryFn: () => apiRequest(`/admin/shipping/shipments/${statusFilter ? `?status=${statusFilter}` : ''}`),
  })
  const { data: settingsData, refetch: refetchSettings } = useQuery({
    queryKey: ['admin-shipping-settings'],
    queryFn: () => apiRequest('/admin/settings/shipping/'),
  })
  const { data: pincodesRes, refetch: refetchPincodes } = useQuery({
    queryKey: ['admin-pincodes'],
    queryFn: () => apiRequest('/admin/shipping/pincodes/'),
  })

  useEffect(() => {
    if (settingsData) setSettingsForm(settingsData)
  }, [settingsData])

  const openManualModal = (s: any) => {
    setEditing(s)
    setLabelFile(null)
    setShipForm({
      provider: s.provider === 'SHIPROCKET' ? 'MANUAL_DIRECT_COURIER' : s.provider || settingsData?.shipping_mode || 'MANUAL_DIRECT_COURIER',
      courier_name: s.courier_name || settingsData?.preferred_courier || 'Delhivery',
      awb_code: s.awb_code || s.tracking_number || '',
      shiprocket_order_id: s.shiprocket_order_id || '',
      shiprocket_shipment_id: s.shiprocket_shipment_id || '',
      tracking_url: s.tracking_url || '',
      shipping_charge_actual: s.shipping_charge_actual || '0',
      weight_grams: s.weight_grams || 850,
      length_cm: s.length_cm || '30',
      breadth_cm: s.breadth_cm || '25',
      height_cm: s.height_cm || '12',
      shipment_date: s.shipment_date || new Date().toISOString().split('T')[0],
      estimated_delivery_date: s.estimated_delivery_date || '',
      shipment_status: s.shipment_status || 'SHIPPED',
      notes: s.notes || '',
    })
  }

  const saveManualShipment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setMsg(null)
    try {
      const fd = new FormData()
      Object.entries(shipForm).forEach(([k, v]) => {
        if (v !== null && v !== undefined && v !== '') fd.append(k, String(v))
      })
      if (labelFile) fd.append('label_file', labelFile)
      await apiRequest(`/admin/shipping/manual/${editing.order}/`, {
        method: 'POST',
        body: fd,
        isFormData: true,
      })
      setMsg({ text: `Saved manual shipment details for ${editing.order_number}. Customer tracking updated.` })
      setEditing(null)
      refetchShipments()
    } catch (err: any) {
      setMsg({ text: err.message, err: true })
    }
  }

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    try {
      await apiRequest('/admin/settings/shipping/', {
        method: 'PATCH',
        body: JSON.stringify({
          shipping_mode: settingsForm.shipping_mode,
          preferred_courier: settingsForm.preferred_courier,
          tracking_url_template: settingsForm.tracking_url_template,
          pickup_contact_name: settingsForm.pickup_contact_name,
          pickup_contact_phone: settingsForm.pickup_contact_phone,
          pickup_address: settingsForm.pickup_address,
          pickup_city: settingsForm.pickup_city,
          pickup_state: settingsForm.pickup_state,
          pickup_pincode: settingsForm.pickup_pincode,
          pickup_country: settingsForm.pickup_country,
          shiprocket_enabled: settingsForm.shiprocket_enabled,
          shiprocket_pickup_location: settingsForm.shiprocket_pickup_location,
        }),
      })
      setMsg({ text: 'Private pickup address, courier preferences, and shipping mode saved.' })
      refetchSettings()
      refetchShipments()
    } catch (err: any) {
      setMsg({ text: err.message, err: true })
    }
  }

  const testShiprocket = async () => {
    setMsg(null)
    try {
      const res = await apiRequest('/admin/shipping/shiprocket/test-connection/', { method: 'POST' })
      setMsg({ text: res.message, err: !res.connected && !res.mock_mode })
      refetchSettings()
    } catch (err: any) {
      setMsg({ text: err.message, err: true })
    }
  }

  const addPincode = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiRequest('/admin/shipping/pincodes/', {
        method: 'POST',
        body: JSON.stringify({
          ...newPin,
          shipping_charge_override: newPin.shipping_charge_override ? newPin.shipping_charge_override : null,
        }),
      })
      setNewPin({ pincode: '', city: '', state: 'Karnataka', is_serviceable: true, shipping_charge_override: '' })
      setMsg({ text: 'Pincode delivery rule saved.' })
      refetchPincodes()
    } catch (err: any) {
      setMsg({ text: err.message, err: true })
    }
  }

  const counts = shipData?.counts || {}
  const shipments = shipData?.results || []
  const pincodes = Array.isArray(pincodesRes) ? pincodesRes : pincodesRes?.results || []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-luxury text-3xl text-[#252E17]">Shipping &amp; Logistics Studio</h1>
          <p className="text-xs text-[#6B645A]">
            Active Mode: <strong>{shipData?.shipping_mode || 'MANUAL_DIRECT_COURIER'}</strong> · Preferred Courier: <strong>{shipData?.preferred_courier || 'Delhivery'}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <a href="https://one.delhivery.com/" target="_blank" rel="noreferrer" className="border border-[#39451F] text-[#39451F] px-3.5 py-2 inline-flex items-center gap-1.5">
            Delhivery Portal <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a href="https://app.shiprocket.in/" target="_blank" rel="noreferrer" className="border border-[#C6A46B] text-[#252E17] px-3.5 py-2 inline-flex items-center gap-1.5">
            Shiprocket Dashboard <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex gap-2 border-b border-[#EDE2D2] pb-2 text-xs">
        <button onClick={() => setActiveTab('shipments')} className={`px-4 py-2 font-medium inline-flex items-center gap-1.5 ${activeTab === 'shipments' ? 'bg-[#39451F] text-white' : 'bg-white border border-[#EDE2D2]'}`}>
          <Truck className="w-4 h-4" /> Shipments Management
        </button>
        <button onClick={() => setActiveTab('settings')} className={`px-4 py-2 font-medium inline-flex items-center gap-1.5 ${activeTab === 'settings' ? 'bg-[#39451F] text-white' : 'bg-white border border-[#EDE2D2]'}`}>
          <Settings className="w-4 h-4" /> Pickup Address &amp; Modes
        </button>
        <button onClick={() => setActiveTab('pincodes')} className={`px-4 py-2 font-medium inline-flex items-center gap-1.5 ${activeTab === 'pincodes' ? 'bg-[#39451F] text-white' : 'bg-white border border-[#EDE2D2]'}`}>
          <Package className="w-4 h-4" /> Pincode Rules
        </button>
      </div>

      {msg && (
        <div className={`p-3 text-xs border flex justify-between items-center ${msg.err ? 'bg-red-50 border-red-200 text-red-800' : 'bg-[#FAF6ED] border-[#C6A46B] text-[#252E17]'}`}>
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* TAB 1: SHIPMENTS */}
      {activeTab === 'shipments' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {STATUS_TABS.slice(1).map((t) => (
              <button
                key={t.key}
                onClick={() => setStatusFilter(statusFilter === t.key ? '' : t.key)}
                className={`p-3 text-left border transition ${statusFilter === t.key ? 'bg-[#39451F] text-white border-[#39451F]' : 'bg-white border-[#EDE2D2]'}`}
              >
                <p className="text-[10px] uppercase tracking-wider opacity-75">{t.label}</p>
                <p className="font-serif-luxury text-2xl font-semibold mt-1">{counts[t.key] ?? 0}</p>
              </button>
            ))}
          </div>

          <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
                <tr>
                  <th className="p-3">Order</th>
                  <th className="p-3">Customer / Destination</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Courier &amp; AWB</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE2D2]">
                {shipments.map((s: any) => (
                  <tr key={s.id}>
                    <td className="p-3 font-mono font-medium">{s.order_number}</td>
                    <td className="p-3">{s.customer_name}<br /><span className="text-[#929D79]">{s.shipping_city} - {s.shipping_pincode}</span></td>
                    <td className="p-3">{s.payment_status}</td>
                    <td className="p-3">
                      <span className="font-medium">{s.courier_name || 'Not assigned'}</span>
                      {s.awb_code && <p className="font-mono text-[11px] text-[#39451F]">{s.is_mock ? '[MOCK] ' : ''}{s.awb_code}</p>}
                    </td>
                    <td className="p-3">{s.shipment_status}</td>
                    <td className="p-3 text-right">
                      <button onClick={() => openManualModal(s)} className="btn-olive px-3 py-1.5 text-[11px] uppercase tracking-wider">
                        {s.awb_code ? 'Edit Shipment' : 'Create Manual Shipment'}
                      </button>
                    </td>
                  </tr>
                ))}
                {!shipments.length && (
                  <tr><td colSpan={6} className="p-8 text-center text-[#929D79]">No shipments found for this filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PRIVATE PICKUP & SHIPPING SETTINGS */}
      {activeTab === 'settings' && (
        <form onSubmit={saveSettings} className="max-w-4xl space-y-6 text-xs">
          <div className="bg-white border border-[#EDE2D2] p-6 space-y-4">
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">Shipping Mode &amp; Courier Preferences</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium mb-1">Active Shipping Mode</label>
                <select value={settingsForm.shipping_mode || 'MANUAL_DIRECT_COURIER'} onChange={(e) => setSettingsForm({ ...settingsForm, shipping_mode: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white">
                  <option value="MANUAL_DIRECT_COURIER">Mode B: Manual Direct Courier (Delhivery / Other)</option>
                  <option value="MANUAL_SHIPROCKET">Mode A: Manual Shiprocket Dashboard</option>
                  <option value="SHIPROCKET_API">Mode C: Automated Shiprocket API</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Preferred Courier</label>
                <input value={settingsForm.preferred_courier || 'Delhivery'} onChange={(e) => setSettingsForm({ ...settingsForm, preferred_courier: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
              </div>
              <div>
                <label className="block font-medium mb-1">Tracking URL Template</label>
                <input value={settingsForm.tracking_url_template || ''} onChange={(e) => setSettingsForm({ ...settingsForm, tracking_url_template: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#EDE2D2] p-6 space-y-4">
            <h2 className="font-serif-luxury text-2xl text-[#252E17]">Private Pickup Address (Admin Only)</h2>
            <p className="text-[#6B645A]">Stored privately in the backend database—never published on public storefront pages.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="block font-medium mb-1">Contact Person</label><input value={settingsForm.pickup_contact_name || ''} onChange={(e) => setSettingsForm({ ...settingsForm, pickup_contact_name: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
              <div><label className="block font-medium mb-1">Contact Number</label><input value={settingsForm.pickup_contact_phone || ''} onChange={(e) => setSettingsForm({ ...settingsForm, pickup_contact_phone: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
              <div className="sm:col-span-2"><label className="block font-medium mb-1">Complete Pickup Address</label><textarea rows={2} value={settingsForm.pickup_address || ''} onChange={(e) => setSettingsForm({ ...settingsForm, pickup_address: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
              <div><label className="block font-medium mb-1">City</label><input value={settingsForm.pickup_city || ''} onChange={(e) => setSettingsForm({ ...settingsForm, pickup_city: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
              <div><label className="block font-medium mb-1">State</label><input value={settingsForm.pickup_state || ''} onChange={(e) => setSettingsForm({ ...settingsForm, pickup_state: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
              <div><label className="block font-medium mb-1">PIN Code</label><input value={settingsForm.pickup_pincode || ''} onChange={(e) => setSettingsForm({ ...settingsForm, pickup_pincode: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
              <div><label className="block font-medium mb-1">Country</label><input value={settingsForm.pickup_country || 'India'} onChange={(e) => setSettingsForm({ ...settingsForm, pickup_country: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2" /></div>
            </div>
          </div>

          <div className="bg-white border border-[#EDE2D2] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-luxury text-2xl text-[#252E17]">Automated Shiprocket API (Optional Future Upgrade)</h2>
              <button type="button" onClick={testShiprocket} className="border border-[#39451F] text-[#39451F] px-3.5 py-1.5 uppercase tracking-wider">Test Connection</button>
            </div>
            <p className="text-[#6B645A]">
              API Credentials Status: <strong>{settingsForm.shiprocket_credentials_configured ? 'Configured in Backend Env (Masked)' : 'Not Configured — Operating in Manual Shipping Mode'}</strong>
            </p>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.shiprocket_enabled)} onChange={(e) => setSettingsForm({ ...settingsForm, shiprocket_enabled: e.target.checked })} /> Enable Automated Shiprocket API (when credentials are set in backend env)</label>
          </div>

          <button type="submit" className="btn-olive px-6 py-3 uppercase tracking-wider inline-flex items-center gap-1.5">
            <Save className="w-4 h-4" /> Save Shipping Settings
          </button>
        </form>
      )}

      {/* TAB 3: PINCODE RULES */}
      {activeTab === 'pincodes' && (
        <div className="space-y-5 text-xs">
          <form onSubmit={addPincode} className="bg-white border border-[#EDE2D2] p-5 grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <div><label className="block font-medium mb-1">Pincode *</label><input required maxLength={6} value={newPin.pincode} onChange={(e) => setNewPin({ ...newPin, pincode: e.target.value.replace(/\D/g, '') })} className="w-full border border-[#EDE2D2] px-2.5 py-2" /></div>
            <div><label className="block font-medium mb-1">City</label><input value={newPin.city} onChange={(e) => setNewPin({ ...newPin, city: e.target.value })} className="w-full border border-[#EDE2D2] px-2.5 py-2" /></div>
            <div><label className="block font-medium mb-1">State</label><input value={newPin.state} onChange={(e) => setNewPin({ ...newPin, state: e.target.value })} className="w-full border border-[#EDE2D2] px-2.5 py-2" /></div>
            <div><label className="block font-medium mb-1">Fee Override (₹)</label><input type="number" value={newPin.shipping_charge_override} onChange={(e) => setNewPin({ ...newPin, shipping_charge_override: e.target.value })} className="w-full border border-[#EDE2D2] px-2.5 py-2" /></div>
            <label className="flex items-center gap-1.5 pb-2"><input type="checkbox" checked={newPin.is_serviceable} onChange={(e) => setNewPin({ ...newPin, is_serviceable: e.target.checked })} /> Serviceable</label>
            <button type="submit" className="btn-olive py-2 px-4 uppercase tracking-wider">Add Pincode</button>
          </form>

          <div className="bg-white border border-[#EDE2D2] overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#FAF6ED] border-b border-[#EDE2D2] uppercase text-[#6B645A]">
                <tr><th className="p-3">Pincode</th><th className="p-3">City</th><th className="p-3">Zone</th><th className="p-3">Serviceable</th><th className="p-3">Fee Override</th></tr>
              </thead>
              <tbody className="divide-y divide-[#EDE2D2]">
                {pincodes.map((p: any) => (
                  <tr key={p.id}>
                    <td className="p-3 font-mono">{p.pincode}</td>
                    <td className="p-3">{p.city}, {p.state}</td>
                    <td className="p-3">{p.zone_name || 'Default'}</td>
                    <td className="p-3">{p.is_serviceable ? 'Yes' : 'No'}</td>
                    <td className="p-3">{p.shipping_charge_override ? `₹${p.shipping_charge_override}` : 'Zone default'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MANUAL SHIPMENT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={saveManualShipment} className="bg-[#FAF6ED] w-full max-w-2xl my-8 rounded-xl border border-[#C6A46B]/40 shadow-2xl overflow-hidden text-xs">
            <div className="px-6 py-4 bg-[#252E17] text-[#FAF6ED] flex justify-between items-center">
              <h2 className="font-serif-luxury text-2xl">Manual Shipment — {editing.order_number}</h2>
              <button type="button" onClick={() => setEditing(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-[#6B645A]">Enter courier details after booking your parcel on Delhivery or Shiprocket. This records tracking information only—it does not auto-book with a courier API.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium mb-1">Booking Mode</label>
                  <select value={shipForm.provider} onChange={(e) => setShipForm({ ...shipForm, provider: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white">
                    <option value="MANUAL_DIRECT_COURIER">Manual Direct Courier (Delhivery / Other)</option>
                    <option value="MANUAL_SHIPROCKET">Manual Shiprocket Dashboard</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Courier Provider *</label>
                  <select value={shipForm.courier_name} onChange={(e) => setShipForm({ ...shipForm, courier_name: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white">
                    {['Delhivery', 'BlueDart', 'DTDC', 'Xpressbees', 'India Post', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div><label className="block font-medium mb-1">AWB / Tracking Number</label><input value={shipForm.awb_code} onChange={(e) => setShipForm({ ...shipForm, awb_code: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white font-mono" /></div>
                <div>
                  <label className="block font-medium mb-1">Shipment Status</label>
                  <select value={shipForm.shipment_status} onChange={(e) => setShipForm({ ...shipForm, shipment_status: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white">
                    {STATUS_TABS.slice(1).map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </div>
                <div><label className="block font-medium mb-1">External Shiprocket Order ID (Optional)</label><input value={shipForm.shiprocket_order_id} onChange={(e) => setShipForm({ ...shipForm, shiprocket_order_id: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
                <div><label className="block font-medium mb-1">External Shipment ID (Optional)</label><input value={shipForm.shiprocket_shipment_id} onChange={(e) => setShipForm({ ...shipForm, shiprocket_shipment_id: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
                <div className="sm:col-span-2"><label className="block font-medium mb-1">Tracking URL (auto-filled for Delhivery if left blank)</label><input type="url" value={shipForm.tracking_url} onChange={(e) => setShipForm({ ...shipForm, tracking_url: e.target.value })} placeholder="https://www.delhivery.com/track/package/..." className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
                <div><label className="block font-medium mb-1">Shipment Date</label><input type="date" value={shipForm.shipment_date} onChange={(e) => setShipForm({ ...shipForm, shipment_date: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
                <div><label className="block font-medium mb-1">Estimated Delivery Date (Optional)</label><input type="date" value={shipForm.estimated_delivery_date} onChange={(e) => setShipForm({ ...shipForm, estimated_delivery_date: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
                <div><label className="block font-medium mb-1">Actual Shipping Charge (₹)</label><input type="number" step="0.01" value={shipForm.shipping_charge_actual} onChange={(e) => setShipForm({ ...shipForm, shipping_charge_actual: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
                <div><label className="block font-medium mb-1">Weight (grams)</label><input type="number" value={shipForm.weight_grams} onChange={(e) => setShipForm({ ...shipForm, weight_grams: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
                <div className="sm:col-span-2"><label className="block font-medium mb-1">Upload Shipping Label PDF/Image (Optional)</label><input type="file" onChange={(e) => setLabelFile(e.target.files?.[0] || null)} className="w-full bg-white border border-[#EDE2D2] p-2" /></div>
                <div className="sm:col-span-2"><label className="block font-medium mb-1">Internal Merchant Notes</label><textarea rows={2} value={shipForm.notes} onChange={(e) => setShipForm({ ...shipForm, notes: e.target.value })} className="w-full border border-[#EDE2D2] px-3 py-2 bg-white" /></div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 border border-[#EDE2D2] bg-white">Cancel</button>
                <button type="submit" className="btn-olive px-6 py-2 uppercase tracking-wider">Save Manual Shipment</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
