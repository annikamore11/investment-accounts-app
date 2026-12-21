import { formatCents, getConfirmedPaycheckPlan } from '@/utils/paycheckPlan'
import { formatRetirementRate, getPlannedRetirementContributions } from '@/utils/retirementMath'

// What a confirmed Paycheck Plan adds to one section, each month.
//
// Only Retirement ever showed this, and it showed it by *replacing* the
// current-state figures: the metric label flipped from "Retirement savings
// rate" to "Planned retirement savings rate" and the present-day number
// disappeared behind the planned one. Emergency Fund and Investing get real
// allocations from the same plan and said nothing about them at all.
//
// So it is one block, in one place, on every section: what you have now
// stays in the summary above it, and this says what the plan adds on top.

const asRows = (rows) => rows.filter(({ cents }) => cents > 0)

export function getSectionPlan(sectionId, { journeyData, cashflow, retirementKnown }) {
  const plan = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
  if (!plan) return null
  const { allocations } = plan

  if (sectionId === 'emergencyFund') {
    const cents = allocations.emergency ?? 0
    if (cents <= 0) return null
    const goal = Number(journeyData.emergencyFundGoal) || 0
    const saved = Number(journeyData.emergencyFundCurrentAmount) || 0
    const toGo = Math.max(0, goal - saved)
    // Months to close the gap at the planned rate. Only shown when there is
    // a gap and a rate — "0 months to go" on a finished goal is noise.
    const months = toGo > 0 ? Math.ceil(toGo / (cents / 100)) : null
    return {
      heading: 'What your Paycheck Plan adds',
      summary: `${formatCents(cents)} a month into your emergency fund.`,
      detail: months
        ? `At that rate the ${formatCents(Math.round(toGo * 100))} still to save takes about ${months} ${months === 1 ? 'month' : 'months'}.`
        : null,
      rows: asRows([{ label: 'Emergency savings', cents }]),
    }
  }

  if (sectionId === 'investing') {
    const cents = allocations.goal ?? 0
    if (cents <= 0) return null
    const goal = journeyData.investingGoals?.[0]
    return {
      heading: 'What your Paycheck Plan adds',
      summary: `${formatCents(cents)} a month toward ${goal?.name || 'your goal'}.`,
      detail: null,
      rows: asRows([{ label: goal?.name || 'Other goals', cents }]),
    }
  }

  if (sectionId === 'retirement') {
    const planned = retirementKnown
      ? getPlannedRetirementContributions(journeyData, cashflow, allocations)
      : null
    if (!planned) return null
    const movesRate = planned.plannedRate > planned.currentRate
    return {
      heading: 'What your Paycheck Plan adds',
      summary: movesRate
        ? `Your savings rate goes from ${formatRetirementRate(planned.currentRate)} to ${formatRetirementRate(planned.plannedRate)} of gross pay.`
        : `${formatRetirementRate(planned.plannedRate)} of gross pay, including any employer match.`,
      detail: null,
      rows: asRows([
        { label: 'Your workplace contribution', cents: planned.payrollCents },
        { label: 'Employer match', cents: planned.matchCents },
        { label: 'Roth IRA', cents: planned.rothCents },
        { label: 'Extra retirement savings', cents: planned.extraCents },
      ]),
    }
  }

  return null
}
