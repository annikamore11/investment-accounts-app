export function parsePlanAmount(value) {
  if (!/^\d*(?:\.\d{0,2})?$/.test(value) || value === '.') return null
  const cents = Math.round(Number(value) * 100)
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null
}

// A blank balance is unknown. Keep it distinct from an explicit $0.
export function parseBalanceCents(value) {
  const text = value.trim().replace(/^\$\s*/, '')
  if (!text) return null
  const grouped = /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(text)
  return parsePlanAmount(grouped ? text.replaceAll(',', '') : text)
}
