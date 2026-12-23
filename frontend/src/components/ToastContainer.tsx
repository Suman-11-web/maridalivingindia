import { create } from 'zustand'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertCircle, X } from 'lucide-react'

const TOAST_DURATION_MS = 3200

interface ToastItem {
  id: string
  message: string
  type: 'success' | 'error'
}

interface ToastStore {
  toasts: ToastItem[]
  push: (message: string, type?: 'success' | 'error') => void
  dismiss: (id: string) => void
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
    }, TOAST_DURATION_MS)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore()
  return (
    <div className="pointer-events-none fixed bottom-24 right-4 sm:right-6 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] sm:w-auto">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, x: 28, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className={`pointer-events-auto relative overflow-hidden px-4 py-3.5 rounded-2xl shadow-[0_18px_40px_-14px_rgba(27,34,16,0.45)] border backdrop-blur-md flex items-center gap-2.5 text-xs ${
              t.type === 'error'
                ? 'bg-red-50/95 border-red-200 text-red-900'
                : 'bg-[#252E17]/95 border-[#C6A46B]/55 text-[#FAF6ED]'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#E6D0A2]" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
              className="p-0.5 rounded-full hover:bg-white/10 transition"
            >
              <X className="w-3.5 h-3.5 opacity-75" />
            </button>
            {/* Shrinking Luxury Gold Progress Bar */}
            <motion.span
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: TOAST_DURATION_MS / 1000, ease: 'linear' }}
              className={`absolute bottom-0 left-0 right-0 h-[2px] origin-left ${
                t.type === 'error' ? 'bg-red-400' : 'bg-gradient-to-r from-[#C6A46B] to-[#E6D0A2]'
              }`}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
