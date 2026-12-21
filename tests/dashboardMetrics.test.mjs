import test from 'node:test'
import assert from 'node:assert/strict'
import { getDashboardValues, previousDashboardValues } from '@/utils/dashboardMetrics'
import { getBudgetCashflow } from '@/utils/budgetMath'
import { hasAnswers } from '@/utils/guestJourney'

const complete = { complete: true, stale: [] }
const plan = {
  netMonthlyIncome: 4000,
  grossMonthlyIncome: 5000,
  monthlyExpenses: 3200,
  emergencyFundCurrentAmount: 0,
  hasEmployer401k: true,
  companyMatch: 4,
  userContribution: 5,
}
const values = (data) => getDashboardValues(data, getBudgetCashflow(data), complete)

test('new or missing answers never generate changes from an assumed zero', () => {
  const empty = getDashboardValues({}, getBudgetCashflow({}), { complete: false })
  assert.deepEqual(empty, { available: null, savings: null, rate: null })
  assert.deepEqual(previousDashboardValues({}, empty, values(plan)), {})
  assert.deepEqual(previousDashboardValues({ savings: 250 }, values(plan), empty), {})
  assert.equal(hasAnswers({ previousMetrics: { savings: 250 } }), false)
})

test('each metric retains its own previous value through unrelated edits', () => {
  const first = values(plan)
  const saved = values({ ...plan, emergencyFundCurrentAmount: 1000 })
  const changed = previousDashboardValues(undefined, first, saved)
  assert.deepEqual(changed, { savings: 0 })
  const raised = values({ ...plan, emergencyFundCurrentAmount: 1000, userContribution: 7 })
  assert.equal(raised.rate, 11)
  const comparison = previousDashboardValues(changed, saved, raised)
  assert.deepEqual(comparison, { savings: 0, rate: 9 })
  assert.deepEqual(previousDashboardValues(comparison, raised, raised), comparison)
})

test('monthly available preserves signs and cents when spending crosses zero', () => {
  const before = values({ ...plan, monthlyExpenses: 4025.25 })
  const after = values({ ...plan, monthlyExpenses: 3900 })
  assert.equal(before.available, -2525)
  assert.equal(after.available, 10000)
  assert.deepEqual(previousDashboardValues({}, before, after), { available: -2525 })
})

test('a stale retirement rate and changes below display precision are excluded', () => {
  const stale = getDashboardValues(plan, getBudgetCashflow(plan), { complete: true, stale: [1] })
  assert.equal(stale.rate, null)
  assert.deepEqual(previousDashboardValues({}, values(plan), values({ ...plan, userContribution: 5.01 })), {})
})
