import { parseBalanceCents } from '@/utils/paycheckPlan'

export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

// Compare calendar days without letting a clock change add or remove an hour.
export function paydayWindow(today, payday, expenses) {
  const days = (Date.parse(payday) - Date.parse(today)) / 86400000
  if (!Number.isInteger(days) || days <= 0) return null
  const monthly = Number(expenses?.food || 0) + Number(expenses?.transportation || 0)
  const estimate = monthly > 0 ? Math.ceil(monthly * 12 * days / 365) : null
  return { days, estimate }
}

// A debit on payday may clear first. Only exclude it when the user knows
// their pay will be available before that particular debit.
export function paymentTiming({ date, payFirst }, payday, today) {
  if (!date) return 'missing'
  if (date < today) return 'past'
  if (date > payday || (date === payday && payFirst)) return 'after'
  return 'included'
}

export function paydayCashFlow({ payday, payments = [], spending = '', balance = '' }, today = localDay()) {
  if (!payday || payday <= today) return null
  const costs = [parseBalanceCents(spending)]
  for (const payment of payments) {
    const timing = paymentTiming(payment, payday, today)
    if (timing === 'after') continue
    if (timing !== 'included') return null
    costs.push(parseBalanceCents(payment.amount))
  }
  const checking = parseBalanceCents(balance)
  if (costs.includes(null) || (balance.trim() && checking === null)) return null
  const needed = costs.reduce((sum, amount) => sum + amount, 0)
  if (!Number.isSafeInteger(needed)) return null
  return { needed, remaining: checking === null ? null : checking - needed }
}
