interface LotusLogoProps {
  className?: string
  light?: boolean
  showWordmark?: boolean
}

export function LotusLogo({ className = '', light = false, showWordmark = true }: LotusLogoProps) {
  const stroke = light ? '#FAF6ED' : '#39451F'
  const gold = '#C6A46B'
  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg width="36" height="36" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="30" stroke={gold} strokeWidth="1.2" opacity="0.6" />
        <path d="M32 13C26.5 23 26.5 35 32 45C37.5 35 37.5 23 32 13Z" stroke={stroke} strokeWidth="1.8" />
        <path d="M32 45C22.5 40 17 31.5 15 22C23.5 25 29 33.5 32 45Z" stroke={gold} strokeWidth="1.6" />
        <path d="M32 45C41.5 40 47 31.5 49 22C40.5 25 35 33.5 32 45Z" stroke={gold} strokeWidth="1.6" />
        <path d="M18 47.5C24.5 50.5 39.5 50.5 46 47.5" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {showWordmark && (
        <div className="leading-tight">
          <span
            className="block font-serif-luxury text-xl tracking-[0.14em] uppercase font-semibold"
            style={{ color: light ? '#FAF6ED' : 'var(--color-olive)' }}
          >
            Mrida Living
          </span>
          <span
            className="block text-[10px] tracking-[0.28em] uppercase"
            style={{ color: light ? '#C6A46B' : 'var(--color-gold)' }}
          >
            India · Bengaluru
          </span>
        </div>
      )}
    </div>
  )
}
