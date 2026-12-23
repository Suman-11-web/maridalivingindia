import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Gift, Minus, Plus, Sparkles } from 'lucide-react'
import { apiRequest, formatINR } from '../services/api'
import type { GiftPackaging, HamperBoxSize, HamperComponent } from '../types'
import { useCartStore } from '../stores/cartStore'
import { useToastStore } from '../components/ToastContainer'
import { GoldSparkleBurst, triggerHaptic } from '../components/LuxuryUI'
import { CalligraphyNotePreview, RibbonSwatchPreview } from '../components/EpicLuxuryUI'
import { buildBreadcrumbJsonLd, usePageSEO } from '../hooks/useSiteSettings'

interface BuilderOptions {
  boxes: HamperBoxSize[]
  components: HamperComponent[]
  packaging: GiftPackaging[]
  component_categories: { code: string; label: string }[]
  ribbon_colors: string[]
  wrapping_styles: string[]
}

const STEPS = [
  '1. Occasion',
  '2. Hamper Box',
  '3. Curate Items',
  '4. Ribbons & Wrap',
  '5. Gift Message',
  '6. Review',
  '7. Add & Checkout',
]

const OCCASION_CHOICES = [
  'Wedding & Trousseau',
  'Bridesmaid Proposal',
  'Corporate Gifting',
  'Diwali & Festive',
  'Birthday & Anniversary',
  'Housewarming / Baby Shower',
]

export function HamperBuilderPage() {
  usePageSEO(
    'Build Your Own Customized Gift Hamper',
    'Design a customized gift hamper online with Mrida Living India in Bengaluru. Choose your keepsake box, artisanal candles, gourmet treats, ribbon palette, and personalized gift note.',
    {
      canonicalPath: '/build-your-hamper',
      ogImage: '/images/build-your-own-hamper.webp',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Build Your Own Hamper', path: '/build-your-hamper' },
          ]),
        ],
      },
    }
  )
  const navigate = useNavigate()
  const addItem = useCartStore((s) => s.addItem)
  const pushToast = useToastStore((s) => s.push)

  const { data: options, isLoading } = useQuery<BuilderOptions>({
    queryKey: ['hamper-options'],
    queryFn: () => apiRequest('/hampers/options/'),
  })

  const savedDraft = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('mrida-hamper-draft-v1') || 'null')
    } catch {
      return null
    }
  }, [])

  const [step, setStep] = useState(0)
  const [occasion, setOccasion] = useState<string>(savedDraft?.occasion || OCCASION_CHOICES[0])
  const [boxId, setBoxId] = useState<number | null>(savedDraft?.boxId ?? null)
  const [selectedMap, setSelectedMap] = useState<Record<number, number>>(savedDraft?.selectedMap || {})
  const [activeCat, setActiveCat] = useState<string>('ALL')
  const [packagingId, setPackagingId] = useState<number | undefined>(savedDraft?.packagingId)
  const [ribbonColor, setRibbonColor] = useState<string>(savedDraft?.ribbonColor || 'Champagne Gold Satin')
  const [wrappingStyle, setWrappingStyle] = useState<string>(savedDraft?.wrappingStyle || 'Signature Olive Linen')
  const [recipientName, setRecipientName] = useState<string>(savedDraft?.recipientName || '')
  const [giftMessage, setGiftMessage] = useState<string>(savedDraft?.giftMessage || '')

  useEffect(() => {
    try {
      localStorage.setItem(
        'mrida-hamper-draft-v1',
        JSON.stringify({ occasion, boxId, selectedMap, packagingId, ribbonColor, wrappingStyle, recipientName, giftMessage })
      )
    } catch {}
  }, [occasion, boxId, selectedMap, packagingId, ribbonColor, wrappingStyle, recipientName, giftMessage])

  const [serverQuote, setServerQuote] = useState<any>(null)
  const [quoteError, setQuoteError] = useState('')
  const [validating, setValidating] = useState(false)

  const selectedBox = useMemo(
    () => options?.boxes.find((b) => b.id === boxId) || options?.boxes[1] || options?.boxes[0],
    [options, boxId]
  )
  const selectedPkg = useMemo(
    () => options?.packaging.find((p) => p.id === packagingId) || options?.packaging[0],
    [options, packagingId]
  )

  const selectedItemsList = useMemo(() => {
    if (!options) return []
    return Object.entries(selectedMap)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const comp = options.components.find((c) => c.id === Number(id))
        return comp ? { comp, qty } : null
      })
      .filter(Boolean) as { comp: HamperComponent; qty: number }[]
  }, [options, selectedMap])

  const totalItemCount = selectedItemsList.reduce((s, x) => s + x.qty, 0)
  const estimatedTotal =
    (selectedBox ? parseFloat(selectedBox.base_price) : 0) +
    (selectedPkg ? parseFloat(selectedPkg.price) : 0) +
    selectedItemsList.reduce((s, x) => s + parseFloat(x.comp.price) * x.qty, 0)

  const updateCompQty = (comp: HamperComponent, delta: number) => {
    setSelectedMap((prev) => {
      const curr = prev[comp.id] || 0
      const next = Math.max(0, Math.min(comp.max_per_hamper, comp.stock_quantity, curr + delta))
      if (delta > 0 && selectedBox && totalItemCount >= selectedBox.max_items) return prev
      return { ...prev, [comp.id]: next }
    })
  }

  const runServerValidation = async () => {
    if (!selectedBox) return
    setValidating(true)
    setQuoteError('')
    try {
      const res = await apiRequest('/hampers/validate/', {
        method: 'POST',
        body: JSON.stringify({
          box_size_id: selectedBox.id,
          packaging_id: selectedPkg?.id,
          ribbon_color: ribbonColor,
          wrapping_style: wrappingStyle,
          recipient_name: recipientName,
          gift_message: `[${occasion}] ${giftMessage}`.trim(),
          items: selectedItemsList.map((x) => ({ component_id: x.comp.id, quantity: x.qty })),
        }),
      })
      setServerQuote(res)
      setStep(6)
    } catch (err: any) {
      setQuoteError(err.message)
    } finally {
      setValidating(false)
    }
  }

  const handleAddHamperToCart = (goCheckout: boolean) => {
    if (!selectedBox || !serverQuote) return
    addItem({
      item_type: 'CUSTOM_HAMPER',
      title: `Bespoke ${selectedBox.name} (${occasion})`,
      unit_price: parseFloat(serverQuote.total_price),
      packaging_price: 0,
      packaging_label: selectedPkg?.name || wrappingStyle,
      gift_message: giftMessage,
      quantity: 1,
      image_url: selectedBox.image_url || '/images/backgrounds/hamper-builder-flatlay.webp',
      hamper: {
        box_size_id: selectedBox.id,
        box_name: selectedBox.name,
        packaging_id: selectedPkg?.id,
        ribbon_color: ribbonColor,
        wrapping_style: wrappingStyle,
        recipient_name: recipientName,
        gift_message: `[${occasion}] ${giftMessage}`.trim(),
        items: selectedItemsList.map((x) => ({
          component_id: x.comp.id,
          name: x.comp.name,
          unit_price: parseFloat(x.comp.price),
          quantity: x.qty,
        })),
      },
    })
    try {
      localStorage.removeItem('mrida-hamper-draft-v1')
    } catch {}
    pushToast('Custom hamper added to your bag')
    navigate(goCheckout ? '/checkout' : '/cart')
  }

  if (isLoading || !options) {
    return <div className="luxury-container py-20 text-center text-sm text-[#6B645A]">Loading Bespoke Hamper Studio...</div>
  }

  const filteredComponents =
    activeCat === 'ALL'
      ? options.components
      : options.components.filter((c) => c.component_category === activeCat)

  return (
    <div className="pb-24 lg:pb-0">
      <section className="relative overflow-hidden luxury-grain luxury-ambient-glow bg-gradient-to-b from-[#F5EFE2] via-[#FAF6ED] to-[#FAF6ED] border-b border-[#E8DFCE] py-12">
        <div className="luxury-container relative z-10 text-center">
          <p className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.26em] uppercase text-[#C6A46B] font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Bespoke Curation Studio
          </p>
          <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-1.5">Build Your Own Hamper</h1>
          <p className="text-sm text-[#6B645A] mt-2">Create a personalised gift hamper, your way.</p>

          <div className="mt-6 max-w-3xl mx-auto">
            <div className="h-1.5 w-full rounded-full bg-[#E8DFCE] overflow-hidden mb-5">
              <motion.div
                initial={false}
                animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-[#39451F] to-[#C6A46B]"
              />
            </div>
            <div className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x gap-2 pb-1 sm:flex-wrap sm:justify-center">
              {STEPS.map((label, idx) => (
                <button
                  key={label}
                  onClick={() => idx < 6 && setStep(idx)}
                  className={`snap-center shrink-0 rounded-full px-4 py-2 text-xs font-medium border transition ${
                    step === idx
                      ? 'bg-[#39451F] text-[#FAF6ED] border-[#39451F] shadow-xs'
                      : step > idx
                      ? 'bg-white border-[#C6A46B] text-[#252E17] hover:bg-[#FAF6ED]'
                      : 'bg-white/60 border-[#E8DFCE] text-[#929D79]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="luxury-container py-10 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2">
          {quoteError && (
            <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm">{quoteError}</div>
          )}

          <AnimatePresence mode="wait">
            {/* Step 1: Occasion */}
            {step === 0 && (
              <motion.div
                key="h-step-0"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="bg-white rounded-3xl border border-[#E8DFCE] p-6 sm:p-8 shadow-[0_14px_38px_rgba(37,46,23,0.05)]"
              >
                <h2 className="font-serif-luxury text-3xl text-[#252E17] mb-5">Step 1: Select the Occasion</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {OCCASION_CHOICES.map((occ) => (
                    <motion.button
                      key={occ}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => setOccasion(occ)}
                      className={`p-4 rounded-2xl border text-left text-sm font-medium transition ${
                        occasion === occ
                          ? 'border-[#39451F] bg-[#FAF6ED] text-[#252E17] ring-1 ring-[#39451F]'
                          : 'border-[#E8DFCE] hover:border-[#C6A46B]'
                      }`}
                    >
                      {occ}
                    </motion.button>
                  ))}
                </div>
                <div className="mt-8 flex justify-end">
                  <button
                    onClick={() => setStep(1)}
                    className="btn-olive rounded-full px-7 py-3 text-xs font-medium inline-flex items-center gap-2 shadow-sm"
                  >
                    Choose Hamper Box <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 2: Box Size */}
            {step === 1 && (
              <motion.div
                key="h-step-1"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
              >
                <h2 className="font-serif-luxury text-3xl text-[#252E17] mb-5">Step 2: Choose Your Hamper Box</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {options.boxes.map((box) => {
                    const isSel = selectedBox?.id === box.id
                    return (
                      <motion.button
                        key={box.id}
                        whileHover={{ y: -3 }}
                        onClick={() => setBoxId(box.id)}
                        className={`text-left bg-white rounded-3xl border p-4 transition shadow-[0_10px_28px_rgba(37,46,23,0.04)] ${
                          isSel ? 'border-[#39451F] ring-2 ring-[#39451F]' : 'border-[#E8DFCE] hover:border-[#C6A46B]'
                        }`}
                      >
                        <img src={box.image_url} alt={box.name} className="w-full aspect-[4/3] object-cover rounded-2xl mb-3" />
                        <h3 className="font-serif-luxury text-xl text-[#252E17]">{box.name}</h3>
                        <p className="text-xs text-[#6B645A] mt-1">{box.description}</p>
                        <p className="text-[11px] text-[#929D79] mt-2">
                          {box.dimensions_label} · {box.min_items}–{box.max_items} items
                        </p>
                        <p className="text-base font-semibold text-[#39451F] mt-2">{formatINR(box.base_price)}</p>
                      </motion.button>
                    )
                  })}
                </div>
                <div className="mt-8 flex justify-between">
                  <button
                    onClick={() => setStep(0)}
                    className="rounded-full border border-[#39451F] px-6 py-2.5 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  <button
                    onClick={() => setStep(2)}
                    className="btn-olive rounded-full px-7 py-3 text-xs font-medium inline-flex items-center gap-2 shadow-sm"
                  >
                    Continue to Items <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 3: Select Products */}
            {step === 2 && (
              <motion.div
                key="h-step-2"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <h2 className="font-serif-luxury text-3xl text-[#252E17]">Step 3: Select Individual Products</h2>
                  <span className="rounded-full text-xs px-4 py-1.5 bg-[#EDE2D2] text-[#252E17] font-medium">
                    Selected: <strong>{totalItemCount}</strong> / {selectedBox?.min_items}–{selectedBox?.max_items}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 mb-5">
                  <button
                    onClick={() => setActiveCat('ALL')}
                    className={`rounded-full px-4 py-1.5 text-xs border transition ${
                      activeCat === 'ALL' ? 'bg-[#39451F] text-[#FAF6ED] border-[#39451F]' : 'bg-white border-[#E8DFCE]'
                    }`}
                  >
                    All
                  </button>
                  {options.component_categories.map((cat) => (
                    <button
                      key={cat.code}
                      onClick={() => setActiveCat(cat.code)}
                      className={`rounded-full px-4 py-1.5 text-xs border transition ${
                        activeCat === cat.code ? 'bg-[#39451F] text-[#FAF6ED] border-[#39451F]' : 'bg-white border-[#E8DFCE]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredComponents.map((comp) => {
                    const qty = selectedMap[comp.id] || 0
                    return (
                      <motion.div
                        key={comp.id}
                        whileHover={{ y: -2 }}
                        className={`bg-white rounded-2xl border p-4 flex gap-4 transition shadow-[0_8px_22px_rgba(37,46,23,0.03)] ${
                          qty > 0 ? 'border-[#39451F]/60 ring-1 ring-[#39451F]/15' : 'border-[#E8DFCE]'
                        }`}
                      >
                        <img src={comp.image_url} alt={comp.name} className="w-20 h-20 rounded-xl object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] uppercase tracking-widest text-[#929D79]">{comp.category_label}</p>
                          <h3 className="font-serif-luxury text-lg text-[#252E17] leading-snug">{comp.name}</h3>
                          <p className="text-sm font-semibold text-[#39451F] mt-1">{formatINR(comp.price)}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-[11px] text-[#6B645A]">Stock: {comp.stock_quantity}</span>
                            <div className="inline-flex items-center rounded-full border border-[#E8DFCE] overflow-hidden">
                              <button onClick={() => updateCompQty(comp, -1)} className="p-1.5 hover:bg-[#FAF6ED]">
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-3 text-xs font-semibold">{qty}</span>
                              <button onClick={() => updateCompQty(comp, 1)} className="p-1.5 bg-[#39451F] text-white">
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
                <div className="mt-8 flex justify-between">
                  <button onClick={() => setStep(1)} className="rounded-full border border-[#39451F] px-6 py-2.5 text-xs font-medium">
                    Back
                  </button>
                  <button
                    disabled={!selectedBox || totalItemCount < selectedBox.min_items}
                    onClick={() => setStep(3)}
                    className="btn-olive rounded-full px-7 py-3 text-xs font-medium disabled:opacity-40 shadow-sm"
                  >
                    Continue to Packaging
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 4: Packaging & Ribbons */}
            {step === 3 && (
              <motion.div
                key="h-step-3"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="bg-white rounded-3xl border border-[#E8DFCE] p-6 sm:p-8 space-y-6 shadow-[0_14px_38px_rgba(37,46,23,0.05)]"
              >
                <h2 className="font-serif-luxury text-3xl text-[#252E17]">Step 4: Choose Packaging & Ribbons</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {options.packaging.map((pkg) => (
                    <button
                      key={pkg.id}
                      onClick={() => setPackagingId(pkg.id)}
                      className={`p-4 rounded-2xl border text-left transition ${
                        selectedPkg?.id === pkg.id ? 'border-[#39451F] bg-[#FAF6ED] ring-1 ring-[#39451F]' : 'border-[#E8DFCE]'
                      }`}
                    >
                      <p className="font-serif-luxury text-xl text-[#252E17]">{pkg.name}</p>
                      <p className="text-xs text-[#6B645A] mt-1">{pkg.description}</p>
                      <p className="text-sm font-semibold text-[#C6A46B] mt-2">
                        {parseFloat(pkg.price) > 0 ? `+${formatINR(pkg.price)}` : 'Complimentary'}
                      </p>
                    </button>
                  ))}
                </div>
                <RibbonSwatchPreview ribbonLabel={ribbonColor} wrapLabel={wrappingStyle} />
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#6B645A] mb-2">Satin Ribbon Colour</p>
                  <div className="flex flex-wrap gap-2">
                    {options.ribbon_colors.map((r) => (
                      <button
                        key={r}
                        onClick={() => {
                          triggerHaptic(8)
                          setRibbonColor(r)
                        }}
                        className={`rounded-full px-4 py-2 text-xs border transition ${
                          ribbonColor === r ? 'bg-[#39451F] text-[#FAF6ED] border-[#39451F]' : 'bg-white border-[#E8DFCE]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#6B645A] mb-2">Wrapping Finish</p>
                  <div className="flex flex-wrap gap-2">
                    {options.wrapping_styles.map((w) => (
                      <button
                        key={w}
                        onClick={() => {
                          triggerHaptic(8)
                          setWrappingStyle(w)
                        }}
                        className={`rounded-full px-4 py-2 text-xs border transition ${
                          wrappingStyle === w ? 'bg-[#39451F] text-[#FAF6ED] border-[#39451F]' : 'bg-white border-[#E8DFCE]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-between pt-2">
                  <button onClick={() => setStep(2)} className="rounded-full border border-[#39451F] px-6 py-2.5 text-xs font-medium">
                    Back
                  </button>
                  <button onClick={() => setStep(4)} className="btn-olive rounded-full px-7 py-3 text-xs font-medium shadow-sm">
                    Add Personal Note
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 5: Message */}
            {step === 4 && (
              <motion.div
                key="h-step-4"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="bg-white rounded-3xl border border-[#E8DFCE] p-6 sm:p-8 space-y-5 shadow-[0_14px_38px_rgba(37,46,23,0.05)]"
              >
                <h2 className="font-serif-luxury text-3xl text-[#252E17]">Step 5: Personalised Gift Message</h2>
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Recipient Name (e.g., Meera & Karthik)"
                  className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/45 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F]"
                />
                <textarea
                  rows={4}
                  maxLength={400}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="Write your message for our botanical calligraphy card..."
                  className="w-full rounded-xl border border-[#E8DFCE] bg-[#FAF6ED]/45 px-4 py-3 text-sm focus:bg-white focus:outline-none focus:border-[#39451F]"
                />
                <CalligraphyNotePreview
                  recipient={recipientName}
                  message={giftMessage}
                  occasion={occasion}
                />
                <div className="flex justify-between">
                  <button onClick={() => setStep(3)} className="rounded-full border border-[#39451F] px-6 py-2.5 text-xs font-medium">
                    Back
                  </button>
                  <button onClick={() => setStep(5)} className="btn-olive rounded-full px-7 py-3 text-xs font-medium shadow-sm">
                    Review Hamper
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 6: Review */}
            {step === 5 && selectedBox && (
              <motion.div
                key="h-step-5"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="bg-white rounded-3xl border border-[#C6A46B]/50 p-6 sm:p-8 space-y-5 shadow-[0_14px_38px_rgba(37,46,23,0.05)]"
              >
                <div className="flex items-center gap-2 text-[#C6A46B]">
                  <Sparkles className="w-5 h-5" />
                  <span className="text-xs uppercase tracking-widest font-semibold">Step 6: Review Your Creation</span>
                </div>
                <h2 className="font-serif-luxury text-3xl text-[#252E17]">
                  {selectedBox.name} · {occasion}
                </h2>
                <p className="text-xs text-[#6B645A]">
                  Ribbon: {ribbonColor} · Wrap: {wrappingStyle} · Recipient: {recipientName || 'Not specified'}
                </p>
                <ul className="divide-y divide-[#E8DFCE] border border-[#E8DFCE] rounded-2xl overflow-hidden">
                  {selectedItemsList.map(({ comp, qty }) => (
                    <li key={comp.id} className="px-4 py-3 flex justify-between text-sm bg-[#FAF6ED]/30">
                      <span>
                        {comp.name} × {qty}
                      </span>
                      <span className="font-semibold text-[#252E17]">{formatINR(parseFloat(comp.price) * qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex justify-between pt-2">
                  <button onClick={() => setStep(4)} className="rounded-full border border-[#39451F] px-6 py-2.5 text-xs font-medium">
                    Back
                  </button>
                  <button
                    disabled={validating}
                    onClick={runServerValidation}
                    className="btn-olive rounded-full px-7 py-3 text-xs font-medium shadow-sm"
                  >
                    {validating ? 'Verifying Server Price...' : 'Verify Pricing & Continue'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 7: Add to Cart & Checkout */}
            {step === 6 && serverQuote && (
              <motion.div
                key="h-step-6"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-3xl border-2 border-[#39451F] p-6 sm:p-8 space-y-5 shadow-[0_18px_46px_rgba(37,46,23,0.08)]"
              >
                <div className="flex items-center gap-2.5 text-[#39451F]">
                  <span className="relative inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#39451F]/10">
                    <GoldSparkleBurst />
                    <Check className="w-4 h-4 relative z-10" />
                  </span>
                  <span className="text-xs uppercase tracking-widest font-semibold">Step 7: Verified & Ready</span>
                </div>
                <h2 className="font-serif-luxury text-3xl text-[#252E17]">
                  Server-Verified Total: {formatINR(serverQuote.total_price)}
                </h2>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => handleAddHamperToCart(true)}
                    className="btn-olive rounded-full px-8 py-3.5 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 shadow-md"
                  >
                    <Gift className="w-4 h-4" /> Add & Proceed to Checkout
                  </button>
                  <button
                    onClick={() => handleAddHamperToCart(false)}
                    className="rounded-full border border-[#39451F] text-[#39451F] hover:bg-[#FAF6ED] px-6 py-3.5 text-xs font-semibold uppercase tracking-wider transition"
                  >
                    Add to Bag
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Sticky Live Hamper Summary */}
        <aside className="lg:sticky lg:top-28 h-fit bg-white rounded-3xl border border-[#C6A46B]/40 p-6 space-y-4 shadow-[0_16px_40px_rgba(37,46,23,0.06)]">
          <h3 className="font-serif-luxury text-2xl text-[#252E17] border-b border-[#E8DFCE] pb-3">
            Your Hamper ({totalItemCount} items)
          </h3>
          <p className="text-xs text-[#929D79]">
            Occasion: <strong className="text-[#252E17]">{occasion}</strong>
          </p>
          {selectedBox && (
            <div className="flex justify-between text-xs">
              <span className="text-[#6B645A]">{selectedBox.name}</span>
              <span className="font-medium text-[#252E17]">{formatINR(selectedBox.base_price)}</span>
            </div>
          )}
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {selectedItemsList.length === 0 ? (
              <p className="text-xs text-[#929D79] italic">Select products to preview your hamper.</p>
            ) : (
              selectedItemsList.map(({ comp, qty }) => (
                <div key={comp.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={comp.image_url} alt={comp.name} className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[#EDE2D2]" />
                    <span className="truncate text-[#252E17]">
                      {comp.name} × {qty}
                    </span>
                  </div>
                  <span className="font-medium shrink-0">{formatINR(parseFloat(comp.price) * qty)}</span>
                </div>
              ))
            )}
          </div>
          <div className="pt-3 border-t border-[#E8DFCE] flex justify-between items-baseline">
            <span className="text-xs uppercase tracking-wider text-[#6B645A]">Total</span>
            <motion.span
              key={serverQuote ? serverQuote.total_price : estimatedTotal}
              initial={{ scale: 1.07, color: '#C6A46B' }}
              animate={{ scale: 1, color: '#39451F' }}
              transition={{ duration: 0.28 }}
              className="font-serif-luxury text-2xl font-semibold text-[#39451F]"
            >
              {formatINR(serverQuote ? serverQuote.total_price : estimatedTotal)}
            </motion.span>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF6ED]/95 backdrop-blur-md border-t border-[#C6A46B]/30 px-4 py-3 shadow-[0_-10px_28px_rgba(37,46,23,0.1)]">
        <div className="flex items-center justify-between gap-3 max-w-xl mx-auto">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[#929D79] font-medium">
              Step {step + 1}/7 · {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
            </p>
            <p className="font-serif-luxury text-xl font-semibold text-[#252E17] leading-tight">
              {formatINR(serverQuote ? serverQuote.total_price : estimatedTotal)}
            </p>
          </div>
          {step < 5 ? (
            <button
              type="button"
              disabled={step === 2 && (!selectedBox || totalItemCount < selectedBox.min_items)}
              onClick={() => setStep(step + 1)}
              className="btn-olive rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-40 shadow-sm"
            >
              Next Step <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : step === 5 ? (
            <button
              type="button"
              disabled={validating}
              onClick={runServerValidation}
              className="btn-olive rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider shadow-sm"
            >
              {validating ? 'Verifying...' : 'Verify Price'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleAddHamperToCart(true)}
              className="btn-olive rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm"
            >
              <Gift className="w-3.5 h-3.5" /> Checkout
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
