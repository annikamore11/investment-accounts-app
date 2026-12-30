import { getPlanStatus } from '@/utils/planStatus'
import { goalMonths } from '@/utils/accountSetup'
import { getTakeHomeBreakdown } from '@/utils/paycheckPlan'
import { getPlannedRetirementContributions } from '@/utils/retirementMath'

const dollarsToCents = value => {
  if (value == null || String(value).trim() === '') return null
  const cents = Math.round(Number(value) * 100)
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null
}

// Compare the two deposit rates over the user's time horizon. A missing
// opening balance is different from a recorded $0.
export function goalProjection(goal, monthlyCents, today) {
  const recorded = Number.isSafeInteger(goal?.savedCents) && goal.savedCents >= 0
  const saved = recorded ? goal.savedCents : null
  const target = dollarsToCents(goal?.amount) || null
  const months = goalMonths(goal, today)
  const dated = Number.isFinite(months) && months > 0
  const estimate = saved != null && dated && monthlyCents != null ? saved + Math.round(monthlyCents * months) : null
  const projected = Number.isSafeInteger(estimate) ? estimate : null
  const gap = projected != null && target ? Math.ceil(Math.max(0, target - projected) / months) : null
  return { saved, target, projected, gap, monthlyCents }
}

export function monthlyBudget(flow, allocations) {
  const { takeHomeCents, rows, bufferCents } = getTakeHomeBreakdown(flow, allocations)
  // The paycheck display omits rows with a zero allocation.
  const { living = 0, debt = 0, tax = 0 } = Object.fromEntries(rows.map(row => [row.id, row.cents]))
  const takeHome = takeHomeCents - tax
  const outflow = living + debt
  const leave = flow.leave?.monthlyCents ?? 0
  const occasional = flow.occasionalCents ?? 0
  const savings = takeHome - outflow - leave - occasional - bufferCents
  return {
    takeHome: flow.hasIncome === false ? null : takeHome,
    living: flow.hasSpending === false ? null : living,
    debt: flow.hasDebtInfo ? debt : null,
    ...(occasional ? { occasional } : {}),
    ...(flow.extraIncomeCents ? { extraIncome: flow.extraIncomeCents } : {}),
    ...(leave ? { leave } : {}),
    savings,
    buffer: flow.status === 'unknown' || !flow.hasDebtInfo ? null : bufferCents,
  }
}

export function planAnalytics(data, flow, allocations, retirementKnown) {
  const { current } = getPlanStatus(data, flow)
  const budget = monthlyBudget(flow, allocations)
  const outflow = budget.living + budget.debt
  const balance = dollarsToCents(data.emergencyFundCurrentAmount)
  const target = dollarsToCents(data.emergencyFundGoal) || null
  const left = balance != null && target ? Math.max(target - balance, 0) : null
  const coverage = flow.hasSpending !== false && flow.hasDebtInfo && outflow > 0
  return {
    budget,
    emergency: {
      balance, target, left, monthly: allocations ? allocations.emergency ?? 0 : null,
      covered: coverage && balance != null ? balance / outflow : null,
      goalMonths: coverage && target ? target / outflow : null,
      monthsLeft: left != null && allocations?.emergency > 0 ? Math.ceil(left / allocations.emergency) : null,
    },
    // Keep the last reported contributions visible during plan revisions.
    retirement: retirementKnown && flow.hasIncome !== false ? getPlannedRetirementContributions(data, flow, allocations ?? current) : null,
    goal: goalProjection(data.investingGoals?.[0], allocations ? allocations.goal ?? 0 : null),
  }
}

// A transfer and the investment purchase it funds can have different settings.
export function scheduleSummary(schedules) {
  return schedules.filter(task => task.amount > 0).map(task => {
    const { method, buy } = task.previous ?? {}
    const automatic = method === 'automatic'
    let status = automatic ? 'Automatic' : task.payroll ? 'Follow up with HR' : 'Manual'
    if (buy === 'manual' && automatic) status = 'Buy manually'
    if (buy === 'automatic' && !automatic) status = 'Transfer manually'
    if (buy === 'cash') status = automatic ? 'Automatic · Cash' : 'Manual · Cash'
    return { ...task, status, needsAction: !automatic || buy === 'manual' }
  })
}
