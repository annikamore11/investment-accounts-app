import assert from 'node:assert/strict'
import test from 'node:test'
import { scheduleTasks } from '@/utils/actionPlan'
import { monthlyExtraCents, paydayCheck, validExtras } from '@/utils/budgetExtras'
import { getBudgetCashflow, getFreeToInvest, getLeftover, getTotalExpenses } from '@/utils/budgetMath'
import { getConfirmedPaycheckPlan, getGoalPlanChange, getPaycheckPlanBasis, getTakeHomeBreakdown } from '@/utils/paycheckPlan'
import { monthlyBudget } from '@/utils/planAnalytics'

const base = {
  employment: 'employed-company', payFrequency: 'biweekly', taxesWithheld: true,
  grossMonthlyIncome: 7000, netMonthlyIncome: 5200, monthlyExpenses: 2800,
  hasDebt: true, debts: [{ name: 'Car loan', minPayment: 200 }],
}
const extras = {
  occasionalExpenses: [
    { label: 'Car repairs', amount: '3,000', frequency: 'yearly' },
    { label: 'Insurance', amount: '600', frequency: 'semiannual' },
  ],
  additionalIncome: [
    { label: 'Rent', amount: '200', frequency: 'monthly' },
    { label: 'Second job', amount: '150', frequency: 'semimonthly' },
  ],
}
const data = { ...base, ...extras }

test('optional amounts use the actual frequency and round only the total to cents', () => {
  assert.equal(monthlyExtraCents(), 0)
  assert.equal(monthlyExtraCents([{ amount: '100.01', frequency: 'weekly' }]), 43338)
  assert.equal(monthlyExtraCents([{ amount: 100, frequency: 'biweekly' }]), 21667)
  assert.equal(monthlyExtraCents([{ amount: 100, frequency: 'quarterly' }, { amount: 50, frequency: 'semiannual' }]), 4167)
  assert.equal(validExtras([]), true)
  assert.equal(validExtras(extras.additionalIncome), true)
  for (const amount of ['', 0, -1, '3.555', '5,00', '1e3']) {
    assert.equal(validExtras([{ amount, label: 'Work', frequency: 'monthly' }]), false)
  }
  assert.equal(validExtras([{ amount: 20, label: ' ', frequency: 'weekly' }]), false)
  assert.equal(validExtras([{ amount: 20, label: 'Work', frequency: 'invalid' }]), false)
})

test('extra take-home and occasional bills affect the available plan once, leaving payroll and regular costs intact', () => {
  const flow = getBudgetCashflow(data)
  assert.equal(flow.gross, 7000)
  assert.equal(flow.net, 5200)
  assert.equal(flow.tax, getBudgetCashflow(base).tax)
  assert.equal(getTotalExpenses(data), 3000)
  assert.equal(getLeftover(data), 2350)
  assert.equal(getFreeToInvest(data), 2350)
  assert.equal(flow.availableCents, 235000)
  const allocations = { goal: 60000 }
  assert.deepEqual(monthlyBudget(flow, allocations), {
    takeHome: 570000, extraIncome: 50000, occasional: 35000, living: 280000,
    debt: 20000, savings: 60000, buffer: 175000,
  })
  const split = getTakeHomeBreakdown(flow, allocations, '', 26 / 12)
  assert.equal(split.takeHomeCents, Math.round(570000 * 12 / 26))
  assert.equal(split.rows.reduce((total, row) => total + row.cents, split.bufferCents), split.takeHomeCents)
})

test('a reserve can create a shortfall, and dependable income can close it', () => {
  const tight = { ...base, monthlyExpenses: 4900, occasionalExpenses: extras.occasionalExpenses }
  assert.equal(getBudgetCashflow(tight).status, 'shortfall')
  assert.equal(getBudgetCashflow(tight).availableCents, -25000)
  assert.equal(getBudgetCashflow({ ...tight, ...extras }).status, 'surplus')
  assert.equal(getBudgetCashflow({ ...tight, ...extras, unpaidLeave: { days: 10, workdays: 5 } }).availableCents, 5000)
})

test('a cushion is a balance to keep once and never becomes a recurring charge', () => {
  assert.deepEqual(paydayCheck(30000, 140000, null), { keep: 170000, remaining: null })
  assert.deepEqual(paydayCheck(30000, 140000, 200000), { keep: 170000, remaining: 30000 })
  assert.equal(paydayCheck(30000, 140000, 150000).remaining, -20000)
  assert.equal(paydayCheck(0, 140000, 0).remaining, -140000)
  assert.deepEqual(getBudgetCashflow({ ...data, checkingCushionCents: 30000 }), getBudgetCashflow(data))
})

test('changed reserves and income reopen a confirmed plan even when they offset one another', () => {
  const basis = getPaycheckPlanBasis(base, getBudgetCashflow(base))
  const paycheckPlan = { basis, firstShare: 50, allocations: { goal: 20000 } }
  const same = { ...base, paycheckPlan, checkingCushionCents: 50000 }
  assert.ok(getConfirmedPaycheckPlan(same, getBudgetCashflow(same), true))
  const changed = { ...same, ...extras, additionalIncome: [{ label: 'Rent', amount: 350, frequency: 'monthly' }] }
  assert.equal(getBudgetCashflow(changed).availableCents, getBudgetCashflow(base).availableCents)
  assert.equal(getConfirmedPaycheckPlan(changed, getBudgetCashflow(changed), true), null)
  const goal = { name: 'House', amount: 60000, timeframe: 5 }
  for (const unpaidLeave of [null, { days: 10, workdays: 5 }]) {
    const withGoal = { ...changed, investingGoals: [goal], unpaidLeave }
    const basis = getPaycheckPlanBasis(withGoal, getBudgetCashflow(withGoal))
    const updated = { ...withGoal, investingGoals: [{ ...goal, savedCents: 30000 }], paycheckPlan: { ...paycheckPlan, basis } }
    assert.ok(getGoalPlanChange(updated))
  }
})

test('old transfers based on three biweekly checks per month are marked for review', () => {
  const saved = { amount: 30000, basis: JSON.stringify(['Other goals', 30000, 'biweekly', [10000], null]) }
  const [task] = scheduleTasks({ ...base, actionProgress: { schedules: { goal: saved } } }, { allocations: { goal: 30000 } }, [])
  assert.equal(task.changed, true)
  assert.equal(task.done, false)
  assert.deepEqual(task.amounts, [13846])
})
