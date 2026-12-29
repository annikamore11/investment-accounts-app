import { parseBalanceCents } from '@/utils/paycheckPlan'

export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

function validDay(day) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))
    && new Date(day).toISOString().slice(0, 10) === day
}

// Compare calendar days without letting a clock change add or remove an hour.
export function paydayWindow(today, payday, expenses) {
  if (!validDay(payday)) return null
  const days = (Date.parse(payday) - Date.parse(today)) / 86400000
  if (!Number.isInteger(days) || days <= 0) return null
  const monthly = Number(expenses?.food || 0) + Number(expenses?.transportation || 0)
  const estimate = monthly > 0 ? Math.ceil(monthly * 12 * days / 365) : null
  return { days, estimate }
}

// A debit on payday may clear first. Only exclude it when the user knows
// their pay will be available before that particular debit.
export function paymentTiming({ date, payFirst }, payday, today) {
  if (!validDay(date)) return 'missing'
  if (date < today) return 'past'
  if (date > payday || (date === payday && payFirst)) return 'after'
  return 'included'
}

export function checkingCents(value) {
  const text = value.trim()
  if (!text.startsWith('-')) return parseBalanceCents(text)
  const magnitude = parseBalanceCents(text.slice(1))
  return magnitude === null ? null : -magnitude
}

// The unpaid statement is already part of the current balance. Only the
// planned part of that statement plus newer activity needs cash in this plan.
export function cardBreakdown(card, payday, today = localDay()) {
  const current = parseBalanceCents(card.current ?? '')
  const statement = parseBalanceCents(card.statement ?? '')
  if (current === null || statement === null || statement > current) return null
  const newer = current - statement
  if (!statement) return { newer, payment: 0, later: newer, unpaid: 0 }
  if (!['full', 'carry'].includes(card.mode)) return null
  const planned = card.mode === 'full' ? statement : parseBalanceCents(card.amount ?? '')
  if (planned === null || planned > statement) return null
  const timing = paymentTiming(card, payday, today)
  if (timing !== 'included' && timing !== 'after') return null
  const payment = timing === 'included' ? planned : 0
  return { newer, payment, later: newer + planned - payment, unpaid: statement - planned }
}

// A cash reserve is a planning amount, not a prediction of the bank balance.
export function spendingSummary({ payday, payments = [], spending = '', balance = '', cushion = '' }, today = localDay()) {
  const period = paydayWindow(today, payday)
  if (!period) return null
  const checking = checkingCents(balance)
  const essentials = parseBalanceCents(spending)
  const buffer = cushion.trim() ? parseBalanceCents(cushion) : 0
  if (essentials === null || buffer === null || (balance.trim() && checking === null)) return null
  let bills = 0
  let cardPayments = 0
  let cardReserve = 0
  let unpaid = 0
  let carrying = false
  for (const payment of payments) {
    const card = payment.type === 'card'
    if (card) {
      if ('current' in payment || 'statement' in payment) {
        const parts = cardBreakdown(payment, payday, today)
        if (!parts) return null
        cardPayments += parts.payment
        cardReserve += parts.later
        unpaid += parts.unpaid
        carrying ||= parts.unpaid > 0
        continue
      }
      // Keep previously saved estimates readable until the next edit.
      if (!['full', 'carry'].includes(payment.mode)) return null
      const reserve = parseBalanceCents(payment.reserve ?? '')
      if (reserve === null) return null
      cardReserve += reserve
      if (payment.mode === 'full') continue
      carrying = true
    }
    const timing = paymentTiming(payment, payday, today)
    if (timing === 'after') continue
    if (timing !== 'included') return null
    const amount = parseBalanceCents(payment.amount ?? '')
    if (amount === null) return null
    if (card) cardPayments += amount
    else bills += amount
  }
  const needed = bills + cardPayments + cardReserve + essentials + buffer
  const remaining = checking === null ? null : checking - needed
  if (!Number.isSafeInteger(needed) || !Number.isSafeInteger(unpaid) || (remaining !== null && !Number.isSafeInteger(remaining))) return null
  const daily = remaining === null ? null : Math.floor(Math.max(0, remaining) / period.days)
  return { checking, bills, cardPayments, cardReserve, essentials, buffer, needed, remaining, daily, carrying, unpaid }
}

export function paydayCashFlow(draft, today) {
  const result = spendingSummary(draft, today)
  return result && { needed: result.needed, remaining: result.remaining }
}

export const checkSteps = ['Payday', 'Checking', 'Cards', 'Bills', 'Essentials', 'Cushion', 'Review']

// Reuse the same payment timing and amount rules for Next and the final estimate.
// An edit to payday can bring a previously excluded payment back into the window.
export function firstOpenCheckStep(draft, requireBalance, today = localDay()) {
  const { payday, balance = '', payments = [], spending = '', cushion = '' } = draft ?? {}
  if (!paydayWindow(today, payday)) return 'Payday'
  if ((requireBalance || balance.trim()) && checkingCents(balance) === null) return 'Checking'
  const cards = payments.filter(payment => payment.type === 'card')
  if (!cards.length && !(draft.noCards ?? draft.asOf)) return 'Cards'
  if (!spendingSummary({ payday, payments: cards, spending: '0' }, today)) return 'Cards'
  if (!spendingSummary({ payday, payments, spending: '0' }, today)) return 'Bills'
  if (parseBalanceCents(spending) === null) return 'Essentials'
  return spendingSummary({ payday, payments, spending, balance, cushion }, today) ? 'Review' : 'Cushion'
}

// Saved estimates are snapshots. Never roll yesterday's checking balance
// forward or silently remove yesterday's payments from an old estimate.
export function currentSpendingCheck(saved, today = localDay()) {
  if (!saved || saved.asOf !== today) return null
  const result = spendingSummary(saved, today)
  return result?.remaining == null ? null : result
}

export function needsCashFlowHelp(flow, confirmed, result) {
  return (!confirmed && ['shortfall', 'balanced'].includes(flow.status))
    || (result?.remaining != null && result.remaining <= 0)
}

export function checkInDraft(saved, today = localDay()) {
  if (!saved || saved.payday <= today) return null
  const refresh = saved.asOf !== today
  const legacy = (saved.payments ?? []).some(item => item.type === 'card' && 'reserve' in item)
  if (!refresh && !legacy) return saved
  return {
    ...saved, ...(refresh && { balance: '', spending: '', useEstimate: false }),
    payments: (saved.payments ?? []).map(item => {
      if (item.type !== 'card') return item
      const { reserve, ...card } = item
      if (refresh) return { ...card, current: '', statement: '', amount: '', payFirst: false }
      // Old full-pay checks stored the whole balance. No old check recorded
      // the remaining statement, so never infer it from the payment amount.
      if ('reserve' in item) return { ...card, current: card.mode === 'full' ? reserve : '', statement: '' }
      return card
    }),
  }
}

// This models replacing savings, never paying off an interest-bearing balance.
export function refillMonths(amount, monthly) {
  const target = parseBalanceCents(amount ?? '')
  const pace = parseBalanceCents(monthly ?? '')
  return target > 0 && pace > 0 ? Math.ceil(target / pace) : null
}
