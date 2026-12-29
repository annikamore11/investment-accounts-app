export const craneUrl = 'https://cranedata.com/resources/funds/SPAXX/'
export const fidelityUrl = 'https://www.fidelity.com/investing/cash-management'
export const sweepUrl = 'https://digital.fidelity.com/prgw/digital/fdic-interest-rate/fcma'
export const sweepRatesUrl = 'https://digital.fidelity.com/prgw/digital/fdic-interest-rate/api/rates/M'
export const rateSonarUrl = 'https://usrates.ratesonar.com/api/v1/rates.json?family=savings&limit=30'

// Reject undated, future and old quotes. Allow time for weekend/holiday updates.
function recent(date, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const day = Date.parse(date)
  return day <= now && now - day < 8 * 86400000 && new Date(day).toISOString().startsWith(date)
}

const validRate = value => /^\d{1,2}(?:\.\d+)?$/.test(String(value))

// Fidelity's Cash Management feed also includes money market funds. Only
// the FDIC tiers' yieldRate corresponds to APY on the deposit rate table.
export function cashManagementSweep(data, now = Date.now()) {
  const tiers = data?.coreCashRates?.fdicTiers
  if (!Array.isArray(tiers) || tiers.length !== 2) return null
  const lower = tiers.find(t => t?.tier === 1)
  const upper = tiers.find(t => t?.tier === 2)
  if (lower?.balanceRange !== '$0.00 - $99,999.99' || upper?.balanceRange !== '$100,000.00 - AND ABOVE'
    || !validRate(lower.yieldRate) || !validRate(upper.yieldRate)
    || lower.effectiveDate !== upper.effectiveDate || !recent(lower.effectiveDate, now)) return null
  return { date: lower.effectiveDate, apy: Number(lower.yieldRate), upperApy: Number(upper.yieldRate) }
}

export function sweepApy(quote, balanceCents) {
  if (!quote) return null
  if (quote.apy === quote.upperApy) return quote.apy
  if (!Number.isSafeInteger(balanceCents) || balanceCents < 0) return null
  return balanceCents >= 10000000 ? quote.upperApy : quote.apy
}

export function annualEarningsCents(balanceCents, percent) {
  if (!Number.isSafeInteger(balanceCents) || balanceCents <= 0 || !validRate(percent)) return null
  return Math.round(balanceCents * Number(percent) / 100)
}

// The SPAXX 7-day yield is annualized. Reinvest the estimated monthly
// dividend before adding that month's deposit, rounding only at year end.
export function spaxxYear(balanceCents, monthlyCents, percent) {
  if (!Number.isSafeInteger(balanceCents) || balanceCents < 0 || !validRate(percent)
    || !Number.isSafeInteger(monthlyCents) || monthlyCents < 0 || !(balanceCents || monthlyCents)) return null
  const monthlyRate = Number(percent) / 1200
  const deposits = monthlyCents * 12
  let newSavings = 0
  for (let month = 0; month < 12; month++) {
    newSavings = newSavings * (1 + monthlyRate) + monthlyCents
  }
  const depositEarnings = newSavings - deposits
  const earnings = Math.round(balanceCents * ((1 + monthlyRate) ** 12 - 1) + depositEarnings)
  const endingBalance = balanceCents + deposits + earnings
  if (!Number.isSafeInteger(endingBalance)) return null
  return { deposits, depositEarnings: Math.round(depositEarnings), earnings, endingBalance }
}

export function savingsExamples(data, now = Date.now()) {
  if (data?.market !== 'US' || data.family !== 'savings' || !Array.isArray(data.offers)) return []
  const banks = new Map()
  for (const offer of [...data.offers].sort((a, b) => Number(b?.rate) - Number(a?.rate))) {
    const conditions = offer?.conditions ?? {}
    // A headline rate for just the first $500, a promotional tier or a
    // membership account isn't a useful example for a whole emergency fund.
    if (!offer?.institution || !offer.product || offer.family !== 'savings' || offer.currency !== 'USD'
      || offer.basis !== 'APY' || offer.status !== 'ok' || offer.listingStatus !== 'active'
      || offer.quoteKind !== 'complete' || offer.restricted !== false || offer.variant
      || offer.maxBalance != null || offer.minBalance > 0 || offer.termMonths || offer.termDays
      || /credit union|\bFCU\b|business|youth|student|promo|bonus|\bIRA\b|kids/i.test(offer.institution + ' ' + offer.product)
      || Object.keys(conditions).some(key => !['minimumDeposit', 'rate_nominal', 'pageDate', 'audience'].includes(key))
      || (conditions.audience && conditions.audience !== 'personal')
      || !validRate(offer.rate) || !recent(offer.recorded, now)
      || !URL.canParse(offer.sourceUrl) || new URL(offer.sourceUrl).protocol !== 'https:') continue
    if (!banks.has(offer.institution)) banks.set(offer.institution, {
      bank: offer.institution, product: offer.product, apy: Number(offer.rate), date: offer.recorded,
      minimum: conditions.minimumDeposit ?? null, url: offer.sourceUrl,
    })
    if (banks.size === 3) break
  }
  return [...banks.values()]
}

function quote(source, url, rate, date, now) {
  const parsed = Date.parse(date + ' UTC')
  if (!validRate(rate) || !Number.isFinite(parsed)) return null
  const asOf = new Date(parsed).toISOString().slice(0, 10)
  return recent(asOf, now) ? { source, url, yield: Number(rate), date: asOf } : null
}

export function craneQuote(html, now = Date.now()) {
  // Crane's site-wide header shows the Crane 100 index, even when the
  // fund-specific yield is unavailable. Only read the named SPAXX cell.
  const date = html.match(/Fund Detail:\s*Fidelity Government Money Market\s*<span[^>]*>\s*\(as of ([A-Za-z]+ \d{1,2}, \d{4})\)/i)?.[1]
  const rate = html.match(/<td[^>]*>\s*7-Day Yield\s*<\/td>\s*<td[^>]*>\s*([\d.]+)\s*%?\s*<\/td>/i)?.[1]
  return quote('Crane Data', craneUrl, rate, date, now)
}

export function fidelityQuote(html, now = Date.now()) {
  const text = html.replace(/<[^>]*>/g, ' ').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ')
  const match = text.match(/([\d.]+)%[^%]{0,140}\(7-day yield for SPAXX\s*, as of ([A-Za-z]{3})-(\d{1,2})-(\d{4})/i)
  return match ? quote('Fidelity', fidelityUrl, match[1], match.slice(2).join(' '), now) : null
}
