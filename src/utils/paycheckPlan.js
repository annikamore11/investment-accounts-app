import { parsePlanAmount } from '@/utils/moneyInput'
export { parsePlanAmount, parseBalanceCents } from '@/utils/moneyInput'
import { getGoalTimeline } from '@/utils/accountSetup'
import { getBudgetCashflow, getPaychecksPerYear } from '@/utils/budgetMath'
import { getCombinedSavingsRate, RETIREMENT_GOAL_PERCENT } from '@/utils/retirementMath'

export const EXTRA_PAYCHECK_BUCKETS = [
  { id: 'retirement', label: 'Extra retirement savings' },
  { id: 'emergency', label: 'Emergency savings' },
  { id: 'goal', label: 'Other goals' },
]

export function getPaycheckBuckets(cashflow) {
  return [
    ...(cashflow.taxesWithheld === false ? [{ id: 'tax', label: 'Tax set-aside' }] : []),
    { id: 'roth', label: 'Roth IRA' },
    ...EXTRA_PAYCHECK_BUCKETS,
  ]
}

export function getPaycheckAmounts(cashflow, allocations) {
  const defaults = { tax: Math.round(cashflow.tax * 100), roth: Math.round(cashflow.iraMonthly * 100) }
  return Object.fromEntries(getPaycheckBuckets(cashflow).map(({ id }) => [id, allocations?.[id] ?? defaults[id] ?? 0]))
}

export function needsPaycheckTimingReview(cashflow, allocations) {
  const defaults = getPaycheckAmounts(cashflow)
  return Object.entries(allocations).some(([id, amount]) => amount !== defaults[id])
}

export function getPayAfterTaxSetAside(cashflow, allocations) {
  if (cashflow.taxesWithheld !== false || allocations?.tax == null) return cashflow.net
  return (Math.round(cashflow.net * 100) + Math.round(cashflow.tax * 100) - allocations.tax) / 100
}

export const formatCents = (cents) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
}).format(cents / 100)

export function getPaycheckPlanBasis(data, cashflow) {
  const goal = data.investingGoals?.[0]
  const { extraIncomeCents = 0, occasionalCents = 0 } = cashflow
  const extras = extraIncomeCents || occasionalCents
  return JSON.stringify([
    cashflow.net, cashflow.expenses, cashflow.debtMinPayments, cashflow.iraMonthly, cashflow.tax, cashflow.deductions,
    data.payFrequency, data.planFocus?.kind, data.planFocus?.backup, data.planFocus?.retirementAge,
    data.emergencyFundGoal, goal?.name, goal?.amount, goal?.timeframe,
    // Keep confirmed plans from before balance tracking valid at $0.
    ...(goal?.savedCents > 0 || cashflow.leave || extras ? [goal?.savedCents ?? 0] : []),
    ...(cashflow.leave ? [cashflow.leave.monthlyCents, cashflow.leave.by] : []),
    ...(extras ? [{ extraIncomeCents, occasionalCents }] : []),
  ])
}

// Read the same snapshot that invalidates a previously confirmed plan.
// Older or unrecognized snapshots still get the standard review prompt.
export function getGoalPlanChange(data, today) {
  const goal = data.investingGoals?.[0]
  if (!goal?.name || !data.paycheckPlan?.basis) return null
  let basis
  try {
    basis = JSON.parse(data.paycheckPlan.basis)
  } catch {
    return null
  }
  if (!Array.isArray(basis)) return null
  const last = basis.at(-1)
  if (Number.isInteger(last?.extraIncomeCents) && Number.isInteger(last?.occasionalCents)) basis.pop()
  if (![14, 15, 17].includes(basis.length)) return null
  const [name, amount, timeframe, savedCents = 0] = basis.slice(11)
  if (name === goal.name && amount === goal.amount && timeframe === goal.timeframe && savedCents === (goal.savedCents ?? 0)) return null

  // Compare with the target at confirmation, before any months elapsed.
  const previous = data.paycheckPlan.goalTargetCents != null
    ? data.paycheckPlan.goalTargetCents / 100
    : getGoalTimeline({ amount, timeframe, savedCents }, today).monthlyTarget
  const target = getGoalTimeline(goal, today).monthlyTarget
  const priorCents = data.paycheckPlan.allocations?.goal ?? 0
  const targetCents = target == null ? null : target * 100
  const sameGoal = name === goal.name
  const message = target == null
    ? `Your goal for ${goal.name} changed. Review how much you want to set aside each month.`
    : sameGoal && previous != null && previous !== target
      ? `Your monthly target for ${goal.name} changed from ${formatCents(previous * 100)} to ${formatCents(targetCents)}.`
      : `Your target for ${goal.name} is ${formatCents(targetCents)} a month.`
  return { message, targetCents, priorCents, followedTarget: sameGoal && previous != null && priorCents === previous * 100 }
}

// Only adjust the editable draft when the previous allocation matched the
// target and the new amount fits. Confirmation is still a separate action.
export function getPaycheckDraft(data, cashflow, today) {
  const amounts = getPaycheckAmounts(cashflow, data.paycheckPlan?.allocations)
  const change = getGoalPlanChange(data, today)
  if (!change?.followedTarget || !Number.isSafeInteger(change.targetCents)) return amounts
  const updated = { ...amounts, goal: change.targetCents }
  return getTakeHomeBreakdown(cashflow, updated).bufferCents >= 0 ? updated : amounts
}

// Priorities and the first paycheck draft use the same thresholds. Respect a
// smaller custom emergency target even when it is below three months.
export function getPaycheckPriorities(data, flow, retirementKnown) {
  const monthlyCosts = Math.round(flow.expenses * 100) + Math.round(flow.debtMinPayments * 100)
  const balance = data.emergencyFundCurrentAmount
  const saved = balance == null || balance === '' ? null : Math.round(Number(balance) * 100)
  const target = Math.round(Number(data.emergencyFundGoal) * 100) || 3 * monthlyCosts
  const emergency = saved == null ? null : Math.max(0, target - saved)
  const rate = retirementKnown && flow.gross > 0 ? getCombinedSavingsRate(data).combinedTotal : null
  const goal = data.investingGoals?.[0]
  const { remainingCents, monthlyTarget } = getGoalTimeline(goal)
  const goalCap = goal?.name?.trim() ? Math.min(remainingCents ?? Infinity, monthlyTarget == null ? Infinity : monthlyTarget * 100) : 0
  const retirement = rate == null ? 0 : Math.max(0, Math.round(flow.gross * (RETIREMENT_GOAL_PERCENT - rate)))
  const caps = { emergency: emergency ?? 0, retirement, goal: goalCap }
  let suggested = 'mix'
  if (flow.status !== 'surplus' || !flow.hasDebtInfo || rate == null || saved == null) suggested = 'hold'
  else if (emergency > 0 && saved < 3 * monthlyCosts) suggested = 'emergency'
  else if (rate < 10) suggested = 'retirement'
  return { saved, target, monthlyCosts, rate, caps, suggested }
}

export function getPrioritySplit(availableCents, kind, { caps, suggested }) {
  const primary = kind === 'security' ? 'emergency' : kind
  const focus = primary === 'retirement' || caps[primary] ? primary : suggested
  if (focus === 'hold') return { emergency: 0, retirement: 0, goal: 0 }
  const amounts = getExampleSplit(availableCents, focus, caps.emergency > 0, caps.goal > 0)
  const active = Object.keys(caps).filter(id => caps[id] > 0)
  for (const id of Object.keys(amounts)) {
    if (focus === 'mix' && active.length) {
      // Leave at least 10% in checking, and never put more than 60% in one bucket.
      amounts[id] = Math.floor(Math.max(0, availableCents) * Math.min(60, 90 / active.length) / 100)
    }
    if (id !== 'retirement' || primary !== 'retirement') amounts[id] = Math.min(amounts[id], caps[id])
  }
  return amounts
}

export function getFocusedPaycheckDraft(data, flow, ready) {
  const draft = getPaycheckDraft(data, flow)
  if (!data.planFocus?.kind || data.paycheckPlan || !ready || flow.status !== 'surplus') return draft
  const priorities = getPaycheckPriorities(data, flow, ready)
  return { ...draft, ...getPrioritySplit(flow.availableCents, data.planFocus.kind, priorities) }
}

export function getExampleSplit(availableCents, primary, includeEmergency, includeGoal) {
  const priorities = EXTRA_PAYCHECK_BUCKETS.filter(({ id }) => (
    id === primary || id === 'retirement' || (id === 'emergency' ? includeEmergency : includeGoal)
  ))
  return Object.fromEntries(EXTRA_PAYCHECK_BUCKETS.map(({ id }) => [
    id, Math.floor(Math.max(0, availableCents) * (id === primary ? 60 : priorities.some((bucket) => bucket.id === id) ? 15 : 0) / 100),
  ]))
}

export function toMonthlyPlanCents(value, payPeriods) {
  const cents = parsePlanAmount(value)
  if (cents === null) return null
  const monthly = Math.round(cents * payPeriods)
  return Number.isSafeInteger(monthly) ? monthly : null
}

export function displayPlanAmount(value, sourcePeriods, displayPeriods) {
  if (sourcePeriods === displayPeriods) return value
  const monthly = toMonthlyPlanCents(value, sourcePeriods)
  if (monthly === null) return value
  const cents = Math.round(monthly / displayPeriods)
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)
}

export function getAutomationSchedule(cents, frequency, firstShare) {
  if (frequency === 'semimonthly') {
    const first = Math.floor(cents * firstShare / 100)
    return [first, cents - first]
  }
  if (frequency === 'weekly' || frequency === 'biweekly') {
    // Monthly targets are annual averages across all paydays. A rounded
    // recurring amount can leave a few cents to reconcile at year end.
    return [Math.round(cents * 12 / getPaychecksPerYear({ payFrequency: frequency }))]
  }
  return [cents]
}

// Paycheck allocations describe the budget. A provider may need separate
// instructions for each fixed date. Keep the paycheck index even at 0/100.
export function getTransferTiming(frequency, amounts) {
  if (frequency === 'semimonthly') {
    const entries = amounts.map((cents, i) => ({
      cents, label: i === 0 ? 'After the first paycheck' : 'After the second paycheck',
    })).filter(entry => entry.cents > 0)
    const automatic = entries.length === 2 ? 'Two monthly transfers' : 'One monthly transfer'
    return {
      entries,
      choices: [{ value: 'automatic', label: automatic }, { value: 'manual', label: 'One-time transfers' }],
    }
  }
  if (frequency === 'irregular') {
    return {
      entries: [{ cents: amounts[0], label: 'Monthly target' }],
      choices: [{ value: 'manual', label: 'Once after I’m paid' }, { value: 'automatic', label: 'Monthly on a fixed date' }],
    }
  }
  return null
}

export function isCurrentPaycheckPlan(plan, basis, cashflow) {
  if (!plan || !plan.allocations || plan.basis !== basis || cashflow.status === 'unknown') return false
  if (plan.taxesWithheld != null && plan.taxesWithheld !== cashflow.taxesWithheld) return false
  const amounts = getPaycheckAmounts(cashflow, plan.allocations)
  return Object.values(amounts).every((amount) => Number.isSafeInteger(amount) && amount >= 0)
    && getTakeHomeBreakdown(cashflow, amounts).bufferCents >= 0
    && Number.isInteger(plan.firstShare) && plan.firstShare >= 0 && plan.firstShare <= 100
}

export function getConfirmedPaycheckPlan(data, cashflow, retirementKnown) {
  const plan = data.paycheckPlan
  if (!isCurrentPaycheckPlan(plan, getPaycheckPlanBasis(data, cashflow), cashflow)) return null
  const allocations = getPaycheckAmounts(cashflow, plan.allocations)
  if ((needsPaycheckTimingReview(cashflow, allocations) || plan.firstShare !== 50) && (!cashflow.hasDebtInfo || !retirementKnown)) return null
  return { ...plan, allocations }
}

// Dashboard, account navigation and direct links all use the same checks
// as the plan editor, including when the saved plan needs reconfirmation.
export function getPaycheckPlanState(data, sections) {
  const cashflow = getBudgetCashflow(data, sections.find(({ id }) => id === 'budget'))
  const retirement = sections.find(({ id }) => id === 'retirement')
  const answered = (name) => {
    const index = retirement?.steps.findIndex((step) => step.name === name)
    return index >= 0 && retirement.answered.includes(index) && !retirement.stale.includes(index)
  }
  const retirementKnown = answered('Other retirement savings')
    && (data.hasEmployer401k === false || ['self-employed', 'unemployed'].includes(data.employment)
      || answered('401(k) details'))
  return { cashflow, retirementKnown, confirmedPlan: getConfirmedPaycheckPlan(data, cashflow, retirementKnown) }
}

export function getTakeHomeBreakdown(cashflow, allocations, goalName, periods = 1) {
  const amounts = getPaycheckAmounts(cashflow, allocations)
  const monthlyRows = [
    ...(cashflow.taxesWithheld === false ? [{ id: 'tax', label: 'Tax set-aside', cents: amounts.tax }] : []),
    { id: 'living', label: 'Living expenses', cents: Math.round(cashflow.expenses * 100) },
    { id: 'debt', label: 'Minimum debt payments', cents: Math.round(cashflow.debtMinPayments * 100) },
    ...(cashflow.occasionalCents ? [{ id: 'occasional', label: 'Occasional expenses', cents: cashflow.occasionalCents }] : []),
    ...(cashflow.leave ? [{ id: 'leave', label: 'Unpaid time off reserve', cents: cashflow.leave.monthlyCents }] : []),
    { id: 'roth', label: 'Roth IRA', cents: amounts.roth },
    ...EXTRA_PAYCHECK_BUCKETS.map(({ id, label }) => ({
      id,
      label: id === 'goal' && goalName ? goalName : label,
      cents: amounts[id],
    })),
  ]
  // Self-employed income is stored after the original set-aside. Put that
  // amount back once, then subtract the set-aside chosen in this plan.
  const payReceivedCents = Math.round(cashflow.net * 100) + (cashflow.extraIncomeCents ?? 0) + (cashflow.taxesWithheld === false ? Math.round(cashflow.tax * 100) : 0)
  const takeHomeCents = Math.round(payReceivedCents / periods)
  let assignedMonthly = 0
  let assignedPerPeriod = 0
  // Round cumulative amounts to keep the displayed split and buffer in
  // balance, even when showing an average across several paychecks.
  const rows = monthlyRows.filter(({ cents, id }) => cents > 0 || id === 'tax' || id === 'roth').map((row) => {
    assignedMonthly += row.cents
    const nextAssigned = Math.round(assignedMonthly / periods)
    const cents = nextAssigned - assignedPerPeriod
    assignedPerPeriod = nextAssigned
    return { ...row, cents }
  })
  return { takeHomeCents, rows, bufferCents: takeHomeCents - assignedPerPeriod }
}
