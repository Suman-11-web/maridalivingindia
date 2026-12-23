import { useEffect, useState } from 'react'
import {
  AlertCircle, Bell, CheckCircle2, Clock, HelpCircle, KeyRound,
  Loader2, Mail, RefreshCw, Send, ShieldCheck, Trash2,
} from 'lucide-react'
import { apiRequest } from '../services/api'

interface EmailSettingsData {
  enabled: boolean
  smtp_provider: string
  smtp_host: string
  smtp_port: number
  smtp_use_tls: boolean
  sender_name: string
  sender_email: string
  has_app_password: boolean
  app_password_updated_at: string | null
  encryption_key_configured: boolean
  recipient_email: string
  additional_recipients: string
  reply_to_email: string
  notify_wedding_enquiries: boolean
  notify_corporate_enquiries: boolean
  notify_event_hospitality_enquiries: boolean
  notify_contact_enquiries: boolean
  notify_customer_feedback: boolean
  notify_merchant_new_order: boolean
  notify_merchant_utr_submitted: boolean
  notify_merchant_low_stock: boolean
  notify_customer_order_confirmed: boolean
  notify_customer_payment_verified: boolean
  notify_customer_payment_rejected: boolean
  notify_customer_shipment_dispatched: boolean
  notify_customer_tracking_updated: boolean
  notify_customer_order_delivered: boolean
  last_test_status: string
  last_test_message: string
  last_test_at: string | null
  updated_at: string | null
}

interface NotificationLogRow {
  id: number
  notification_type: string
  notification_type_label: string
  audience: string
  reference_code: string
  recipient_email: string
  subject: string
  status: 'PENDING' | 'SENT' | 'FAILED'
  status_label: string
  attempt_count: number
  max_attempts: number
  last_attempted_at: string | null
  sent_at: string | null
  sanitized_error: string
  can_retry: boolean
  created_at: string
}

const TEST_STATUS_META: Record<string, { label: string; cls: string }> = {
  NOT_CONFIGURED: { label: 'Not configured', cls: 'bg-gray-100 text-gray-700 border-gray-200' },
  CONFIGURATION_SAVED: { label: 'Configuration saved', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  TEST_ACCEPTED: { label: 'Test email accepted by SMTP server', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  AUTH_FAILED: { label: 'Authentication failed', cls: 'bg-red-50 text-red-700 border-red-200' },
  TIMEOUT: { label: 'Connection timeout', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  DELIVERY_FAILED: { label: 'Delivery attempt failed', cls: 'bg-red-50 text-red-700 border-red-200' },
}

export function AdminNotificationsPage() {
  const [activeTab, setActiveTab] = useState<'smtp' | 'preferences' | 'logs'>('smtp')
  const [settings, setSettings] = useState<EmailSettingsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [saving, setSaving] = useState(false)
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Sensitive form fields (write-only, never prefilled from backend)
  const [appPassword, setAppPassword] = useState('')
  const [removeAppPassword, setRemoveAppPassword] = useState(false)
  const [currentAdminPassword, setCurrentAdminPassword] = useState('')
  const [showGuide, setShowGuide] = useState(false)

  // Test email state
  const [testRecipient, setTestRecipient] = useState('')
  const [sendingTest, setSendingTest] = useState(false)
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; statusCode: string; message: string } | null>(null)

  // Logs state
  const [logs, setLogs] = useState<NotificationLogRow[]>([])
  const [logCounts, setLogCounts] = useState({ total: 0, sent: 0, failed: 0, pending: 0 })
  const [logsLoading, setLogsLoading] = useState(false)
  const [logStatusFilter, setLogStatusFilter] = useState('')
  const [logTypeFilter, setLogTypeFilter] = useState('')
  const [logSearch, setLogSearch] = useState('')
  const [retryingId, setRetryingId] = useState<number | null>(null)

  const loadSettings = async () => {
    setLoading(true)
    setAccessDenied(false)
    try {
      const data = await apiRequest('/admin/notifications/settings/')
      setSettings(data)
    } catch (err: any) {
      if (String(err?.message || '').toLowerCase().includes('permission') || err?.status === 403) {
        setAccessDenied(true)
      } else {
        setBanner({ type: 'error', text: err?.message || 'Failed to load email notification settings.' })
      }
    } finally {
      setLoading(false)
    }
  }

  const loadLogs = async () => {
    setLogsLoading(true)
    try {
      const params = new URLSearchParams()
      if (logStatusFilter) params.set('status', logStatusFilter)
      if (logTypeFilter) params.set('notification_type', logTypeFilter)
      if (logSearch.trim()) params.set('search', logSearch.trim())
      const qs = params.toString() ? `?${params.toString()}` : ''
      const res = await apiRequest(`/admin/notifications/logs/${qs}`)
      setLogs(res.results || [])
      if (res.counts) setLogCounts(res.counts)
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not load delivery logs.' })
    } finally {
      setLogsLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  useEffect(() => {
    if (activeTab === 'logs') {
      loadLogs()
    }
  }, [activeTab, logStatusFilter, logTypeFilter])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!settings) return
    setSaving(true)
    setBanner(null)
    try {
      const payload: Record<string, any> = {
        enabled: settings.enabled,
        smtp_provider: settings.smtp_provider,
        sender_name: settings.sender_name,
        sender_email: settings.sender_email,
        recipient_email: settings.recipient_email,
        additional_recipients: settings.additional_recipients,
        reply_to_email: settings.reply_to_email,
        notify_wedding_enquiries: settings.notify_wedding_enquiries,
        notify_corporate_enquiries: settings.notify_corporate_enquiries,
        notify_event_hospitality_enquiries: settings.notify_event_hospitality_enquiries,
        notify_contact_enquiries: settings.notify_contact_enquiries,
        notify_customer_feedback: settings.notify_customer_feedback,
        notify_merchant_new_order: settings.notify_merchant_new_order,
        notify_merchant_utr_submitted: settings.notify_merchant_utr_submitted,
        notify_merchant_low_stock: settings.notify_merchant_low_stock,
        notify_customer_order_confirmed: settings.notify_customer_order_confirmed,
        notify_customer_payment_verified: settings.notify_customer_payment_verified,
        notify_customer_payment_rejected: settings.notify_customer_payment_rejected,
        notify_customer_shipment_dispatched: settings.notify_customer_shipment_dispatched,
        notify_customer_tracking_updated: settings.notify_customer_tracking_updated,
        notify_customer_order_delivered: settings.notify_customer_order_delivered,
      }
      if (appPassword.trim()) payload.app_password = appPassword.trim()
      if (removeAppPassword) payload.remove_app_password = true
      if (currentAdminPassword) payload.current_admin_password = currentAdminPassword

      const updated = await apiRequest('/admin/notifications/settings/', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      setSettings(updated)
      setAppPassword('')
      setRemoveAppPassword(false)
      setCurrentAdminPassword('')
      setBanner({
        type: 'success',
        text: 'Email & notification settings saved securely.',
      })
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not save settings.' })
    } finally {
      setSaving(false)
    }
  }

  const handleSendTest = async () => {
    setSendingTest(true)
    setTestFeedback(null)
    setBanner(null)
    try {
      const res = await apiRequest('/admin/notifications/test-email/', {
        method: 'POST',
        body: JSON.stringify(testRecipient.trim() ? { recipient_email: testRecipient.trim() } : {}),
      })
      setTestFeedback({
        ok: Boolean(res.success),
        statusCode: res.status_code || 'TEST_ACCEPTED',
        message: res.message || 'Test email accepted by SMTP server.',
      })
      if (res.settings) setSettings(res.settings)
    } catch (err: any) {
      setTestFeedback({
        ok: false,
        statusCode: 'DELIVERY_FAILED',
        message: err?.message || 'Test email delivery attempt failed.',
      })
      await loadSettings()
    } finally {
      setSendingTest(false)
    }
  }

  const handleRetryLog = async (logId: number) => {
    setRetryingId(logId)
    setBanner(null)
    try {
      const res = await apiRequest(`/admin/notifications/logs/${logId}/retry/`, { method: 'POST' })
      setBanner({
        type: res.success ? 'success' : 'error',
        text: res.message || (res.success ? 'Notification delivered on retry.' : 'Retry failed.'),
      })
      await loadLogs()
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Retry attempt failed.' })
      await loadLogs()
    } finally {
      setRetryingId(null)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-sm text-[#6B645A] flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Email &amp; Notification Settings...
      </div>
    )
  }

  if (accessDenied) {
    return (
      <div className="max-w-xl bg-white border border-amber-200 rounded-xl p-6 space-y-2">
        <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
          <ShieldCheck className="w-5 h-5" /> Super Administrator Access Required
        </div>
        <p className="text-xs text-[#6B645A]">
          SMTP credentials and notification settings are restricted to authorized Super Administrators.
        </p>
      </div>
    )
  }

  const statusMeta = TEST_STATUS_META[settings?.last_test_status || 'NOT_CONFIGURED'] || TEST_STATUS_META.NOT_CONFIGURED

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#C6A46B] font-semibold">
            System · Communications
          </p>
          <h1 className="font-serif-luxury text-3xl text-[#252E17]">Email &amp; Notifications</h1>
          <p className="text-xs text-[#6B645A] mt-1">
            Configure Gmail SMTP securely using an encrypted App Password so customer enquiries reach{' '}
            <strong className="text-[#252E17]">{settings?.recipient_email || 'mridaliving11@gmail.com'}</strong>.
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium self-start ${statusMeta.cls}`}>
          {settings?.last_test_status === 'TEST_ACCEPTED' ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Clock className="w-3.5 h-3.5" />
          )}
          {statusMeta.label}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5D9C3] pb-3">
        {[
          { id: 'smtp' as const, label: 'SMTP & Credentials', icon: KeyRound },
          { id: 'preferences' as const, label: 'Notification Preferences', icon: Bell },
          { id: 'logs' as const, label: `Delivery Logs (${logCounts.total})`, icon: Mail },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition ${
              activeTab === tab.id
                ? 'bg-[#252E17] text-[#FAF6ED]'
                : 'bg-white border border-[#E5D9C3] text-[#252E17] hover:border-[#C6A46B]'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" /> {tab.label}
          </button>
        ))}
      </div>

      {banner && (
        <div
          role="alert"
          className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* TAB 1: SMTP & CREDENTIALS */}
      {activeTab === 'smtp' && settings && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSave} className="lg:col-span-8 bg-white border border-[#E5D9C3] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#F0E7D8]">
              <div>
                <h2 className="font-serif-luxury text-xl text-[#252E17]">Gmail SMTP Configuration</h2>
                <p className="text-xs text-[#6B645A]">
                  Locked to trusted provider: <code className="text-[#39451F]">smtp.gmail.com · Port 587 · STARTTLS</code>
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#252E17] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
                  className="rounded accent-[#39451F] w-4 h-4"
                />
                Enable Email Notifications
              </label>
            </div>

            {!settings.encryption_key_configured && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                <strong>Server note:</strong> Set <code>EMAIL_CREDENTIALS_ENCRYPTION_KEY</code> (32+ random characters) in your PythonAnywhere environment variables for production credential encryption.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="smtp-sender-name" className="block text-xs font-medium text-[#252E17] mb-1">
                  Sender Display Name
                </label>
                <input
                  id="smtp-sender-name"
                  value={settings.sender_name}
                  onChange={(e) => setSettings({ ...settings, sender_name: e.target.value })}
                  placeholder="Mrida Living India"
                  className="w-full rounded-lg border border-[#E2D6C1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="smtp-sender-email" className="block text-xs font-medium text-[#252E17] mb-1">
                  Sender Gmail Address
                </label>
                <input
                  id="smtp-sender-email"
                  type="email"
                  value={settings.sender_email}
                  onChange={(e) => setSettings({ ...settings, sender_email: e.target.value })}
                  placeholder="mridaliving11@gmail.com"
                  className="w-full rounded-lg border border-[#E2D6C1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="smtp-recipient-email" className="block text-xs font-medium text-[#252E17] mb-1">
                  Notification Recipient Email
                </label>
                <input
                  id="smtp-recipient-email"
                  type="email"
                  required
                  value={settings.recipient_email}
                  onChange={(e) => setSettings({ ...settings, recipient_email: e.target.value })}
                  placeholder="mridaliving11@gmail.com"
                  className="w-full rounded-lg border border-[#E2D6C1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="smtp-reply-to" className="block text-xs font-medium text-[#252E17] mb-1">
                  Default Reply-To Email
                </label>
                <input
                  id="smtp-reply-to"
                  type="email"
                  value={settings.reply_to_email}
                  onChange={(e) => setSettings({ ...settings, reply_to_email: e.target.value })}
                  placeholder="mridaliving11@gmail.com"
                  className="w-full rounded-lg border border-[#E2D6C1] px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="smtp-additional-recipients" className="block text-xs font-medium text-[#252E17] mb-1">
                  Optional Additional Recipient Emails (comma or newline separated)
                </label>
                <input
                  id="smtp-additional-recipients"
                  value={settings.additional_recipients}
                  onChange={(e) => setSettings({ ...settings, additional_recipients: e.target.value })}
                  placeholder="co-founder@example.com, operations@example.com"
                  className="w-full rounded-lg border border-[#E2D6C1] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* App Password Section */}
            <div className="p-4 rounded-xl bg-[#FAF6ED] border border-[#E5D9C3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="smtp-app-password" className="text-xs font-semibold text-[#252E17]">
                  Gmail App Password (16 characters — never your regular Gmail password)
                </label>
                {settings.has_app_password ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> App Password Configured
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-200 text-gray-700 text-[11px] font-medium">
                    Not Configured
                  </span>
                )}
              </div>

              <input
                id="smtp-app-password"
                type="password"
                autoComplete="new-password"
                value={appPassword}
                onChange={(e) => {
                  setAppPassword(e.target.value)
                  if (e.target.value) setRemoveAppPassword(false)
                }}
                placeholder={
                  settings.has_app_password
                    ? 'Leave blank to keep existing encrypted App Password'
                    : 'Enter 16-character Gmail App Password'
                }
                className="w-full rounded-lg bg-white border border-[#E2D6C1] px-3 py-2 text-sm"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B645A]">
                <span>Encrypted at rest with authenticated encryption. Never returned by API or stored in browser storage.</span>
                {settings.has_app_password && (
                  <label className="inline-flex items-center gap-1.5 text-red-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeAppPassword}
                      onChange={(e) => {
                        setRemoveAppPassword(e.target.checked)
                        if (e.target.checked) setAppPassword('')
                      }}
                      className="accent-red-600"
                    />
                    <Trash2 className="w-3 h-3" /> Remove saved App Password
                  </label>
                )}
              </div>
            </div>

            {/* Reauthentication */}
            <div className="p-4 rounded-xl bg-white border border-[#C6A46B]/50 space-y-2">
              <label htmlFor="smtp-admin-reauth" className="block text-xs font-semibold text-[#252E17]">
                Confirm Your Admin Password (required when updating sender, App Password, or recipients)
              </label>
              <input
                id="smtp-admin-reauth"
                type="password"
                autoComplete="current-password"
                value={currentAdminPassword}
                onChange={(e) => setCurrentAdminPassword(e.target.value)}
                placeholder="Enter your Mrida Admin login password"
                className="w-full rounded-lg border border-[#E2D6C1] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#39451F] hover:bg-[#252E17] disabled:opacity-60 text-[#FAF6ED] px-6 py-2.5 text-xs font-medium uppercase tracking-wider inline-flex items-center gap-2 transition"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Email Settings
              </button>
            </div>
          </form>

          {/* Right Column: Test Email + Gmail App Password Guide */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E5D9C3] rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="font-serif-luxury text-lg text-[#252E17]">Send Test Email</h3>
                <p className="text-xs text-[#6B645A] mt-0.5">
                  Verify your saved Gmail SMTP credentials before enabling live notifications.
                </p>
              </div>
              <div>
                <label htmlFor="test-email-recipient" className="block text-xs font-medium text-[#252E17] mb-1">
                  Test Recipient (optional — defaults to {settings.recipient_email})
                </label>
                <input
                  id="test-email-recipient"
                  type="email"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  placeholder={settings.recipient_email}
                  className="w-full rounded-lg border border-[#E2D6C1] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                disabled={sendingTest}
                onClick={handleSendTest}
                className="w-full rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] disabled:opacity-60 py-2.5 px-4 text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition"
              >
                {sendingTest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                {sendingTest ? 'Testing SMTP...' : 'Send Test Email'}
              </button>

              {testFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    testFeedback.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  <p className="font-semibold">
                    {TEST_STATUS_META[testFeedback.statusCode]?.label || testFeedback.statusCode}
                  </p>
                  <p className="mt-1">{testFeedback.message}</p>
                </div>
              )}

              <p className="text-[11px] text-[#6B645A] leading-relaxed">
                <strong>Delivery note:</strong> SMTP acceptance confirms Gmail authenticated your sender and accepted the message, but does not guarantee inbox placement (check Spam/Promotions on first delivery).
              </p>
            </div>

            {/* Gmail App Password Setup Guide */}
            <div className="bg-[#FAF6ED] border border-[#E5D9C3] rounded-2xl p-5 space-y-3">
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="w-full flex items-center justify-between text-left"
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#252E17]">
                  <HelpCircle className="w-4 h-4 text-[#C6A46B]" /> How to Generate a Gmail App Password
                </span>
                <span className="text-[11px] text-[#39451F] underline">{showGuide ? 'Hide' : 'Show'}</span>
              </button>
              {showGuide && (
                <ol className="list-decimal list-inside space-y-2 text-xs text-[#3E3932] leading-relaxed pt-1">
                  <li>Sign in to <strong>myaccount.google.com</strong> with your business Gmail account.</li>
                  <li>Open <strong>Security</strong> and turn on <strong>2-Step Verification</strong> (required by Google).</li>
                  <li>Search for <strong>App passwords</strong> in your Google Account search bar.</li>
                  <li>Create an app name such as <strong>Mrida Living India</strong> and click <strong>Create</strong>.</li>
                  <li>Copy the 16-character password Google generates and paste it into the <strong>Gmail App Password</strong> field here.</li>
                </ol>
              )}
              <p className="text-[11px] text-[#6B645A]">
                No Google Cloud project or Gmail API key is needed. Never enter your regular Gmail account password.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NOTIFICATION PREFERENCES */}
      {activeTab === 'preferences' && settings && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="bg-white border border-[#E5D9C3] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-serif-luxury text-xl text-[#252E17]">Customer Enquiry Alerts (Merchant)</h2>
              <p className="text-xs text-[#6B645A]">
                Sent to <strong>{settings.recipient_email}</strong> with the customer&apos;s validated email as Reply-To.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { key: 'notify_wedding_enquiries', label: 'Wedding Bulk Enquiries', desc: 'Includes guest count, budget per hamper, estimated total & personalisation.' },
                { key: 'notify_corporate_enquiries', label: 'Corporate Bulk Enquiries', desc: 'Includes company name, quantity, budget, logo & packaging details.' },
                { key: 'notify_event_hospitality_enquiries', label: 'Event & Hospitality Enquiries (Future)', desc: 'Automatically ready when the third gifting segment is published.' },
                { key: 'notify_contact_enquiries', label: 'General Contact Enquiries', desc: 'Messages submitted from the public Contact page.' },
                { key: 'notify_customer_feedback', label: 'Customer Feedback Alerts', desc: 'Instant email alert whenever a customer submits feedback on /feedback/.' },
              ].map((item) => (
                <label key={item.key} className="flex items-start gap-3 p-3.5 rounded-xl border border-[#EDE2D2] hover:border-[#C6A46B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((settings as any)[item.key])}
                    onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                    className="mt-0.5 accent-[#39451F] w-4 h-4"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-[#252E17]">{item.label}</span>
                    <span className="block text-[11px] text-[#6B645A] mt-0.5">{item.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5D9C3] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-serif-luxury text-xl text-[#252E17]">Merchant Order &amp; Inventory Alerts</h2>
              <p className="text-xs text-[#6B645A]">Optional internal notifications (disabled by default).</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { key: 'notify_merchant_new_order', label: 'New Customer Orders', desc: 'Alert when a guest places a storefront order.' },
                { key: 'notify_merchant_utr_submitted', label: 'UTR Payment Submissions', desc: 'Alert when a customer submits a UPI UTR for verification.' },
                { key: 'notify_merchant_low_stock', label: 'Low Stock Alerts', desc: 'Daily alert when a product hits its low-stock threshold.' },
              ].map((item) => (
                <label key={item.key} className="flex items-start gap-3 p-3.5 rounded-xl border border-[#EDE2D2] hover:border-[#C6A46B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((settings as any)[item.key])}
                    onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                    className="mt-0.5 accent-[#39451F] w-4 h-4"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-[#252E17]">{item.label}</span>
                    <span className="block text-[11px] text-[#6B645A] mt-0.5">{item.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5D9C3] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-serif-luxury text-xl text-[#252E17]">Customer-Facing Order &amp; Shipping Emails</h2>
              <p className="text-xs text-[#6B645A]">
                Sent directly to customers (separate from merchant alerts; all disabled by default).
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { key: 'notify_customer_order_confirmed', label: 'Order Confirmation', desc: 'Sent when an order is confirmed.' },
                { key: 'notify_customer_payment_verified', label: 'Payment Verified', desc: 'Sent when staff approve a UPI bank transfer.' },
                { key: 'notify_customer_payment_rejected', label: 'Payment Rejected', desc: 'Notifies customer to re-check their UPI reference.' },
                { key: 'notify_customer_shipment_dispatched', label: 'Shipment Dispatched', desc: 'Sent with courier & tracking number when shipped.' },
                { key: 'notify_customer_tracking_updated', label: 'Tracking Updates', desc: 'Sent when tracking details or transit status change.' },
                { key: 'notify_customer_order_delivered', label: 'Order Delivered', desc: 'Confirmation when order is marked delivered.' },
              ].map((item) => (
                <label key={item.key} className="flex items-start gap-3 p-3.5 rounded-xl border border-[#EDE2D2] hover:border-[#C6A46B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((settings as any)[item.key])}
                    onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                    className="mt-0.5 accent-[#39451F] w-4 h-4"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-[#252E17]">{item.label}</span>
                    <span className="block text-[11px] text-[#6B645A] mt-0.5">{item.desc}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#39451F] hover:bg-[#252E17] disabled:opacity-60 text-[#FAF6ED] px-6 py-2.5 text-xs font-medium uppercase tracking-wider inline-flex items-center gap-2 transition"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Notification Preferences
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: EMAIL DELIVERY LOGS */}
      {activeTab === 'logs' && (
        <div className="bg-white border border-[#E5D9C3] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-[#FAF6ED] border border-[#E5D9C3]">Total: <strong>{logCounts.total}</strong></span>
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">Sent: <strong>{logCounts.sent}</strong></span>
              <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800">Pending: <strong>{logCounts.pending}</strong></span>
              <span className="px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700">Failed: <strong>{logCounts.failed}</strong></span>
            </div>
            <button
              type="button"
              onClick={loadLogs}
              className="inline-flex items-center gap-1.5 text-xs text-[#39451F] hover:underline"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
              placeholder="Search reference (WED-00001, MLI-...) or email"
              className="rounded-lg border border-[#E2D6C1] px-3 py-2 text-xs"
            />
            <select
              value={logStatusFilter}
              onChange={(e) => setLogStatusFilter(e.target.value)}
              className="rounded-lg border border-[#E2D6C1] px-3 py-2 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              <option value="SENT">Sent</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </select>
            <select
              value={logTypeFilter}
              onChange={(e) => setLogTypeFilter(e.target.value)}
              className="rounded-lg border border-[#E2D6C1] px-3 py-2 text-xs bg-white"
            >
              <option value="">All Notification Types</option>
              <option value="WEDDING_ENQUIRY">Wedding Bulk Enquiry</option>
              <option value="CORPORATE_ENQUIRY">Corporate Bulk Enquiry</option>
              <option value="EVENT_HOSPITALITY_ENQUIRY">Event &amp; Hospitality Enquiry</option>
              <option value="CONTACT_ENQUIRY">Contact Enquiry</option>
              <option value="CUSTOMER_FEEDBACK">Customer Feedback</option>
              <option value="MERCHANT_NEW_ORDER">Merchant · New Order</option>
              <option value="MERCHANT_UTR_SUBMITTED">Merchant · UTR Submitted</option>
              <option value="CUSTOMER_ORDER_CONFIRMED">Customer · Order Confirmed</option>
              <option value="CUSTOMER_PAYMENT_VERIFIED">Customer · Payment Verified</option>
              <option value="CUSTOMER_SHIPMENT_DISPATCHED">Customer · Shipment Dispatched</option>
              <option value="TEST_EMAIL">Admin Test Email</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#EDE2D2] text-[10px] uppercase tracking-wider text-[#6B645A]">
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Recipient</th>
                  <th className="py-2.5 pr-3">Reference</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Attempts</th>
                  <th className="py-2.5 pr-3">Last Attempted</th>
                  <th className="py-2.5 pr-3">Details</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3ECE0]">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-[#6B645A]">
                      No email notification records match your filters yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FAF6ED]/60">
                      <td className="py-3 pr-3 font-medium text-[#252E17]">
                        {row.notification_type_label}
                        <span className="block text-[10px] text-[#9A7B46]">{row.audience}</span>
                      </td>
                      <td className="py-3 pr-3 text-[#3E3932]">{row.recipient_email}</td>
                      <td className="py-3 pr-3 font-mono text-[11px] text-[#39451F]">{row.reference_code || '—'}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            row.status === 'SENT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : row.status === 'FAILED'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {row.status_label}
                        </span>
                      </td>
                      <td className="py-3 pr-3">{row.attempt_count}</td>
                      <td className="py-3 pr-3 text-[#6B645A]">
                        {row.last_attempted_at ? new Date(row.last_attempted_at).toLocaleString() : '—'}
                      </td>
                      <td className="py-3 pr-3 max-w-xs truncate text-[#6B645A]" title={row.sanitized_error || row.subject}>
                        {row.sanitized_error || 'Delivered'}
                      </td>
                      <td className="py-3 text-right">
                        {row.can_retry ? (
                          <button
                            type="button"
                            disabled={retryingId === row.id}
                            onClick={() => handleRetryLog(row.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#39451F] hover:text-[#FAF6ED] text-[11px] font-medium transition"
                          >
                            {retryingId === row.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                            Retry
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#9A9287]">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
