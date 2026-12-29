import test from 'node:test'
import assert from 'node:assert/strict'
import { goalProjection, monthlyBudget, planAnalytics, scheduleSummary } from '@/utils/planAnalytics'

const data = { emergencyFundCurrentAmount: 2500, emergencyFundGoal: 7800, grossMonthlyIncome: 7500 }
const flow = { gross: 7500, net: 5138, tax: 2362, taxesWithheld: false, expenses: 2600, debtMinPayments: 0, hasDebtInfo: true, iraMonthly: 0 }
const amounts = { tax: 236200, emergency: 20000, goal: 10000, roth: 40000 }

test('the completed snapshot includes current contributions without assuming future deposits', () => {
  const current = { ...data, investingGoals: [{ savedCents: 10000, amount: 1200, timeframe: 1 }] }
  const { budget, retirement, goal, emergency } = planAnalytics(current, { ...flow, iraMonthly: 150 }, undefined, true)
  assert.equal(budget.savings, 15000)
  assert.equal(budget.buffer, 238800)
  assert.equal(retirement.rothCents, 15000)
  assert.equal(retirement.extraCents, 0)
  assert.equal(emergency.monthly, null)
  assert.equal(goal.saved, 10000)
  assert.equal(goal.monthlyCents, null)
  assert.equal(goal.projected, null)
  assert.equal(goal.gap, null)
})

test('unconfirmed budgets distinguish missing answers from a real shortfall', () => {
  const unknown = { ...flow, status: 'unknown', hasIncome: false, hasDebtInfo: false }
  const missing = planAnalytics(data, unknown, undefined, true)
  assert.equal(missing.budget.buffer, null)
  assert.equal(missing.budget.takeHome, null)
  assert.equal(missing.budget.debt, null)
  assert.equal(missing.retirement, null)
  const short = planAnalytics(data, { ...flow, net: 2500, status: 'shortfall' }, undefined, true)
  assert.equal(short.budget.buffer, -10000)
})

test('omitted zero rows do not distort take-home pay, remaining money or months covered', () => {
  const { budget, emergency, retirement } = planAnalytics(data, flow, amounts, true)
  assert.deepEqual(budget, { takeHome: 513800, living: 260000, debt: 0, savings: 70000, buffer: 183800 })
  assert.equal(emergency.covered, 2500 / 2600)
  assert.equal(emergency.goalMonths, 3)
  assert.equal(emergency.monthsLeft, 27)
  assert.ok(Math.abs(retirement.plannedRate - 400 / 7500 * 100) < 1e-10)
  const noTransfers = planAnalytics(data, flow, {}, true)
  assert.equal(noTransfers.budget.savings, 0)
  assert.equal(noTransfers.emergency.monthsLeft, null)
})

test('debt and the confirmed tax amount count once, and planned retirement includes the match', () => {
  const employee = { ...data, hasEmployer401k: true, userContribution: 6, companyMatch: 3 }
  const result = planAnalytics(employee, { ...flow, debtMinPayments: 400 }, { ...amounts, tax: 240000 }, true)
  assert.equal(result.budget.takeHome, 510000)
  assert.equal(result.budget.buffer, 140000)
  assert.equal(result.emergency.covered, 2500 / 3000)
  assert.equal(result.retirement.matchCents, 22500)
  assert.equal(result.retirement.ownMonthlyCents, 85000)
})

test('missing answers stay unknown and reaching the emergency target stops the countdown', () => {
  const blank = planAnalytics({ ...data, emergencyFundCurrentAmount: '' }, flow, amounts, false)
  assert.equal(blank.emergency.covered, null)
  assert.equal(blank.emergency.monthsLeft, null)
  assert.equal(blank.retirement, null)
  const funded = planAnalytics({ ...data, emergencyFundCurrentAmount: 8000 }, { ...flow, hasDebtInfo: false }, amounts, true)
  assert.equal(funded.emergency.covered, null)
  assert.equal(funded.emergency.left, 0)
  assert.equal(funded.emergency.monthsLeft, 0)
})

test('goal projections count only deposits, distinguish zero from missing, and handle cents', () => {
  const goal = { name: 'Home', savedCents: 240000, amount: '24000', timeframe: '4' }
  const result = goalProjection(goal, 10000)
  assert.equal(result.projected, 720000)
  assert.equal(result.gap, 35000)
  assert.equal(goalProjection(goal, 45000).gap, 0)
  assert.equal(goalProjection({ ...goal, savedCents: 0 }, 0).projected, 0)
  assert.equal(goalProjection({ ...goal, savedCents: null }, 10000).projected, null)
  for (const timeframe of ['none', '<1', '']) {
    assert.equal(goalProjection({ ...goal, timeframe }, 10000).gap, null)
  }
  const partial = { savedCents: 0, amount: '100', timeframe: '0.5' }
  assert.equal(goalProjection(partial, 1667).gap, 0)
  assert.equal(goalProjection(partial, 1666).gap, 1)
})

test('automation separates manual purchases from manual deposits and ignores stopped transfers', () => {
  const tasks = scheduleSummary([
    { amount: 100, previous: { method: 'automatic', buy: 'manual' } },
    { amount: 200, previous: { method: 'manual', buy: 'automatic' } },
    { amount: 0, previous: { method: 'stopped' } },
    { amount: 6, payroll: true, previous: { method: 'automatic' } },
  ])
  assert.deepEqual(tasks.map(task => task.status), ['Buy manually', 'Transfer manually', 'Automatic'])
  assert.deepEqual(tasks.map(task => task.needsAction), [true, true, false])
})

test('Home includes each monthly obligation once and waits for debt details before showing a balance', () => {
  const budget = { ...flow, net: 3000, expenses: 2800, debtMinPayments: 200 }
  assert.deepEqual(monthlyBudget(budget), { takeHome: 300000, living: 280000, debt: 20000, savings: 0, buffer: 0 })
  assert.equal(monthlyBudget({ ...budget, hasDebtInfo: false }).buffer, null)
  const gap = { ...budget, iraMonthly: 35, expenses: 3100 }
  assert.equal(monthlyBudget(gap).buffer, -33500)
  assert.deepEqual(monthlyBudget(gap), planAnalytics(data, gap).budget)
})
