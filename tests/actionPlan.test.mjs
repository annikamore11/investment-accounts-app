import test from 'node:test'
import assert from 'node:assert/strict'
import { getActionPlan, investmentAccounts, investmentNextStep, investmentReviewFields, savedInvestmentReview, scheduleTasks } from '@/utils/actionPlan'
import { downPaymentReview } from '@/utils/goalAccount'
import { deferFidelityAccount, fidelityTasks } from '@/utils/fidelitySetup'

const plan = {
  allocations: { roth: 40000, emergency: 20000, retirement: 0, goal: 10000 },
  firstShare: 60,
}
const data = {
  riskTolerance: 5, investmentMethod: 'self-directed',
  payFrequency: 'semimonthly', hasEmergencyFund: true, existingEmergencyFundType: 'money-market',
  contributesToOtherRetirementAccount: true, rothIraInstitution: 'Fidelity',
  rothInvestmentPlan: { provider: 'Fidelity', choices: [{ type: 'Target-date fund', name: 'Sample', percent: 100 }] },
  retirementInvestmentChecks: { roth: { provider: 'Fidelity', method: 'manual' } },
  goalAccountSetup: { type: 'brokerage', status: 'ready', location: 'fidelity', provider: 'fidelity', investments: { status: 'not-yet' } },
  investingGoals: [{ name: 'Home', timeframe: '5', approach: 'brokerage' }],
}
const reviews = items => Object.fromEntries(items.map(item => [item.id, item.basis]))
const completed = {
  ...data,
  actionProgress: {
    investments: reviews(investmentAccounts(data)),
    schedules: Object.fromEntries(scheduleTasks(data, plan).map(task => [task.id, {
      amount: task.amount, basis: task.basis, method: 'manual', buy: 'manual',
    }])),
  },
}

test('existing accounts skip setup and stay available for review without a bank confirmation', () => {
  assert.equal(getActionPlan(data, null).current, 0)
  const ready = getActionPlan(data, plan)
  assert.equal(ready.current, 2)
  assert.equal(ready.steps[1].done, true)
  assert.match(ready.steps[1].label, /all set/)
  assert.deepEqual(ready.accounts.map(account => account.id), ['emergency', 'roth', 'goal'])
  const reviewed = { ...data, actionProgress: { ...completed.actionProgress, schedules: {} } }
  assert.equal(getActionPlan(reviewed, plan).current, 3)
  assert.equal(getActionPlan(completed, plan).completed, true)
  assert.equal(getActionPlan(completed, null).completed, false)
})

test('editing or stopping one payment leaves the other confirmations alone', () => {
  for (const roth of [30000, 0]) {
    const updated = getActionPlan(completed, { ...plan, allocations: { ...plan.allocations, roth } })
    assert.equal(updated.current, 3)
    assert.deepEqual(updated.schedules.filter(item => item.changed).map(item => item.id), ['roth'])
    assert.deepEqual(updated.schedules.find(item => item.id === 'roth').amounts, [roth * .6, roth * .4])
    assert.equal(updated.steps[3].progress, 67)
  }
  const changed = getActionPlan({ ...completed, retirementInvestmentChecks: {} }, plan)
  assert.equal(changed.current, 3)
})

test('fund and provider changes reopen investment review without requesting setup', () => {
  const updated = getActionPlan({ ...completed, rothInvestmentPlan: null }, plan)
  assert.equal(updated.current, 2)
  assert.deepEqual(updated.accounts.filter(item => item.changed).map(item => item.id), ['roth'])
  assert.deepEqual(updated.schedules.filter(item => item.changed).map(item => item.id), ['roth'])
  assert.equal(getActionPlan({ ...completed, rothIraInstitution: 'Other' }, plan).current, 2)
})

test('changing risk or strategy only reopens the goal review and its schedule', () => {
  for (const change of [{ riskTolerance: 9 }, { investmentMethod: 'managed' }]) {
    const updated = getActionPlan({ ...completed, ...change }, plan)
    assert.equal(updated.current, 2)
    assert.deepEqual(updated.accounts.filter(item => item.changed).map(item => item.id), ['goal'])
    assert.deepEqual(updated.schedules.filter(item => item.changed).map(item => item.id), ['goal'])
  }
})

test('only requested guides block the next step and postponing them creates no accounts', () => {
  let deferred = { hasEmergencyFund: false, emergencyAccountSetupDeferred: false, contributesToOtherRetirementAccount: false, rothIraSetupDeferred: false, goalAccountSetup: { status: 'pending' } }
  const requested = getActionPlan(deferred, plan)
  assert.equal(requested.current, 1)
  assert.equal(requested.pending.length, 3)
  assert.equal(requested.steps[1].done, false)
  for (const task of fidelityTasks(deferred)) deferred = { ...deferred, ...deferFidelityAccount(deferred, task) }
  const state = getActionPlan(deferred, plan)
  assert.equal(state.accounts.length, 0)
  assert.equal(state.pending.length, 0)
  assert.equal(state.steps[1].done, true)
  assert.ok(state.schedules.every(task => !task.account))
  assert.equal(state.current, 3)
})

test('payroll stays separate from extra retirement cash and zero dollar plans have no transfers', () => {
  const workplace = { hasEmployer401k: true, userContribution: '4' }
  const tasks = scheduleTasks(workplace, { ...plan, allocations: { retirement: 10000 } })
  assert.deepEqual(tasks.map(item => item.id), ['retirement', 'workplace'])
  assert.equal(tasks[1].amount, 4)
  assert.deepEqual(tasks[1].amounts, [])
  assert.deepEqual(scheduleTasks({}, { ...plan, allocations: {} }), [])
})

test('reviewing the goal saves its approach and choices alongside other account reviews', () => {
  const initial = { ...data, paycheckPlan: plan, actionProgress: { bank: 'legacy value' } }
  const emergency = { ...initial, ...investmentReviewFields(initial, 'emergency') }
  assert.equal(emergency.investingApproachReviewed, undefined)
  const choices = [{ name: 'Sample', percent: 100, type: 'Balanced fund' }]
  const updated = { ...emergency, goalAccountSetup: { ...data.goalAccountSetup, investments: { status: 'not-yet', choices } } }
  const reviewed = { ...updated, ...investmentReviewFields(updated, 'goal') }
  assert.equal(reviewed.investingApproachReviewed, true)
  assert.equal(reviewed.paycheckPlan.goalDepositReviewed, true)
  assert.deepEqual(reviewed.paycheckPlan.allocations, plan.allocations)
  assert.equal(reviewed.actionProgress.bank, 'legacy value')
  assert.deepEqual(investmentAccounts(reviewed).filter(a => a.done).map(a => a.id), ['emergency', 'goal'])
  const goalReview = input => investmentAccounts(input).find(a => a.id === 'goal')
  assert.deepEqual(goalReview(reviewed).holdings, choices)
  assert.equal(goalReview({ ...reviewed, investingGoals: [{ ...data.investingGoals[0], timeframe: '2' }] }).changed, true)
  assert.equal(goalReview({ ...reviewed, goalAccountSetup: data.goalAccountSetup }).changed, true)
})

test('each review confirms only the visible account without confirming purchases or transfers', () => {
  const holdings = [{ name: 'Sample', type: 'Balanced fund', percent: 100 }]
  const recorded = {
    ...data, existingEmergencyFundType: 'high-yield-savings',
    rothInvestmentPlan: null, hasEmployer401k: true,
    retirementHoldings: { roth: { provider: 'Fidelity', holdings }, workplace: { provider: '', holdings } },
    goalAccountSetup: { ...data.goalAccountSetup, investments: { status: 'invested', holdings } },
    investmentMethod: null, riskTolerance: null,
  }
  const accounts = investmentAccounts(recorded)
  assert.ok(accounts.every(account => !investmentNextStep(recorded, account)))
  let actionProgress = savedInvestmentReview(recorded, 'emergency')
  assert.deepEqual(Object.keys(actionProgress.investments), ['emergency'])
  assert.equal(getActionPlan({ ...recorded, actionProgress }, plan).current, 2)
  for (const account of accounts.slice(1)) {
    actionProgress = savedInvestmentReview({ ...recorded, actionProgress }, account.id)
  }
  assert.deepEqual(actionProgress, { investments: reviews(accounts) })
  const reviewed = { ...recorded, actionProgress }
  assert.equal(getActionPlan(reviewed, plan).current, 3)
  const changed = getActionPlan({ ...reviewed, existingEmergencyFundType: 'checking' }, plan)
  assert.deepEqual(changed.accounts.filter(a => !a.done).map(a => a.id), ['emergency'])
})

test('Roth plans stay in review while open elections and uninvested goals have separate steps', () => {
  const mixed = { ...data, hasEmployer401k: true, actionProgress: { schedules: { emergency: { amount: 800 } } } }
  const accounts = investmentAccounts(mixed)
  assert.deepEqual(accounts.map(account => investmentNextStep(mixed, account)),
    [null, null, 'Check your 401(k) elections', 'Choose investments'])
  const saved = savedInvestmentReview(mixed, 'emergency')
  assert.deepEqual(savedInvestmentReview({ ...mixed, actionProgress: saved }, 'workplace'), saved)
  assert.deepEqual(saved.schedules, mixed.actionProgress.schedules)
  assert.deepEqual(Object.keys(saved.investments), ['emergency'])
  assert.equal(getActionPlan({ ...mixed, actionProgress: saved }, plan).current, 2)
})

test('reviewing a Roth plan or unknown investments never records a trade or completes the investing guide', () => {
  for (const input of [data, ...['unsure', 'not-yet'].map(status => ({
    ...data, rothInvestmentPlan: null, rothInvestmentAnswer: { provider: 'Fidelity', status },
  }))]) {
    const roth = investmentAccounts(input).find(a => a.id === 'roth')
    assert.equal(investmentNextStep(input, roth), null)
    const progress = savedInvestmentReview(input, 'roth')
    assert.deepEqual(progress, { investments: { roth: roth.basis } })
    for (const age of ['18-25', '26-35', '36-45', '46+', '']) {
      const reviewed = investmentAccounts({ ...input, age, actionProgress: progress })
      assert.deepEqual(reviewed.find(a => a.id === 'roth'), { ...roth, done: true })
      assert.deepEqual(reviewed.find(a => a.id === 'goal'), investmentAccounts(input).find(a => a.id === 'goal'))
    }
  }
})

test('home risk guidance uses the goal timeline and target without affecting other goals', () => {
  const goal = { name: 'Home down payment', amount: '40000', timeframe: '5' }
  const review = updates => downPaymentReview({ investingGoals: [{ ...goal, ...updates }] })
  assert.equal(review({}).targetCents, 4000000)
  assert.equal(review({}).timeline, '5 years')
  for (const timeframe of ['<1', 1, '3.5', 5]) assert.equal(review({ timeframe }).nearTerm, true)
  for (const timeframe of [5.1, 10, 'none', '']) assert.equal(review({ timeframe }).nearTerm, false)
  assert.equal(review({ name: 'Car down payment' }), null)
  assert.equal(review({ name: 'Home improvements' }), null)
  assert.equal(review({ name: 'House down payment' }).answer, null)
  assert.equal(review({ amount: '' }).targetCents, null)
})

test('down payment savings guidance follows the deadline, flexibility and current account', () => {
  const guidance = (timeframe, answer, location = 'fidelity', status = 'invested') => {
    const investingGoals = [{ name: 'Home down payment', amount: 40000, timeframe }]
    const { basis } = downPaymentReview({ investingGoals })
    return downPaymentReview({
      investingGoals,
      goalAccountSetup: { location, investments: { status } },
      actionProgress: { downPaymentRisk: { basis, answer } },
    }).savings
  }
  assert.equal(guidance(3, null), null)
  for (const timeframe of ['<1', 0.75]) {
    assert.match(guidance(timeframe, 'years').detail, /less than a year/)
  }
  assert.match(guidance(5, 'years').detail, /delay your purchase/)
  assert.match(guidance(8, 'years').detail, /about five years/)
  assert.match(guidance(8, 'fixed').detail, /purchase date at risk/)
  assert.match(guidance(3, 'months').detail, /few months/)
  assert.match(guidance('none', 'unsure').detail, /earliest you might buy/)
  assert.match(guidance(3, 'fixed').detail, /in stages/)
  assert.doesNotMatch(guidance(3, 'fixed', 'brokerage', 'not-yet').detail, /invested portion/)
  for (const location of ['high-yield', 'low-interest', 'savings']) {
    assert.match(guidance(3, 'fixed', location).title, /already/)
  }
  for (const location of ['money-market', 'fidelity-cash']) {
    assert.match(guidance(3, 'fixed', location).detail, /If you want deposit insurance/)
  }
})

test('reviewing home risk preserves existing holdings, schedules and other risk answers', () => {
  const home = { name: 'Home down payment', amount: 40000, timeframe: '5' }
  const setups = [
    { type: 'cash', provider: 'other', location: 'high-yield', status: 'ready' },
    data.goalAccountSetup,
    { ...data.goalAccountSetup, investments: { status: 'invested', holdings: data.rothInvestmentPlan.choices } },
  ]
  for (const goalAccountSetup of setups) {
    const before = { ...data, goalAccountSetup, investingGoals: [home], paycheckPlan: plan }
    const getGoal = input => investmentAccounts(input).find(a => a.id === 'goal')
    assert.equal(investmentNextStep(before, getGoal(before)), 'Review down payment risk')
    assert.equal(savedInvestmentReview(before, 'goal').investments.goal, undefined)
    const { basis } = downPaymentReview(before)
    for (const answer of ['fixed', 'months', 'years', 'unsure']) {
      const actionProgress = { downPaymentRisk: { basis, answer }, schedules: completed.actionProgress.schedules }
      const input = { ...before, actionProgress }
      assert.equal(downPaymentReview(input).answer, answer)
      assert.equal(investmentNextStep(input, getGoal(input)), null)
      const updated = { ...input, actionProgress: savedInvestmentReview(input, 'goal') }
      assert.equal(getGoal(updated).done, true)
      assert.deepEqual(getGoal(updated).holdings, getGoal(before).holdings)
      assert.deepEqual(updated.actionProgress.schedules, actionProgress.schedules)
      assert.deepEqual(updated.paycheckPlan, plan)
      assert.equal(updated.riskTolerance, before.riskTolerance)
      for (const change of [{ amount: 50000 }, { timeframe: 8 }]) {
        assert.equal(downPaymentReview({ ...updated, investingGoals: [{ ...home, ...change }] }).answer, null)
      }
    }
  }
})
