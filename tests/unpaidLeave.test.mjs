import test from 'node:test'
import assert from 'node:assert/strict'
import { clearedIncomeFields, getBudgetCashflow, getFreeToInvest, getIncomeFiguresSnapshot, getLeaveReserve, getLeftover, getTotalExpenses } from '@/utils/budgetMath'
import { getConfirmedPaycheckPlan, getGoalPlanChange, getPaycheckPlanBasis, getTakeHomeBreakdown } from '@/utils/paycheckPlan'
import { monthlyBudget, planAnalytics } from '@/utils/planAnalytics'

const regular = {
  employment: 'employed-company', taxesWithheld: true, payFrequency: 'semimonthly',
  netMonthlyIncome: 5200, grossMonthlyIncome: 7000, monthlyExpenses: 3000, hasDebt: false,
  hasBonusIncome: true, annualBonusAmount: 12000, emergencyFundCurrentAmount: 9000,
}
const planned = { ...regular, unpaidLeave: { days: 10, workdays: 5 } }

test('reserve offsets only the available budget and never changes regular pay or emergency coverage', () => {
  const flow = getBudgetCashflow(planned)
  assert.equal(flow.gross, 7000)
  assert.equal(flow.net, 5200)
  assert.equal(flow.leave.targetCents, 240000)
  assert.equal(flow.leave.monthlyCents, 20000)
  assert.equal(flow.availableCents, 200000)
  assert.equal(getLeftover(planned), 2000)
  assert.equal(getTotalExpenses(planned), 3000)
  assert.equal(planAnalytics(planned, flow, {}, true).emergency.covered, 3)
  assert.deepEqual(monthlyBudget(flow, { goal: 50000 }), {
    takeHome: 520000, living: 300000, debt: 0, savings: 50000, leave: 20000, buffer: 150000,
  })
  const check = getTakeHomeBreakdown(flow, { goal: 50000 }, '', 2)
  assert.equal(check.rows.find(row => row.id === 'leave').cents, 10000)
  assert.equal(check.bufferCents, 75000)
  assert.equal(getIncomeFiguresSnapshot(planned).leaveCents, 20000)
})

test('a time off reserve can close a surplus, including existing Roth contributions', () => {
  const data = { ...planned, monthlyExpenses: 4650, contributesToOtherRetirementAccount: true, otherRetirementAccountPercent: 5 }
  assert.equal(getBudgetCashflow(data).status, 'balanced')
  const tight = { ...data, monthlyExpenses: 4700 }
  assert.equal(getBudgetCashflow(tight).status, 'shortfall')
  assert.equal(getFreeToInvest(tight), -50)
  assert.equal(getTakeHomeBreakdown(getBudgetCashflow(tight)).bufferCents, -5000)
})

test('specific leave starts with the current month, keeps the original pace and stops before reduced pay', () => {
  const data = { ...regular, unpaidLeave: { days: 8, workdays: 4, start: '2026-12', by: '2027-04' } }
  for (const now of ['2026-12', '2027-03']) {
    assert.equal(getLeaveReserve(data, 5200, now).monthlyCents, 60000)
  }
  assert.equal(getLeaveReserve(data, 5200, '2027-04'), null)
  assert.equal(getLeaveReserve(data, 5200, '2028-04'), null)
})

test('optional answers and changed employment cannot keep an invalid reserve', () => {
  for (const patch of [{ unpaidLeave: null }, { unpaidLeave: false }, { unpaidLeave: { days: 261 } },
    { unpaidLeave: { days: -5 } }, { unpaidLeave: { days: 1.2 } }, { employment: 'unemployed' },
    { employment: 'self-employed' }, { payFrequency: 'irregular' }, clearedIncomeFields()]) {
    assert.equal(getLeaveReserve({ ...planned, ...patch }, 5200), null)
  }
  assert.equal(getPaycheckPlanBasis(regular, getBudgetCashflow(regular)),
    getPaycheckPlanBasis(regular, getBudgetCashflow({ ...regular, unpaidLeave: false })))
})

test('changing the reserve reopens the plan without creating a false goal change', () => {
  const data = { ...planned, investingGoals: [{ name: 'Home', amount: 12000, timeframe: '2030-01' }] }
  const flow = getBudgetCashflow(data)
  const paycheckPlan = { firstShare: 50, basis: getPaycheckPlanBasis(data, flow), allocations: { goal: 150000 } }
  const confirmed = { ...data, paycheckPlan }
  assert.ok(getConfirmedPaycheckPlan(confirmed, flow, true))
  const changed = { ...confirmed, unpaidLeave: { days: 12 } }
  assert.equal(getConfirmedPaycheckPlan(changed, getBudgetCashflow(changed), true), null)
  assert.equal(getGoalPlanChange(changed), null)
  assert.ok(getGoalPlanChange({ ...changed, investingGoals: [{ ...changed.investingGoals[0], savedCents: 100000 }] }))
})
