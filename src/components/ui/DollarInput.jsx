'use client'

const formatWithCommas = (num) => num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')

/**
 * Whole-dollar input. Shows thousands separators, reports a number (or '')
 * to the parent, and clamps to [min, max].
 */
export default function DollarInput({
  id,
  value = '',
  onChange,
  placeholder = '0',
  min = 0,
  max,
  className = '',
  showCommas = true,
  autoFocus = false,
  // The default sizing (up to text-3xl) is meant for a single full-width
  // "hero" money field. Dropped into a narrow grid cell (e.g. one of
  // several expense-category boxes per row), that size is wider than the
  // column can hold — CSS Grid items default to min-width:auto, so rather
  // than shrinking, the oversized content forces the whole grid (and the
  // card around it) wider than its container. `compact` gives a smaller,
  // grid-friendly variant instead of fighting the grid with min-w-0 alone.
  compact = false,
}) {
  const digits = String(value).replace(/[^\d]/g, '')
  const displayValue = digits && showCommas ? formatWithCommas(digits) : digits

  const handleChange = (e) => {
    const raw = e.target.value.replace(/[^\d]/g, '')
    if (raw === '') return onChange('')

    let num = parseInt(raw, 10)
    if (min !== undefined && num < min) num = min
    if (max !== undefined && num > max) num = max
    onChange(num)
  }

  const textSize = compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl md:text-3xl'

  return (
    <div
      className={`flex items-center gap-2 rounded-lg border border-primary-300 bg-onboarding-field ${compact ? 'p-3' : 'p-4'} focus-within:border-accent-green-600 transition-colors ${className}`}
    >
      <span className={`${textSize} font-medium text-primary-600`}>$</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className={`flex-1 min-w-0 bg-transparent font-semibold tabular-nums text-primary-900 outline-none ${textSize}`}
      />
    </div>
  )
}
