import test from 'node:test'
import assert from 'node:assert/strict'
import { goalMonths, getGoalTimeline, isShortTermGoal, suggestedGoalMonth } from '@/utils/accountSetup'
import { goalPace, goalTimeLabel } from '@/utils/goalAccount'
import { goalProjection } from '@/utils/planAnalytics'
import { getBudgetCashflow } from '@/utils/budgetMath'
import { getPaycheckDraft, getPaycheckPlanBasis } from '@/utils/paycheckPlan'

const home = { name: 'Home down payment', amount: 62000, timeframe: '2031-12', savedCents: 5000000 }
const now = '2026-12'
const later = '2029-12'

test('a fixed month uses the remaining time at each check-in, across year boundaries', () => {
  assert.equal(suggestedGoalMonth({ timeframe: '5' }, now), home.timeframe)
  assert.equal(suggestedGoalMonth({ timeframe: '0.5' }, now), '2027-06')
  assert.equal(suggestedGoalMonth(home, later), home.timeframe)
  assert.equal(goalTimeLabel(home), 'December 2031')
  assert.equal(goalMonths(home, now), 60)
  assert.equal(goalMonths(home, later), 24)
  assert.equal(getGoalTimeline(home, now).monthlyTarget, 200)
  assert.equal(getGoalTimeline(home, later).monthlyTarget, 500)
  assert.equal(isShortTermGoal(home, now), false)
  assert.equal(isShortTermGoal(home, later), true)
  assert.equal(goalProjection(home, 20000, now).gap, 0)
  assert.equal(goalProjection(home, 20000, later).gap, 30000)
})

test('an undated goal needs a month before it has a savings pace', () => {
  for (const timeframe of [undefined, '', 'none']) {
    const goal = { ...home, timeframe }
    assert.equal(suggestedGoalMonth(goal, now), '')
    assert.equal(getGoalTimeline(goal, now).monthlyTarget, null)
    assert.equal(getGoalTimeline({ ...goal, timeframe: '2027-12' }, now).monthlyTarget, 1000)
  }
})

test('a balance edit compares against the confirmed pace, keeping a custom contribution intact', () => {
  const original = { netMonthlyIncome: 4000, grossMonthlyIncome: 5000, monthlyExpenses: 2000,
    payFrequency: 'semimonthly', hasDebt: false, investingGoals: [{ ...home, savedCents: 2960000 }] }
  const flow = getBudgetCashflow(original)
  const paycheckPlan = { basis: getPaycheckPlanBasis(original, flow), goalTargetCents: 54000, allocations: { goal: 54000 } }
  const updated = { ...original, paycheckPlan, investingGoals: [home] }
  assert.equal(getPaycheckDraft(updated, flow, now).goal, 20000)
  assert.equal(getPaycheckDraft(updated, flow, later).goal, 50000)
  assert.equal(paycheckPlan.allocations.goal, 54000)
  const custom = { ...paycheckPlan, allocations: { goal: 35000 } }
  assert.equal(getPaycheckDraft({ ...updated, paycheckPlan: custom }, flow, later).goal, 35000)
})

test('an invested goal behind schedule explains market risk without assuming missed deposits', () => {
  const setup = { type: 'brokerage', investments: { status: 'invested' } }
  const pace = amount => goalPace(home, amount, setup, later)
  assert.equal(pace(50000).label, 'On track')
  assert.equal(pace(54000).label, 'On track to finish 1 month early')
  assert.equal(pace(54000).marketNote, null)
  assert.equal(pace(45000).label, 'Behind schedule')
  assert.match(pace(45000).marketNote, /every planned paycheck deposit/)
  assert.equal(goalPace({ ...home, approach: 'cash' }, 45000, setup, later).marketNote, null)
  assert.equal(goalPace(home, 45000, { type: 'cash' }, later).marketNote, null)
  assert.equal(goalPace({ ...home, approach: 'brokerage' }, 45000, { location: 'high-yield' }, later).marketNote, null)
  assert.equal(goalPace(home, 45000, { investments: { status: 'not-yet' } }, later).marketNote, null)
})

test('flexible, missing, stale, reached and past-due goals avoid spurious shortfalls', () => {
  assert.equal(goalPace({ ...home, timeframe: 'none' }, 10000, null, later), null)
  assert.equal(goalPace({ ...home, savedCents: null }, 10000, null, later), null)
  assert.equal(goalPace({ ...home, balanceMonth: now }, 10000, null, later).refresh, true)
  assert.equal(goalPace({ ...home, savedCents: 6200000 }, 10000, null, later), null)
  for (const month of ['2031-12', '2032-01']) {
    assert.equal(getGoalTimeline(home, month).monthlyTarget, null)
    assert.equal(goalProjection(home, 10000, month).projected, null)
    assert.equal(goalPace(home, 10000, null, month).label, 'Target month reached')
  }
})

test('an intentional $850 deposit shortens the timeline even after a drop', () => {
  const goal = { ...home, savedCents: 2960000, previousSavedCents: 3060000 }
  const invested = { type: 'brokerage', investments: { status: 'invested' } }
  const pace = goalPace(goal, 85000, invested, now)
  assert.equal(pace.extraCents, 31000)
  assert.equal(pace.monthsEarly, 21)
  assert.equal(pace.estimatedMonth, '2030-03')
  assert.match(pace.detail, /\$850.*\$310.*\$540/)
  assert.equal(pace.estimate, 'March 2030')
  assert.equal(pace.label, 'On track to finish 21 months early')
  assert.match(pace.balanceNote, /down \$1,000/)
  assert.match(pace.marketNote, /every deposit/)
  assert.doesNotMatch(pace.detail, /another goal/)
  const cash = goalPace(goal, 85000, { type: 'cash' }, now)
  assert.equal(cash.marketNote, null)
  assert.equal(cash.balanceNote, pace.balanceNote)
  assert.equal(goalPace({ ...goal, previousSavedCents: 2000000 }, 85000, invested, now).balanceNote, null)
  assert.equal(goalPace(goal, 54000, invested, now).label, 'On track')
  assert.match(goalPace(goal, 54000, invested, now).marketNote, /every deposit/)
})

test('projected dates count whole monthly deposits and require a positive amount', () => {
  const goal = { ...home, savedCents: 6000000, timeframe: '2027-03' }
  const exact = goalPace(goal, 100000, null, now)
  assert.equal(exact.monthsEarly, 1)
  assert.equal(exact.estimate, 'February 2027')
  assert.match(exact.label, /1 month early/)
  const partial = goalPace(goal, 99999, null, now)
  assert.equal(partial.estimatedMonth, '2027-03')
  assert.equal(partial.monthsEarly, 0)
  assert.equal(partial.label, 'On track')
  const paused = goalPace(goal, 0, null, now)
  assert.equal(paused.estimatedMonth, null)
  assert.equal(paused.estimate, null)
  assert.equal(paused.label, 'Behind schedule')
})
