import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

export function IntroLoader() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return false
    return !sessionStorage.getItem('mrida-intro-seen')
  })

  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => {
      setVisible(false)
      sessionStorage.setItem('mrida-intro-seen', '1')
    }, 1150)
    return () => clearTimeout(timer)
  }, [visible])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center"
          style={{ backgroundColor: '#252E17' }}
          aria-label="Loading Mrida Living India"
        >
          <motion.svg
            width="76"
            height="76"
            viewBox="0 0 64 64"
            fill="none"
            initial={{ scale: 0.82, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <circle cx="32" cy="32" r="30" stroke="#C6A46B" strokeWidth="1" opacity="0.5" />
            <motion.path
              d="M32 13C26.5 23 26.5 35 32 45C37.5 35 37.5 23 32 13Z"
              stroke="#FAF6ED"
              strokeWidth="1.7"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75 }}
            />
            <motion.path
              d="M32 45C22.5 40 17 31.5 15 22C23.5 25 29 33.5 32 45Z"
              stroke="#C6A46B"
              strokeWidth="1.6"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75, delay: 0.12 }}
            />
            <motion.path
              d="M32 45C41.5 40 47 31.5 49 22C40.5 25 35 33.5 32 45Z"
              stroke="#C6A46B"
              strokeWidth="1.6"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75, delay: 0.12 }}
            />
          </motion.svg>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.5 }}
            className="mt-5 font-serif-luxury text-2xl tracking-[0.24em] uppercase text-[#FAF6ED]"
          >
            Mrida Living India
          </motion.p>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.8 }}
            transition={{ delay: 0.45, duration: 0.4 }}
            className="mt-1.5 text-xs tracking-[0.22em] uppercase text-[#C6A46B]"
          >
            Your Vision, Beautifully Curated.
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
