interface LotusLogoProps {
  className?: string
  light?: boolean
  showWordmark?: boolean
  /** Display full "Mrida Living India" on a single line (used on Homepage / legal / invoices). */
  fullName?: boolean
  showTagline?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function LotusLogo({
  className = '',
  light = false,
  showWordmark = true,
  fullName = false,
  showTagline = false,
  size = 'md',
}: LotusLogoProps) {
  const markSizeClass =
    size === 'sm'
      ? 'h-6 w-auto'
      : size === 'lg'
        ? 'h-10 sm:h-11 w-auto'
        : 'h-7 sm:h-8 w-auto'

  const wordmarkSizeClass = fullName
    ? 'text-[13px] sm:text-base lg:text-[15px] xl:text-xl tracking-[0.06em] sm:tracking-[0.09em] xl:tracking-[0.12em]'
    : 'text-base sm:text-xl tracking-[0.12em]'

  return (
    <div className={`inline-flex items-center gap-2 sm:gap-2.5 select-none min-w-0 ${className}`}>
      <img
        src="/images/brand/mrida-lotus-mark.webp"
        alt="Mrida Living Golden Lotus"
        width={474}
        height={298}
        className={`${markSizeClass} shrink-0 object-contain drop-shadow-[0_1px_1px_rgba(37,46,23,0.12)]`}
        onError={(e) => {
          const el = e.currentTarget
          if (!el.dataset.fallbackApplied) {
            el.dataset.fallbackApplied = '1'
            el.src = '/images/brand/mrida-lotus-mark.png'
          }
        }}
      />
      {showWordmark && (
        <div className="leading-tight min-w-0">
          <span
            className={`block font-serif-luxury ${wordmarkSizeClass} uppercase font-semibold whitespace-nowrap`}
            style={{ color: light ? '#FAF6ED' : 'var(--color-olive)' }}
          >
            {fullName ? 'Mrida Living India' : 'Mrida Living'}
          </span>
          {showTagline && (
            <span
              className="block text-[9.5px] sm:text-[10px] tracking-[0.16em] uppercase whitespace-nowrap"
              style={{ color: light ? '#E6D0A2' : 'var(--color-gold)' }}
            >
              Your Vision, Beautifully Curated.
            </span>
          )}
        </div>
      )}
    </div>
  )
}
