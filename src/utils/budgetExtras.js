import { parseBalanceCents } from '@/utils/moneyInput'

const occurrences = { yearly: 1, semiannual: 2, quarterly: 4, monthly: 12, semimonthly: 24, biweekly: 26, weekly: 52 }

function yearlyCents({ amount, frequency }) {
  const count = occurrences[frequency]
  const cents = parseBalanceCents(String(amount))
  const annual = cents * count
  return Number.isSafeInteger(annual) && annual > 0 ? annual : 0
}

export function validExtras(rows) {
  return rows.every(row => row.label.trim() && yearlyCents(row) > 0)
}

// Combine annual amounts first so small rounding differences don't accumulate.
export function monthlyExtraCents(rows) {
  const annual = (rows ?? []).reduce((sum, row) => sum + yearlyCents(row), 0)
  return Math.round(annual / 12)
}

export function paydayCheck(cushionCents, spendingCents, balanceCents) {
  const keep = cushionCents + spendingCents
  return { keep, remaining: balanceCents == null ? null : balanceCents - keep }
}
