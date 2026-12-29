import assert from 'node:assert/strict'
import test from 'node:test'
import { getBudgetCashflow } from '@/utils/budgetMath'
import { getFinancialProgress } from '@/utils/financialProgress'
import { getFlightPlan } from '@/utils/flightPlan'
import { getPlanStatus, implementationFields } from '@/utils/planStatus'
import { getPaycheckPlanBasis } from '@/utils/paycheckPlan'

const budgetQuestions = ['Work and age', 'Monthly spending', 'Debt', 'Income']
const section = (id, names, stale = []) => ({
  id,
  steps: names.map((name) => ({ name })),
  answered: names.map((_, index) => index),
  stale,
})
const score = (data, sections) => getFinancialProgress(data, getFlightPlan(data), sections).score

test('the score uses confirmed answers and ignores stale ones', () => {
  const data = { hasDebt: false, hasEmployer401k: false }
  assert.equal(score(data, []), 0)
  assert.equal(score(data, [section('budget', budgetQuestions)]), 38)
  assert.equal(score(data, [section('budget', budgetQuestions, [0, 2, 3])]), 0)
})

test('paying off the last high-interest debt raises the score when the debt milestone disappears', () => {
  const sections = [section('budget', budgetQuestions)]
  const data = { hasDebt: true, debts: [{ balance: 1000, apr: 20 }] }
  assert.equal(score(data, sections), 13)
  assert.equal(score({ ...data, hasDebt: false, debts: [] }, sections), 25)
})

test('reaching savings targets adds points without requiring a particular institution', () => {
  const sections = [section('emergencyFund', ['Your goal', 'What you have now'])]
  const data = { hasEmergencyFund: true, emergencyFundGoal: 5000, existingEmergencyFundInstitution: 'Other' }
  assert.equal(score({ ...data, emergencyFundCurrentAmount: 500 }, sections), 0)
  assert.equal(score({ ...data, emergencyFundCurrentAmount: 1000 }, sections), 13)
  assert.equal(score({ ...data, emergencyFundCurrentAmount: 5000 }, sections), 25)
})

test('milestones can reach 100 with a short-term savings goal and no brokerage selection', () => {
  const sections = [
    section('budget', budgetQuestions),
    section('emergencyFund', ['Your goal', 'What you have now']),
    section('retirement', ['Other retirement savings', '401(k) details']),
    section('investing', ['Your goal']),
  ]
  const data = {
    hasDebt: false,
    hasEmergencyFund: true,
    emergencyFundGoal: 5000,
    emergencyFundCurrentAmount: 5000,
    hasEmployer401k: true,
    companyMatch: 5,
    userContribution: 8,
    contributesToOtherRetirementAccount: true,
    otherRetirementAccountPercent: 5,
    willMaxRothIRA: true,
    investingGoals: [{ name: 'Home', amount: 15000, timeframe: '<1' }],
  }
  assert.equal(score(data, sections), 100)
  const goal = data.investingGoals[0]
  assert.equal(score({ ...data, investingGoals: [{ ...goal, timeframe: '8', approach: 'cash' }] }, sections), 100)
  assert.equal(score({ ...data, investingGoals: [{ ...goal, approach: 'brokerage' }] }, sections), 88)
  const brokerage = { ...data, investingGoals: [{ ...goal, approach: 'brokerage' }], riskTolerance: 5 }
  assert.equal(score(brokerage, sections), 88)
  assert.equal(score({ ...brokerage, investmentMethod: 'self-directed' }, sections), 100)
  assert.equal(score({ ...data, willMaxRothIRA: false }, sections), 88)
})


// Somebody who pays their own taxes has no employer match to capture, and the
// rung used to hand them a tick for one anyway — `hasEmployer401k === false`
// satisfied "Use your available employer match", so a self-employed visitor
// was credited with a milestone they can never reach, under a label for
// something they do not have. What belongs at that rung for them is holding
// their own tax back.
const selfEmployed = {
  employment: 'self-employed',
  netMonthlyIncome: 4000,
  grossMonthlyIncome: 6000,
  monthlyExpenses: 3000,
  hasDebt: false,
  payFrequency: 'monthly',
}

const labels = (data, sections) =>
  getFinancialProgress(data, getFlightPlan(data), sections).checkpoints.map(({ label }) => label)

const checkpoint = (data, sections, label) =>
  getFinancialProgress(data, getFlightPlan(data), sections).checkpoints.find((c) => c.label === label)

test('paying your own taxes replaces the employer-match rung instead of passing it for free', () => {
  const sections = [section('budget', budgetQuestions)]
  assert.ok(!labels(selfEmployed, sections).includes('Use your available employer match'))
  assert.ok(labels(selfEmployed, sections).includes('Set aside money for your own taxes'))

  // Still eight rungs: the ladder is a priority order, so this is a swap, not
  // a ninth milestone bolted on for everybody.
  assert.equal(labels(selfEmployed, sections).length, 8)
  assert.equal(labels({ hasDebt: false, hasEmployer401k: false }, sections).length, 8)

  // Someone whose tax is withheld keeps the match rung.
  assert.ok(labels({ ...selfEmployed, taxesWithheld: true }, sections).includes('Use your available employer match'))
})

test('the tax rung is reached by actually setting the money aside, not by answering the question', () => {
  // Retirement included so every case below turns on the amount alone: a
  // set-aside that differs from the estimate makes the plan need its timing
  // confirmation, and that needs the retirement answer — without it even an
  // over-funded plan comes back unconfirmed, which would test plumbing
  // rather than the rung.
  const sections = [section('budget', budgetQuestions), section('retirement', ['Other retirement savings'])]
  const label = 'Set aside money for your own taxes'
  // Answering Income tells us what is owed. It does not hold any of it back.
  assert.equal(checkpoint(selfEmployed, sections, label).reached, false)

  const cashflow = getBudgetCashflow(selfEmployed)
  const owed = Math.round(cashflow.tax * 100)
  assert.ok(owed > 0, 'the fixture should owe its own tax')

  const confirm = (tax) => ({
    ...selfEmployed,
    paycheckPlan: { basis: getPaycheckPlanBasis(selfEmployed, cashflow), firstShare: 50, allocations: { tax } },
  })
  const report = tax => {
    const data = confirm(tax)
    const { items } = getPlanStatus(data, cashflow, data.paycheckPlan.allocations)
    return { ...data, ...implementationFields(data, items, { tax }) }
  }
  assert.equal(checkpoint(confirm(owed), sections, label).reached, false)
  // Short of the estimate is not reached — a partial set-aside is the April
  // bill this rung exists to prevent.
  assert.equal(checkpoint(report(owed - 1), sections, label).reached, false)
  assert.equal(checkpoint(report(owed), sections, label).reached, true)
  assert.equal(checkpoint(report(owed + 50000), sections, label).reached, true)

  // An unanswered Income step leaves nothing to size the set-aside against.
  assert.equal(checkpoint(report(owed), [], label).reached, false)

  // And the rung is not satisfied by a plan that has gone stale: the basis
  // changes with the figures it was built from, so a pay rise reopens it.
  const stalePlan = { ...report(owed), grossMonthlyIncome: 7000 }
  assert.equal(checkpoint(stalePlan, sections, label).reached, false)
})

test('the retirement score changes with reported contributions, independent of a confirmed split', () => {
  const sections = [section('budget', budgetQuestions), section('retirement', ['Other retirement savings', '401(k) details'])]
  const data = { grossMonthlyIncome: 6000, netMonthlyIncome: 4300, monthlyExpenses: 2000, hasDebt: false,
    hasEmployer401k: true, userContribution: 7.5, companyMatch: 0, contributesToOtherRetirementAccount: false }
  const cashflow = getBudgetCashflow(data)
  const allocations = { retirement: 45000, emergency: 5000 }
  const confirmed = { ...data, paycheckPlan: { firstShare: 50, allocations, basis: getPaycheckPlanBasis(data, cashflow) } }
  const { items } = getPlanStatus(confirmed, cashflow, allocations)
  const label = 'Reach the plan’s retirement savings target'
  const reached = current => checkpoint({ ...confirmed, ...implementationFields(confirmed, items, current) }, sections, label).reached
  assert.equal(checkpoint(confirmed, sections, label).reached, false)
  assert.equal(reached({ emergency: 5000, retirement: 0 }), false)
  assert.equal(reached({ emergency: 0, retirement: 45000 }), true)
  assert.equal(reached({ emergency: 5000, retirement: 44999 }), false)
})
