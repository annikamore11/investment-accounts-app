import { getPaychecksPerYear } from '@/utils/budgetMath'
import { getAutomationSchedule } from '@/utils/paycheckPlan'
import { projectedRothCents } from '@/utils/rothIra'

export const investmentTypes = [
  'Target-date fund', 'U.S. stock fund', 'International stock fund', 'Global stock fund',
  'Bond fund', 'Balanced fund', 'Stable value fund', 'Cash or money market',
  'ETF', 'Mutual fund', 'Company stock', 'Managed portfolio', 'Other',
]

export function retirementProvider(data, account) {
  return (account === 'roth' ? data.rothIraInstitution : data.retirement401kInstitution) || ''
}

export function rothAutomationMethod(data) {
  const provider = retirementProvider(data, 'roth')
  const saved = data.retirementInvestmentChecks?.roth
  // A checked box in older plans stored just the provider name.
  if (saved === provider) return 'automatic'
  return saved?.provider === provider ? saved.method : ''
}

// Use the same transfers shown in Automation once the plan is confirmed.
// Until then, preserve the actual per-paycheck election down to the cent.
export function rothPaycheckAmounts(data, confirmedPlan) {
  if (confirmedPlan) {
    return getAutomationSchedule(confirmedPlan.allocations.roth, data.payFrequency, confirmedPlan.firstShare)
  }
  const annual = projectedRothCents(data, data.otherRetirementAccountPercent, data.rothIraPerPaycheckCents)
  return [Math.round(annual / getPaychecksPerYear(data))]
}

// The log describes the current balance. Only illustrate a matching split
// when the user supplied the entire mix. Never fill in missing percentages.
export function investmentSplit(holdings, cents) {
  if (!(cents > 0) || !holdings.length || holdings.some(row => !row.percent)) return null
  const weights = holdings.map(row => Math.round(row.percent * 100))
  if (weights.reduce((sum, weight) => sum + weight, 0) !== 10000) return null
  let cumulative = 0
  let assigned = 0
  return weights.map(weight => {
    cumulative += weight
    const next = Math.round(cents * cumulative / 10000)
    const amount = next - assigned
    assigned = next
    return amount
  })
}

// Confirming a paycheck schedule or reading a guide doesn't confirm provider activity.
export function investmentChecked(data, account) {
  if (account === 'roth') return rothAutomationMethod(data) === 'automatic'
  return data.retirementInvestmentChecks?.[account] === retirementProvider(data, account)
}

export function asksAboutRothInvestments(data) {
  return data.contributesToOtherRetirementAccount === true && (
    data.rothIraPerPaycheckCents != null ? data.rothIraPerPaycheckCents > 0 : Number(data.otherRetirementAccountPercent) > 0
  )
}

export function currentRothHoldings(data) {
  const saved = data.retirementHoldings?.roth
  return saved?.provider === retirementProvider(data, 'roth') ? saved.holdings : []
}

export function currentRothChoices(data) {
  const plan = data.rothInvestmentPlan
  return plan?.provider === retirementProvider(data, 'roth') ? plan.choices : []
}

// A plan is separate from the balance and the holdings confirmed at a provider.
export function rothChoiceFields(data, provider, choices, purchased) {
  if (!choices?.length) return {}
  return purchased ? rothLogFields(data, provider, 'invested', choices)
    : { rothInvestmentPlan: { provider, choices } }
}

export function rothInvestmentAnswer(data) {
  const provider = retirementProvider(data, 'roth')
  const answer = data.rothInvestmentAnswer
  if (answer?.provider === provider) return answer.status
  return currentRothHoldings(data).length ? 'invested' : null
}

// Reviewing the guide can finish this step even if a trade is still pending.
// Automation is a separate decision and never gates this action.
export function getRothInvestingAction(data) {
  if (data.contributesToOtherRetirementAccount !== true || data.rothInvestingReviewed) return null
  const answer = rothInvestmentAnswer(data)
  if (answer === 'invested') return null
  const unsure = answer === 'unsure'
  return {
    topic: 'retirement',
    view: 'roth-investing',
    title: unsure ? 'Is your Roth IRA money invested?' : 'Invest the money in your Roth IRA',
    reason: unsure
      ? 'Find out what you own and see what to do if your contributions are still in cash.'
      : 'Compare investment options, learn how to make a purchase and record what you own.',
    action: unsure ? 'Check my Roth IRA investments' : 'Invest my Roth IRA money',
  }
}

// A status update should never erase a previously recorded list of funds.
export function rothLogFields(data, provider, status, holdings) {
  if (status !== 'invested') return { rothInvestmentAnswer: { provider, status }, rothInvestingReviewed: false }
  return {
    rothInvestmentAnswer: null,
    rothInvestmentPlan: null,
    retirementHoldings: { ...data.retirementHoldings, roth: { provider, holdings } },
  }
}

// Percentages describe the current balance in one account. Partial records are OK.
export function validateHoldings(rows) {
  let hundredths = 0
  const holdings = []
  for (const row of rows) {
    const name = row.name.trim()
    const raw = String(row.percent ?? '').trim()
    if (!investmentTypes.includes(row.type)) return { error: 'Select a search result or choose a type manually.' }
    if (raw && (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0 || Number(raw) > 100)) {
      return { error: 'Enter a percentage above 0 and up to 100, with up to two decimal places, or leave it blank.' }
    }
    hundredths += Math.round(Number(raw) * 100)
    holdings.push({ type: row.type, name, percent: raw ? Number(raw) : null })
  }
  if (hundredths > 10000) return { error: 'The percentages for this account add up to more than 100%.' }
  return { holdings, total: hundredths / 100 }
}
