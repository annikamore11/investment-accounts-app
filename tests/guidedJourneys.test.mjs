import assert from 'node:assert/strict'
import test from 'node:test'
import { getBudgetCashflow } from '@/utils/budgetMath'
import { getFlightPlan } from '@/utils/flightPlan'
import { getPaycheckPlanBasis } from '@/utils/paycheckPlan'
import { getGoalDepositAction, getPlanFocus } from '@/utils/planFocus'

const foundationsComplete = { emergencyFund: true, retirement: true, investing: true }
const established = {
  employment: 'employed-company',
  hasEmployer401k: false,
  netMonthlyIncome: 4000,
  grossMonthlyIncome: 5000,
  monthlyExpenses: 3000,
  hasDebt: false,
  payFrequency: 'biweekly',
  hasEmergencyFund: true,
  emergencyFundGoal: 6000,
  emergencyFundCurrentAmount: 2000,
  contributesToOtherRetirementAccount: true,
  otherRetirementAccountPercent: 0,
  rothIraStartingCents: 0,
}
const goal = { name: 'Home down payment', amount: 12000, timeframe: '5' }

function nextStep(journeyData, sectionComplete = foundationsComplete) {
  const { topic, view, step, assessment } = getPlanFocus({
    journeyData,
    plan: getFlightPlan(journeyData),
    sectionComplete,
    retirementKnown: sectionComplete.retirement,
  }) ?? {}
  return [topic, view ?? step ?? (assessment ? 'questions' : undefined)].filter(Boolean)
}

function confirm(journey, allocations) {
  return {
    ...journey,
    paycheckPlan: { allocations, firstShare: 50, basis: getPaycheckPlanBasis(journey, getBudgetCashflow(journey)) },
  }
}

test('a first-time user works through the foundations before choosing a goal', () => {
  const beginner = { ...established, hasEmergencyFund: null, contributesToOtherRetirementAccount: null }
  assert.deepEqual(nextStep(beginner, { emergencyFund: false, retirement: false }), ['emergencyFund', 'questions'])

  const withoutSavingsAccount = { ...beginner, hasEmergencyFund: false }
  assert.deepEqual(nextStep(withoutSavingsAccount, { emergencyFund: true, retirement: false }), ['emergencyFund', 'account'])

  const savingsReady = { ...beginner, hasEmergencyFund: true }
  assert.deepEqual(nextStep(savingsReady, { emergencyFund: true, retirement: false }), ['retirement', 'questions'])

  const withoutRoth = { ...savingsReady, contributesToOtherRetirementAccount: false }
  assert.deepEqual(nextStep(withoutRoth), ['retirement', 'account-setup'])
  const afterRetirement = { ...foundationsComplete, investing: false }
  assert.deepEqual(nextStep(established, afterRetirement), ['investing', 'questions'])
  assert.deepEqual(nextStep({ ...established, planFocus: { kind: 'goal' } }, afterRetirement), ['investing', 'questions'])
  assert.deepEqual(nextStep(established), [])
})

test('Home follows up on uninvested or uncertain Roth contributions before the separate investing goal', () => {
  const beforeGoal = { ...foundationsComplete, investing: false }
  for (const status of ['not-yet', 'unsure']) {
    const data = {
      ...established, rothIraInstitution: 'Fidelity', otherRetirementAccountPercent: 4,
      rothInvestmentAnswer: { provider: 'Fidelity', status },
    }
    assert.deepEqual(nextStep(data, { ...beforeGoal, retirement: false }), ['retirement', 'questions'])
    assert.deepEqual(nextStep(data, beforeGoal), ['retirement', 'roth-investing'])
    assert.deepEqual(nextStep({ ...data, rothInvestingReviewed: true }, beforeGoal), ['investing', 'questions'])
    assert.deepEqual(nextStep({ ...data, rothIraInstitution: 'Vanguard' }, beforeGoal), ['investing', 'questions'])
  }
})

test('choosing a guide puts setup after Investing questions and before the Home focus chooser', () => {
  for (const investingGoals of [[goal], []]) {
    const journey = { ...established, investingGoals, goalAccountSetup: { provider: 'fidelity', status: 'pending' } }
    assert.deepEqual(nextStep(journey, { ...foundationsComplete, investing: false }), ['investing', 'questions'])
    assert.deepEqual(nextStep(journey), ['investing', 'account-setup'])
    for (const status of ['ready', 'later']) {
      assert.deepEqual(nextStep({ ...journey, goalAccountSetup: { ...journey.goalAccountSetup, status } }), [])
    }
  }
})

test('Home walks through the approach after account setup and before the first focus', () => {
  for (const investmentMethod of ['self-directed', 'managed']) {
    const journey = { ...established, investingGoals: [goal], investmentMethod, riskTolerance: 5 }
    assert.deepEqual(nextStep({ ...journey, goalAccountSetup: { status: 'pending' } }), ['investing', 'account-setup'])
    for (const status of ['ready', 'later']) {
      const ready = { ...journey, goalAccountSetup: { status } }
      assert.deepEqual(nextStep(ready), ['investing', 'approach'])
      assert.deepEqual(nextStep({ ...ready, investingApproachReviewed: true }), [])
      assert.deepEqual(nextStep({ ...ready, planFocus: { kind: 'goal' } }), ['budget', 'paycheck-plan'])
    }
  }
})

test('emergency savings starts with learning and offers setup only when needed', () => {
  const beginner = { ...established, hasEmergencyFund: null, emergencyFundCurrentAmount: '', emergencyFundGoal: '' }
  const intro = getPlanFocus({
    journeyData: beginner,
    plan: getFlightPlan(beginner),
    sectionComplete: { emergencyFund: false, retirement: false },
  })
  assert.equal(intro.action, 'Explore emergency funds')
  const starter = (data) => getFlightPlan(data).tiers.find(({ id }) => id === 'starter-cushion')
  assert.doesNotMatch(starter(beginner).title, /set up/i)
  const needsAccount = { ...established, hasEmergencyFund: false }
  assert.match(starter(needsAccount).title, /set up/i)
  assert.doesNotMatch(starter({ ...needsAccount, emergencyAccountSetupDeferred: true }).title, /set up/i)
})

test('an existing emergency account only gets a transfer task when requested', () => {
  const saved = { ...established, emergencyFundCurrentAmount: 6000, existingEmergencyFundInstitution: 'Credit union' }
  const savings = (data) => getFlightPlan(data).tiers.find(({ id }) => id === 'fully-fund-emergency-savings')
  assert.equal(savings(saved).complete, true)
  assert.deepEqual(savings(saved).actions, [])
  assert.equal(savings({ ...saved, moveToFidelity: true }).complete, false)
  assert.equal(savings({ ...saved, moveToFidelity: true, existingEmergencyFundInstitution: 'Fidelity' }).complete, true)
})

test('a savings goal moves from naming to an account, then a plan and Automation', () => {
  const focused = { ...established, planFocus: { kind: 'goal' } }
  assert.deepEqual(nextStep(focused), ['investing', 'Your goal'])

  const named = { ...focused, investingGoals: [goal] }
  assert.deepEqual(nextStep(named), ['investing', 'account-setup'])

  const ready = { ...named, goalAccountSetup: { type: 'cash', status: 'ready', startingCents: 0 } }
  assert.deepEqual(nextStep(ready), ['budget', 'paycheck-plan'])
  const confirmed = confirm(ready, { goal: 20000 })
  assert.deepEqual(nextStep(confirmed), ['automation'])
  assert.deepEqual(nextStep({ ...confirmed, monthlyExpenses: 3500 }), ['budget', 'paycheck-plan'])
  assert.deepEqual(nextStep({ ...confirmed, investingGoals: [{ ...goal, timeframe: '8' }] }), ['budget', 'paycheck-plan'])
})

test('a brokerage deposit guide waits for a focus and a current, funded Paycheck Plan', () => {
  const holdings = [{ type: 'Bond fund', name: 'Sample fund', percent: 100 }]
  for (const investments of [
    { status: 'invested', holdings },
    { status: 'not-yet', choices: holdings },
    { status: 'unsure' },
  ]) {
    const ready = {
      ...established, riskTolerance: 5, investmentMethod: 'self-directed',
      investingGoals: [{ ...goal, approach: 'brokerage' }],
      goalAccountSetup: { type: 'brokerage', status: 'ready', startingCents: 10000, investments },
    }
    assert.deepEqual(nextStep(ready), [])
    const early = confirm(ready, { goal: 25000 })
    assert.deepEqual(nextStep(early), [])
    assert.equal(getGoalDepositAction(early, early.paycheckPlan), null)
    const focused = { ...ready, planFocus: { kind: 'goal' } }
    assert.deepEqual(nextStep(focused), ['budget', 'paycheck-plan'])
    const paused = confirm(focused, { goal: 0 })
    assert.deepEqual(nextStep(paused), ['budget', 'paycheck-plan'])
    assert.equal(getGoalDepositAction(paused, paused.paycheckPlan), null)

    const funded = confirm(focused, { goal: 25000 })
    assert.deepEqual(nextStep(funded), ['investing', 'approach'])
    const action = getGoalDepositAction(funded, funded.paycheckPlan)
    assert.equal(action.title, 'Invest $250 a month toward Home down payment')
    assert.equal(action.action, investments.status === 'unsure' ? 'Choose investments' : 'View my investing guide')
    const reviewed = { ...funded, paycheckPlan: { ...funded.paycheckPlan, goalDepositReviewed: true } }
    assert.deepEqual(nextStep(reviewed), ['automation'])
    const changed = { ...reviewed, investingGoals: [{ ...ready.investingGoals[0], timeframe: '3' }] }
    assert.deepEqual(nextStep(changed), ['budget', 'paycheck-plan'])
    assert.deepEqual(nextStep(confirm(changed, { goal: 30000 })), ['investing', 'approach'])
  }
})

test('editing an existing Roth answer reopens setup even when there is a confirmed plan', () => {
  const focused = { ...established, planFocus: { kind: 'retirement' } }
  const confirmed = confirm(focused, { retirement: 20000 })
  assert.deepEqual(nextStep({ ...confirmed, contributesToOtherRetirementAccount: false }), ['retirement', 'account-setup'])
  assert.deepEqual(nextStep(confirmed), ['automation'])
  assert.deepEqual(nextStep(confirm(focused, {})), ['budget', 'pay'])
})

test('an unfinished employer match stays visible after opening an IRA', () => {
  const workplace = {
    ...established,
    hasEmployer401k: true,
    userContribution: 2,
    companyMatch: 5,
    planFocus: { kind: 'retirement' },
  }
  assert.deepEqual(nextStep(workplace), ['retirement', '401(k) details'])
  assert.deepEqual(nextStep({ ...workplace, userContribution: 5 }), ['budget', 'paycheck-plan'])
})

test('Home reviews a missed match before suggesting more Roth IRA contributions', () => {
  const workplace = {
    ...established, hasEmployer401k: true, userContribution: 2, companyMatch: 5,
    otherRetirementAccountPercent: 3,
  }
  assert.deepEqual(nextStep(workplace), ['retirement', 'workplace-401k'])
  assert.deepEqual(nextStep({ ...workplace, userContribution: 0 }), ['retirement', 'workplace-401k'])
  assert.deepEqual(nextStep({ ...workplace, companyMatch: '' }), ['retirement', 'workplace-401k'])
  assert.deepEqual(nextStep({ ...workplace, companyMatch: 0 }), [])
  assert.deepEqual(nextStep({ ...workplace, userContribution: 5 }), [])
})

test('a workplace 401(k) with no contributions leads to enrollment before a personal IRA', () => {
  const workplace = {
    ...established, hasEmployer401k: true, userContribution: 0, companyMatch: 5,
    contributesToOtherRetirementAccount: false, rothIraStartingCents: null,
  }
  assert.deepEqual(nextStep({
    ...workplace, contributesToOtherRetirementAccount: null,
  }, { emergencyFund: true, retirement: false }), ['retirement', 'questions'])

  for (const companyMatch of [5, 0]) {
    assert.deepEqual(nextStep({ ...workplace, companyMatch }), ['retirement', 'workplace-401k'])
    assert.deepEqual(nextStep({ ...workplace, companyMatch, contributesToOtherRetirementAccount: true }), ['retirement', 'workplace-401k'])
  }

  const enrolled = { ...workplace, userContribution: 5, planFocus: { kind: 'retirement' } }
  assert.deepEqual(nextStep(enrolled), ['retirement'])
  assert.deepEqual(nextStep({ ...workplace, hasEmployer401k: false }), ['retirement', 'account-setup'])
})

test('a balanced budget can confirm a zero-dollar plan and a shortfall returns to the pay breakdown', () => {
  const balanced = { ...established, monthlyExpenses: 4000, planFocus: { kind: 'goal' } }
  assert.deepEqual(nextStep(balanced), ['budget', 'paycheck-plan'])
  assert.deepEqual(nextStep(confirm(balanced, {})), ['budget', 'pay'])
  assert.deepEqual(nextStep({ ...balanced, monthlyExpenses: 4200 }), ['budget', 'pay'])
})

test('deferring an emergency account does not send a security-focused user back to the same step', () => {
  const deferred = {
    ...established,
    hasEmergencyFund: false,
    emergencyAccountSetupDeferred: true,
    planFocus: { kind: 'security' },
  }
  assert.deepEqual(nextStep(deferred), ['budget', 'paycheck-plan'])
  assert.deepEqual(nextStep(confirm(deferred, {})), ['budget', 'pay'])
})

test('a possible Roth deposit does not complete setup or change monthly savings', () => {
  const selfEmployed = { ...established, employment: 'self-employed', planFocus: { kind: 'retirement' } }
  const estimate = {
    ...selfEmployed, retirementBalanceCents: 200000, rothIraStartingCents: 25000, rothIraWalkthroughComplete: false,
  }
  assert.deepEqual(getBudgetCashflow(estimate), getBudgetCashflow(selfEmployed))
  assert.deepEqual(nextStep(estimate), ['retirement'])
  assert.deepEqual(nextStep({ ...estimate, contributesToOtherRetirementAccount: false }), ['retirement', 'account-setup'])
  assert.deepEqual(nextStep({ ...estimate, rothIraWalkthroughComplete: true }), ['budget', 'paycheck-plan'])
  // Older saved plans recorded a starting amount only upon completing setup.
  assert.deepEqual(nextStep(selfEmployed), ['budget', 'paycheck-plan'])
})

test('retirement education comes before setup and avoids assuming a workplace account', () => {
  for (const hasRoth of [null, false, true]) {
    const journeyData = { ...established, employment: 'self-employed', contributesToOtherRetirementAccount: hasRoth }
    const plan = getFlightPlan(journeyData)
    const tier = plan.tiers.find(({ id }) => id === 'boost-retirement-to-15')
    assert.doesNotMatch([tier.subtitle, tier.callToAction, ...tier.actions].join(' '), /401\(k\)/i)
    if (hasRoth === null) {
      const focus = getPlanFocus({ journeyData, plan, sectionComplete: { emergencyFund: true, retirement: false } })
      assert.equal(focus.action, 'Explore retirement accounts')
    }
  }
})
