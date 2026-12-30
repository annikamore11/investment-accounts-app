import assert from 'node:assert/strict'
import test from 'node:test'
import { getGoalTimeline } from '@/utils/accountSetup'
import { getBudgetCashflow } from '@/utils/budgetMath'
import { getPlanFocus } from '@/utils/planFocus'
import {
  displayPlanAmount, getAutomationSchedule, getTransferTiming, getConfirmedPaycheckPlan, getExampleSplit, getPaycheckPlanBasis,
  getGoalPlanChange, getPaycheckDraft, getPaycheckAmounts, getPaycheckBuckets, getPaycheckPlanState, getTakeHomeBreakdown, isCurrentPaycheckPlan, parseBalanceCents, parsePlanAmount,
  toMonthlyPlanCents,
} from '@/utils/paycheckPlan'

const journey = { netMonthlyIncome: 4000, grossMonthlyIncome: 5000, monthlyExpenses: 3700, hasDebt: false, payFrequency: 'semimonthly' }

test('paycheck editing converts to monthly cents without changing untouched monthly amounts', () => {
  assert.equal(displayPlanAmount('1400', 1, 4.33), '323.33')
  assert.equal(toMonthlyPlanCents('1400', 1), 140000)
  assert.equal(toMonthlyPlanCents('323.33', 4.33), 140002)
  assert.equal(toMonthlyPlanCents('25.50', 4.33), 11042)
  assert.equal(displayPlanAmount('25.50', 4.33, 1), '110.42')
  assert.equal(displayPlanAmount('25.50', 4.33, 4.33), '25.50')
  assert.equal(displayPlanAmount('110.42', 1, 4.33), '25.50')
  assert.equal(displayPlanAmount('4.123', 4.33, 1), '4.123')
})

test('optional balances accept dollar amounts and distinguish zero from an unanswered question', () => {
  assert.equal(parseBalanceCents('0'), 0)
  assert.equal(parseBalanceCents(' $12,345.67 '), 1234567)
  assert.equal(parseBalanceCents('100000.5'), 10000050)
  for (const value of ['', ' ', '$', '-1', '1,23', '4.333', '1e4']) assert.equal(parseBalanceCents(value), null)
})

test('cash flow distinguishes missing, balanced, and negative budgets', () => {
  assert.equal(getBudgetCashflow({}).status, 'unknown')
  assert.equal(getBudgetCashflow(journey).availableCents, 30000)
  assert.equal(getBudgetCashflow({ ...journey, monthlyExpenses: 4000 }).status, 'balanced')
  assert.equal(getBudgetCashflow({ ...journey, monthlyExpenses: 4100 }).status, 'shortfall')
  assert.equal(getBudgetCashflow(journey, { reviewSteps: [{ name: 'Debt' }] }).hasDebtInfo, false)
  assert.equal(getBudgetCashflow(journey, { reviewSteps: [{ name: 'Income' }] }).status, 'unknown')
})

test('Automation needs a current confirmed Paycheck Plan, including when no extra transfers are planned', () => {
  const retirement = { id: 'retirement', steps: [{ name: 'Other retirement savings' }], answered: [0], stale: [] }
  const state = (data, section = retirement) => getPaycheckPlanState(data, [section]).confirmedPlan
  const data = { ...journey, hasEmployer401k: false }
  assert.equal(state(data), null)

  const paycheckPlan = { allocations: {}, firstShare: 50, basis: getPaycheckPlanBasis(data, getBudgetCashflow(data)) }
  assert.ok(state({ ...data, paycheckPlan }))
  assert.equal(state({ ...data, paycheckPlan, monthlyExpenses: 3800 }), null)

  const withTransfers = { ...data, paycheckPlan: { ...paycheckPlan, allocations: { emergency: 5000 } } }
  assert.equal(state(withTransfers).allocations.emergency, 5000)
  assert.equal(state(withTransfers, { ...retirement, stale: [0] }), null)
})

test('Home handles a known shortfall or zero before assessments or choosing a focus', () => {
  for (const [monthlyExpenses, view] of [[4000, 'paycheck-plan'], [4100, 'pay']]) {
    const result = getPlanFocus({ journeyData: { ...journey, monthlyExpenses }, plan: { tiers: [] } })
    assert.equal(result.topic, 'budget')
    assert.equal(result.view, view)
  }
})

test('Home takes a named savings goal from its setup question to a paycheck allocation and then Automation', () => {
  const journeyData = { ...journey, planFocus: { kind: 'goal' } }
  const next = (data) => getPlanFocus({
    journeyData: data,
    plan: { tiers: [] },
    sectionComplete: { emergencyFund: true, retirement: true, investing: true },
    retirementKnown: true,
  })

  assert.equal(next(journeyData).step, 'Your goal')

  const withGoal = { ...journeyData, investingGoals: [{ name: 'Home', amount: 12000, timeframe: '5' }] }
  assert.equal(next({ ...withGoal, hasEmergencyFund: false, contributesToOtherRetirementAccount: false }).topic, 'emergencyFund')
  assert.equal(next({ ...withGoal, hasEmergencyFund: true, contributesToOtherRetirementAccount: false }).topic, 'retirement')
  assert.equal(next(withGoal).view, 'account-setup')

  const withAccount = { ...withGoal, goalAccountSetup: { type: 'cash', status: 'ready', startingCents: 0 } }
  assert.equal(next(withAccount).view, 'paycheck-plan')
  assert.equal(next(withAccount).step, undefined)

  const basis = getPaycheckPlanBasis(withAccount, getBudgetCashflow(withAccount))
  const paycheckPlan = { allocations: { goal: 10000 }, firstShare: 50, basis }
  assert.equal(next({ ...withAccount, paycheckPlan }).topic, 'automation')
  assert.equal(next({ ...withAccount, paycheckPlan, contributesToOtherRetirementAccount: false }).topic, 'retirement')
  assert.equal(next({ ...withAccount, paycheckPlan, contributesToOtherRetirementAccount: false, rothIraSetupDeferred: true }).topic, 'automation')
  assert.equal(next({ ...withAccount, paycheckPlan, contributesToOtherRetirementAccount: true, otherRetirementAccountPercent: 0 }).topic, 'automation')
  assert.equal(next({ ...withAccount, paycheckPlan: { ...paycheckPlan, allocations: { goal: 0 } } }).view, 'paycheck-plan')
  assert.equal(next({ ...withAccount, paycheckPlan, monthlyExpenses: 3900 }).view, 'paycheck-plan')
})

test('editable examples leave some money in checking and never assume more than the budget', () => {
  assert.deepEqual(getExampleSplit(30000, 'retirement', true, true), { emergency: 4500, retirement: 18000, goal: 4500 })
  assert.deepEqual(getExampleSplit(30000, 'retirement', false, false), { emergency: 0, retirement: 18000, goal: 0 })
  assert.deepEqual(getExampleSplit(-1000, 'goal', true, true), { emergency: 0, retirement: 0, goal: 0 })
  assert.equal(parsePlanAmount('1.27'), 127)
  assert.equal(parsePlanAmount(''), 0)
  for (const value of ['-1', '1.234', '.', 'Infinity', '1e3']) assert.equal(parsePlanAmount(value), null)
})

test('twice-monthly transfers keep the selected paychecks, including identical amounts and zero splits', () => {
  const timing = share => getTransferTiming('semimonthly', getAutomationSchedule(85000, 'semimonthly', share))
  assert.deepEqual(timing(30).entries.map(row => row.cents), [25500, 59500])
  assert.deepEqual(timing(50).entries.map(row => row.cents), [42500, 42500])
  assert.deepEqual(timing(0).entries, [{ cents: 85000, label: 'After the second paycheck' }])
  assert.deepEqual(timing(100).entries, [{ cents: 85000, label: 'After the first paycheck' }])
  assert.equal(timing(0).choices[0].label, 'One monthly transfer')
  assert.equal(timing(50).choices[0].label, 'Two monthly transfers')
})

test('irregular pay shows one monthly target and leads with one-time transfers', () => {
  const timing = getTransferTiming('irregular', [85000])
  assert.deepEqual(timing.entries, [{ cents: 85000, label: 'Monthly target' }])
  assert.deepEqual(timing.choices.map(choice => choice.value), ['manual', 'automatic'])
  for (const frequency of ['monthly', 'weekly', 'biweekly']) assert.equal(getTransferTiming(frequency, [85000]), null)
})

test('twice-monthly splits preserve cents and weekly and biweekly transfers cover the annual target', () => {
  assert.deepEqual(getAutomationSchedule(10001, 'semimonthly', 20), [2000, 8001])
  assert.deepEqual(getAutomationSchedule(10001, 'weekly', 50), [2308])
  assert.deepEqual(getAutomationSchedule(10001, 'biweekly', 50), [4616])
  assert.deepEqual(getAutomationSchedule(30000, 'biweekly', 50), [13846])
  assert.deepEqual(getAutomationSchedule(10001, 'irregular', 50), [10001])
})

test('budget or cadence changes require review even when the amount available stays the same', () => {
  const cashflow = getBudgetCashflow(journey)
  const basis = getPaycheckPlanBasis(journey, cashflow)
  const saved = { allocations: { emergency: 5000, retirement: 15000, goal: 0 }, firstShare: 30, basis }
  assert.ok(isCurrentPaycheckPlan(saved, basis, cashflow))
  for (const updated of [{ ...journey, payFrequency: 'weekly' }, { ...journey, netMonthlyIncome: 4100, monthlyExpenses: 3800 }]) {
    const updatedFlow = getBudgetCashflow(updated)
    assert.equal(updatedFlow.availableCents, cashflow.availableCents)
    assert.equal(isCurrentPaycheckPlan(saved, getPaycheckPlanBasis(updated, updatedFlow), updatedFlow), false)
  }
  assert.equal(isCurrentPaycheckPlan({ ...saved, allocations: { ...saved.allocations, retirement: 50000 } }, basis, cashflow), false)
})

test('the confirmed take-home split counts Roth IRA once and shows only unassigned money as the checking buffer', () => {
  const data = {
    ...journey,
    monthlyExpenses: 2500,
    hasDebt: true,
    debts: [{ minPayment: 300 }],
    contributesToOtherRetirementAccount: true,
    otherRetirementAccountPercent: 4,
  }
  const cashflow = getBudgetCashflow(data)
  data.paycheckPlan = {
    basis: getPaycheckPlanBasis(data, cashflow),
    firstShare: 40,
    allocations: { emergency: 10000, retirement: 20000, goal: 30000 },
  }
  assert.equal(getConfirmedPaycheckPlan(data, cashflow, false), null)
  const plan = getConfirmedPaycheckPlan(data, cashflow, true)
  const split = getTakeHomeBreakdown(cashflow, plan.allocations, 'Home')
  assert.equal(split.takeHomeCents, 400000)
  assert.equal(split.rows.find(({ id }) => id === 'roth').cents, 20000)
  assert.equal(split.rows.find(({ id }) => id === 'goal').label, 'Home')
  assert.equal(split.bufferCents, 40000)
  assert.equal(split.bufferCents + split.rows.reduce((sum, row) => sum + row.cents, 0), split.takeHomeCents)
})

test('average paycheck amounts reconcile to a zero checking buffer when the full month is assigned', () => {
  const flow = getBudgetCashflow({ ...journey, netMonthlyIncome: 401.01, monthlyExpenses: 200.25 })
  const split = getTakeHomeBreakdown(flow, { emergency: 10038, retirement: 10038 }, undefined, 2.17)
  assert.equal(split.rows.reduce((sum, row) => sum + row.cents, 0), split.takeHomeCents)
  assert.equal(split.bufferCents, 0)
})

test('self-employed plans prefill taxes and Roth and apply edited amounts once', () => {
  const data = {
    ...journey,
    employment: 'self-employed',
    grossMonthlyIncome: 5400,
    monthlyExpenses: 2800,
    contributesToOtherRetirementAccount: true,
    otherRetirementAccountPercent: 5,
  }
  const flow = getBudgetCashflow(data)
  assert.deepEqual(getPaycheckBuckets(flow).map(({ id }) => id), ['tax', 'roth', 'retirement', 'emergency', 'goal'])
  assert.deepEqual(getPaycheckAmounts(flow), { tax: 140000, roth: 27000, retirement: 0, emergency: 0, goal: 0 })
  assert.equal(getTakeHomeBreakdown(flow).bufferCents, flow.availableCents)

  const allocations = { tax: 150000, roth: 30000, retirement: 15000, emergency: 10000, goal: 5000 }
  data.paycheckPlan = { basis: getPaycheckPlanBasis(data, flow), firstShare: 50, allocations }
  const confirmed = getConfirmedPaycheckPlan(data, flow, true)
  const breakdown = getTakeHomeBreakdown(flow, confirmed.allocations)
  assert.equal(breakdown.takeHomeCents, 540000)
  assert.deepEqual(breakdown.rows.filter(({ id }) => id === 'tax' || id === 'roth').map(({ cents }) => cents), [150000, 30000])
  assert.equal(breakdown.bufferCents, 50000)
})

test('older self-employed plans inherit the existing set-asides and edits can resolve a shortfall', () => {
  const data = { ...journey, employment: 'self-employed', monthlyExpenses: 4100 }
  const flow = getBudgetCashflow(data)
  const basis = getPaycheckPlanBasis(data, flow)
  assert.equal(flow.status, 'shortfall')
  const allocations = { emergency: 0, retirement: 0, goal: 0 }
  data.paycheckPlan = { basis, firstShare: 50, allocations }
  assert.equal(getConfirmedPaycheckPlan(data, flow, true), null)
  data.paycheckPlan.allocations = { ...allocations, tax: 90000 }
  assert.equal(getTakeHomeBreakdown(flow, getConfirmedPaycheckPlan(data, flow, true).allocations).bufferCents, 0)

  const earlier = { ...data, monthlyExpenses: 3800 }
  const earlierFlow = getBudgetCashflow(earlier)
  earlier.paycheckPlan = { basis: getPaycheckPlanBasis(earlier, earlierFlow), firstShare: 50, allocations }
  assert.equal(getConfirmedPaycheckPlan(earlier, earlierFlow, false).allocations.tax, 100000)
})

test('shortening a down payment timeline updates the draft while preserving the confirmed snapshot', () => {
  const goal = { name: 'Down payment', amount: 24000, timeframe: '4' }
  const original = { ...journey, monthlyExpenses: 2500, investingGoals: [goal] }
  const cashflow = getBudgetCashflow(original)
  const paycheckPlan = {
    basis: getPaycheckPlanBasis(original, cashflow),
    allocations: { goal: 50000, retirement: 15000, emergency: 10000 }, firstShare: 50,
  }
  const changed = { ...original, paycheckPlan, investingGoals: [{ ...goal, timeframe: '2' }] }
  assert.equal(getGoalPlanChange({ ...original, paycheckPlan }), null)
  assert.match(getGoalPlanChange(changed).message, /from \$500 to \$1,000/)
  assert.equal(getConfirmedPaycheckPlan(changed, cashflow, true), null)
  const draft = getPaycheckDraft(changed, cashflow)
  assert.equal(draft.goal, 100000)
  assert.equal(draft.emergency, 10000)
  assert.equal(draft.retirement, 15000)
  assert.equal(paycheckPlan.allocations.goal, 50000)

  const confirmed = { ...changed, paycheckPlan: { ...paycheckPlan, allocations: draft, basis: getPaycheckPlanBasis(changed, cashflow) } }
  assert.equal(getGoalPlanChange(confirmed), null)
  assert.equal(getConfirmedPaycheckPlan(confirmed, cashflow, true).allocations.goal, 100000)
})

test('a goal update keeps custom amounts, other priorities and the budget intact', () => {
  const goal = { name: 'Car', amount: '12000', timeframe: '5' }
  const original = { ...journey, investingGoals: [goal] }
  const cashflow = getBudgetCashflow(original)
  const basis = getPaycheckPlanBasis(original, cashflow)
  const revise = (amount, timeframe) => ({
    ...original, investingGoals: [{ ...goal, timeframe }],
    paycheckPlan: { basis, firstShare: 50, allocations: { goal: amount, emergency: 4000 } },
  })
  assert.equal(getPaycheckDraft(revise(8000, '4'), cashflow).goal, 8000)
  assert.equal(getPaycheckDraft(revise(20000, '2'), cashflow).goal, 20000)
  assert.equal(getPaycheckDraft(revise(20000, 'none'), cashflow).goal, 20000)
  assert.equal(getPaycheckDraft(revise(20000, '4'), cashflow).goal, 25000)
  assert.equal(getGoalPlanChange({ ...original, paycheckPlan: { basis: 'old' } }), null)
})

test('goal targets use only money already saved for that goal, including cents', () => {
  const goal = { name: 'Down payment', amount: '24000', timeframe: '4' }
  assert.equal(getGoalTimeline(goal).monthlyTarget, 500)
  const partial = { ...goal, savedCents: 480000 }
  assert.equal(getGoalTimeline(partial).remainingCents, 1920000)
  assert.equal(getGoalTimeline(partial).monthlyTarget, 400)
  assert.equal(getGoalTimeline({ ...partial, savedCents: 479999 }).monthlyTarget, 401)
  for (const timeframe of ['<1', 'none']) {
    assert.equal(getGoalTimeline({ ...partial, timeframe }).monthlyTarget, null)
    assert.equal(getGoalTimeline({ ...partial, timeframe }).remainingCents, 1920000)
  }
  for (const savedCents of [2400000, 2500000]) {
    const funded = getGoalTimeline({ ...goal, savedCents })
    assert.equal(funded.remainingCents, 0)
    assert.equal(funded.monthlyTarget, 0)
  }
})

test('new goal balances update the draft without rewriting confirmed transfers or counting retirement savings', () => {
  const goal = { name: 'Down payment', amount: 24000, timeframe: '4' }
  const original = { ...journey, monthlyExpenses: 2500, investingGoals: [goal] }
  const flow = getBudgetCashflow(original)
  const basis = getPaycheckPlanBasis(original, flow)
  const paycheckPlan = { basis, firstShare: 50, allocations: { goal: 50000, retirement: 7000 } }
  const update = (savedCents) => ({
    ...original, paycheckPlan, retirementBalanceCents: 1500000, investingGoals: [{ ...goal, savedCents }],
  })
  assert.equal(JSON.parse(basis).length, 14)
  for (const savedCents of [null, 0]) {
    assert.equal(getGoalPlanChange(update(savedCents)), null)
    assert.ok(getConfirmedPaycheckPlan(update(savedCents), flow, true))
  }
  const changed = update(480000)
  assert.equal(getConfirmedPaycheckPlan(changed, flow, true), null)
  assert.match(getGoalPlanChange(changed).message, /from \$500 to \$400/)
  const draft = getPaycheckDraft(changed, flow)
  assert.equal(draft.goal, 40000)
  assert.equal(draft.retirement, 7000)
  assert.equal(paycheckPlan.allocations.goal, 50000)
  const confirmed = { ...paycheckPlan, basis: getPaycheckPlanBasis(changed, flow), allocations: draft }
  assert.equal(getGoalPlanChange({ ...changed, paycheckPlan: confirmed }), null)
  assert.equal(getPaycheckDraft({ ...update(2400000), paycheckPlan: confirmed }, flow).goal, 0)
  assert.equal(getPaycheckDraft({ ...update(null), paycheckPlan: confirmed }, flow).goal, 50000)
  const custom = { ...paycheckPlan, allocations: { goal: 25000 } }
  assert.equal(getPaycheckDraft({ ...changed, paycheckPlan: custom }, flow).goal, 25000)
})
