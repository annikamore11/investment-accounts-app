// Estimating the other half of someone's pay.
//
// We need two income figures that serve different jobs: take-home drives
// the budget (leftover, affordability), gross drives retirement (a 401(k)
// or Roth IRA contribution is a percent of gross). Asking for both meant
// asking for two numbers, and whichever one someone didn't have to hand
// got guessed badly. So now one real number is asked for and the other is
// estimated here — then shown, labelled as an estimate, and left editable,
// because an estimate you can see and correct beats a question you have
// to answer before the product will talk to you.
//
// This is deliberately an *effective* rate calculation, not a marginal
// one. Someone in the 22% bracket typically pays an effective federal
// rate nearer 12%, because the lower brackets fill first; subtracting
// their bracket would overstate tax badly.

// --- 2026 federal figures -------------------------------------------
// Review these each January. Sources:
// https://www.irs.gov/newsroom/working-families-tax-cuts-individuals-and-workers
// https://www.irs.gov/taxtopics/tc751
const STANDARD_DEDUCTION_SINGLE = 16100

// Single filer, taxable income (after the standard deduction).
const FEDERAL_BRACKETS = [
  { upTo: 12400, rate: 0.10 },
  { upTo: 50400, rate: 0.12 },
  { upTo: 105700, rate: 0.22 },
  { upTo: 201775, rate: 0.24 },
  { upTo: 256225, rate: 0.32 },
  { upTo: 640600, rate: 0.35 },
  { upTo: Infinity, rate: 0.37 },
]

const SOCIAL_SECURITY_RATE = 0.062
const SOCIAL_SECURITY_WAGE_BASE = 184500
const MEDICARE_RATE = 0.0145
const ADDITIONAL_MEDICARE_RATE = 0.009
const ADDITIONAL_MEDICARE_THRESHOLD = 200000

// Someone who pays their own taxes owes both halves of FICA (that's what
// self-employment tax is), so this side of the estimate is roughly double
// an employee's. Ignoring it would overstate their take-home by about 7%
// of everything they earn.
const SELF_EMPLOYMENT_MULTIPLIER = 2

// --- State ------------------------------------------------------------
// Approximate *effective* state income tax rates for a single filer on a
// middle income — not bracket math, and not exact for anyone. State is
// the single biggest source of error in this estimate (nine states take
// nothing; Oregon and the DC area take a lot), which is why it's worth
// one dropdown. Local taxes are folded in where they're near-universal
// (Maryland's county tax); city taxes like New York City's are not.
export const STATE_EFFECTIVE_RATES = {
  AL: 4.5, AK: 0, AZ: 2.5, AR: 3.5, CA: 4.0, CO: 4.4, CT: 4.5, DE: 4.5,
  DC: 6.0, FL: 0, GA: 5.2, HI: 6.5, ID: 5.7, IL: 4.95, IN: 3.0, IA: 3.8,
  KS: 4.5, KY: 4.0, LA: 3.0, ME: 6.0, MD: 7.0, MA: 5.0, MI: 4.25, MN: 6.0,
  MS: 4.4, MO: 3.5, MT: 4.7, NE: 4.0, NV: 0, NH: 0, NJ: 2.5, NM: 3.5,
  NY: 5.5, NC: 4.25, ND: 1.5, OH: 2.8, OK: 3.5, OR: 8.0, PA: 3.07, RI: 3.5,
  SC: 3.0, SD: 0, TN: 0, TX: 0, UT: 4.55, VT: 4.0, VA: 4.8, WA: 0,
  WV: 4.0, WI: 4.5, WY: 0,
}

const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
  TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
}

export const STATE_OPTIONS = Object.keys(STATE_NAMES)
  .map((code) => ({ code, name: STATE_NAMES[code] }))
  .sort((a, b) => a.name.localeCompare(b.name))

// Used when someone would rather not say, or doesn't know. Roughly the
// middle of the table above — wrong for everybody, but wrong by less than
// assuming either extreme.
const DEFAULT_STATE_RATE = 4.0

export const getStateRate = (stateCode) =>
  stateCode && stateCode in STATE_EFFECTIVE_RATES
    ? STATE_EFFECTIVE_RATES[stateCode]
    : DEFAULT_STATE_RATE

export const isNoIncomeTaxState = (stateCode) =>
  Boolean(stateCode) && STATE_EFFECTIVE_RATES[stateCode] === 0

// --- The estimate -----------------------------------------------------

const federalTaxOn = (grossAnnual) => {
  const taxable = Math.max(0, grossAnnual - STANDARD_DEDUCTION_SINGLE)
  let tax = 0
  let floor = 0
  for (const { upTo, rate } of FEDERAL_BRACKETS) {
    if (taxable <= floor) break
    tax += (Math.min(taxable, upTo) - floor) * rate
    floor = upTo
  }
  return tax
}

const payrollTaxOn = (grossAnnual, selfEmployed) => {
  const socialSecurity = Math.min(grossAnnual, SOCIAL_SECURITY_WAGE_BASE) * SOCIAL_SECURITY_RATE
  const medicare = grossAnnual * MEDICARE_RATE
  const additional = Math.max(0, grossAnnual - ADDITIONAL_MEDICARE_THRESHOLD) * ADDITIONAL_MEDICARE_RATE
  const base = (socialSecurity + medicare) * (selfEmployed ? SELF_EMPLOYMENT_MULTIPLIER : 1)
  // The extra Medicare surcharge has no employer half, so it isn't doubled.
  return base + additional
}

// --- Payroll deductions ----------------------------------------------
// Tax is not the only thing between gross pay and the money that lands in
// an account. The other big one is a 401(k) contribution, and we ask for
// it — as a percent of gross — in the Retirement section, which runs
// *after* the Income step. So these are taken as rates and fed in later,
// which is what lets the estimate improve as the journey goes on instead
// of staying wrong (see getPayrollDeductions in budgetMath.js).
//
// The two kinds behave differently and the difference is the whole point:
//   preTaxRate  — traditional 401(k). Comes out before income tax, so it
//                 lowers the tax bill too: $300 in costs ~$240 of pay.
//   postTaxRate — Roth 401(k). Comes out after tax, so it costs the full
//                 $300 of take-home and changes no tax at all.
// Neither escapes Social Security or Medicare — payroll tax is owed on
// everything you earn, contribution included.
//
// Not modelled: health insurance, HSA/FSA, dental, life cover, union dues.
// We don't ask for them (that would be the second number we just got rid
// of), so an estimated take-home runs high for anyone who has them —
// which is why it's labelled as an estimate and stays editable.
const MAX_DEDUCTION_RATE = 90

const clampRate = (rate) => Math.min(MAX_DEDUCTION_RATE, Math.max(0, Number(rate) || 0))

const deductionRates = ({ preTaxRate = 0, postTaxRate = 0 } = {}) => {
  const preTax = clampRate(preTaxRate)
  // Together they can't take more than MAX_DEDUCTION_RATE, or the inverse
  // below has nothing to solve for.
  const postTax = Math.min(clampRate(postTaxRate), MAX_DEDUCTION_RATE - preTax)
  return { preTax, postTax }
}

// Everything the estimate takes off gross, as an annual figure.
export const estimateAnnualTax = (grossAnnual, options = {}) => {
  if (!(grossAnnual > 0)) return 0
  const { stateCode, selfEmployed = false } = options
  const { preTax } = deductionRates(options)
  // Income tax is charged on pay minus any pre-tax contribution; payroll
  // tax is charged on all of it.
  const taxable = grossAnnual * (1 - preTax / 100)
  const state = taxable * (getStateRate(stateCode) / 100)
  return federalTaxOn(taxable) + payrollTaxOn(grossAnnual, selfEmployed) + state
}

// Separately identified supplemental wages, optional flat method (IRS Pub 15,
// section 7). Apply payroll thresholds once across all wages. Traditional
// deferrals reduce income tax but don't reduce Social Security or Medicare.
export function estimateBonusTax(base, gross, pretax, options) {
  if (!(gross > 0)) return 0
  if (options.selfEmployed) {
    return estimateAnnualTax(base + gross, options) - estimateAnnualTax(base, options)
  }
  const taxable = Math.max(0, gross - pretax)
  const federal = Math.min(taxable, 1_000_000) * 0.22 + Math.max(0, taxable - 1_000_000) * 0.37
  const payroll = payrollTaxOn(base + gross, false) - payrollTaxOn(base, false)
  return federal + payroll + taxable * getStateRate(options.stateCode) / 100
}

export const estimateNetMonthly = (grossMonthly, options = {}) => {
  if (!(grossMonthly > 0)) return 0
  const grossAnnual = grossMonthly * 12
  const { preTax, postTax } = deductionRates(options)
  const deductions = grossAnnual * ((preTax + postTax) / 100)
  const net = grossAnnual - estimateAnnualTax(grossAnnual, options) - deductions
  return Math.round(Math.max(0, net) / 12)
}

// The inverse. There's no closed form once brackets, the wage base and
// the Medicare surcharge are all in play, so this bisects instead —
// 40 steps lands well inside a dollar and costs nothing at this scale.
export const estimateGrossMonthly = (netMonthly, options = {}) => {
  if (!(netMonthly > 0)) return 0
  const low0 = netMonthly
  // Deductions can push real gross well past the 3x that tax alone needed,
  // so the upper bound is found rather than assumed — a bisection that
  // starts below the answer silently returns its own ceiling.
  let high = netMonthly * 3
  for (let i = 0; i < 20 && estimateNetMonthly(high, options) < netMonthly; i += 1) high *= 2
  let low = low0
  for (let i = 0; i < 40; i += 1) {
    const mid = (low + high) / 2
    if (estimateNetMonthly(mid, options) < netMonthly) low = mid
    else high = mid
  }
  // The bisection lands on a fractional gross that nets *at least* the
  // target; rounding it to whole dollars can round down past that, which
  // is how this used to return a gross netting a dollar less than the one
  // asked for. Ceil keeps the guarantee, then step back to the smallest
  // whole gross that still holds it. The error was a few dollars at
  // ordinary rates and worse the more pay is deducted, and it mattered
  // because this is the gross every contribution percentage is set
  // against. Costs a handful of extra evaluations.
  let gross = Math.ceil(high)
  while (gross > 1 && estimateNetMonthly(gross - 1, options) >= netMonthly) gross -= 1
  return gross
}
