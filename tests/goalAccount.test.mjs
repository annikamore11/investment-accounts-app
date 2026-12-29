import assert from 'node:assert/strict'
import test from 'node:test'
import { nextInvestmentPreference, goalTargetSummary, asksAboutGoalInvestments, goalInvestmentFields, getFidelityQuestion, getGoalAccountChoice, getGoalAccountGuide, getGoalSetupOptions, hasFidelityChoice, saveFidelityChoice } from '@/utils/goalAccount'
import { getFlightPlan } from '@/utils/flightPlan'
import { getGoalAccountType, isShortTermGoal, needsGoalAccount } from '@/utils/accountSetup'

const data = { hasEmergencyFund: true, existingEmergencyFundType: 'money-market', investmentMethod: 'self-directed' }

test('fund guidance picks up at the missing preference and respects earlier answers', () => {
  assert.equal(nextInvestmentPreference({}), 'risk')
  assert.equal(nextInvestmentPreference({ riskTolerance: 8 }), 'strategy')
  for (const riskTolerance of ['', 0, 11, 'unknown']) {
    assert.equal(nextInvestmentPreference({ ...data, riskTolerance }), 'risk')
  }
  for (const investmentMethod of ['self-directed', 'managed']) {
    assert.equal(nextInvestmentPreference({ riskTolerance: '5', investmentMethod }), null)
  }
})

test('bank savings for a market goal require an explicit decision before setup', () => {
  const plan = { ...data, investingGoals: [{ name: 'Home', approach: 'brokerage' }] }
  for (const location of ['low-interest', 'high-yield', 'savings']) {
    const answer = { hasAccount: true, location }
    assert.equal(getGoalAccountChoice(plan, answer), null)
    const move = getGoalAccountChoice(plan, { ...answer, moveToFidelity: true })
    assert.equal(move.location, location)
    assert.equal(move.status, 'pending')
    assert.equal(move.type, 'brokerage')
    assert.equal(move.provider, 'fidelity')
    assert.equal(getGoalSetupOptions({ ...plan, goalAccountSetup: move }).askBrokerage, true)
    const stay = getGoalAccountChoice(plan, { ...answer, moveToFidelity: false })
    assert.equal(stay.location, location)
    assert.equal(stay.moveToFidelity, false)
    assert.equal(needsGoalAccount({ ...plan, goalAccountSetup: stay }), false)
    assert.equal(getGoalAccountType(plan.investingGoals[0], stay), 'brokerage')
  }
})

test('cash goals, investment accounts and new accounts bypass the bank transfer question', () => {
  const cash = { investingGoals: [{ name: 'Home', approach: 'cash' }] }
  const market = { investingGoals: [{ name: 'Home', approach: 'brokerage' }] }
  const bank = { hasAccount: true, location: 'low-interest', moveToFidelity: true }
  const pending = getGoalAccountChoice(market, bank)
  const switched = getGoalAccountChoice({ ...cash, goalAccountSetup: pending }, bank)
  assert.equal(switched.status, 'ready')
  assert.equal(switched.type, 'cash')
  assert.equal(switched.moveToFidelity, undefined)
  assert.equal(getGoalAccountChoice(market, { ...bank, location: 'brokerage' }).status, 'ready')
  const other = getGoalAccountChoice({ ...market, goalAccountSetup: pending }, { hasAccount: false, provider: 'other', addWalkthrough: true })
  assert.equal(other.moveToFidelity, undefined)
  assert.equal(other.location, 'undecided')
  assert.equal(other.provider, 'fidelity')
})

test('SPAXX alone leaves the brokerage question unanswered until the user confirms', () => {
  const setup = { status: 'pending', provider: 'fidelity', type: 'brokerage', useExisting: true }
  const options = (emergencyBrokerage) => getGoalSetupOptions({ ...data, goalAccountSetup: { ...setup, emergencyBrokerage } })
  assert.equal(options().askBrokerage, true)
  assert.equal(options().useExisting, false)
  assert.equal(options().showGuide, false)
  assert.equal(options(true).useExisting, true)
  assert.equal(options(true).showGuide, false)
  assert.equal(options(false).useExisting, false)
  assert.equal(options(false).showGuide, true)
  const guide = getGoalAccountGuide({ ...data, goalAccountSetup: { ...setup, emergencyBrokerage: false } }, 'fidelity')
  assert.match(guide.instructions.join(' '), /same Fidelity login/)
  assert.match(guide.title, /individual brokerage/)
  assert.ok(guide.application)
  assert.match(guide.invest.join(' '), /preview/)
  assert.ok(guide.transferUrl)
})

test('the brokerage question only applies to self-directed investing at the emergency fund provider', () => {
  const plan = { ...data, goalAccountSetup: { provider: 'fidelity', status: 'pending' } }
  assert.equal(getGoalSetupOptions({ ...plan, existingEmergencyFundType: '', existingEmergencyFundInstitution: 'Fidelity' }).askBrokerage, true)
  for (const override of [
    { investmentMethod: 'managed' },
    { investingGoals: [{ approach: 'cash' }] },
    { goalAccountSetup: { provider: 'other' } },
    { hasEmergencyFund: false, moveToFidelity: true },
  ]) {
    const options = getGoalSetupOptions({ ...plan, ...override })
    assert.equal(options.askBrokerage, false)
    assert.equal(options.showGuide, true)
  }
})

test('a planned move or unrelated Fidelity login does not imply an emergency account at Fidelity', () => {
  const planned = getGoalAccountGuide({ ...data, hasEmergencyFund: false, moveToFidelity: true }, 'fidelity')
  assert.match(planned.instructions.join(' '), /create a login/)
  assert.equal(planned.useExisting, false)
  const elsewhere = getGoalAccountGuide({ ...data, existingEmergencyFundType: 'checking',
    rothIraInstitution: 'Fidelity', contributesToOtherRetirementAccount: true }, 'fidelity')
  assert.match(elsewhere.instructions.join(' '), /existing Fidelity login/)
  assert.equal(elsewhere.useExisting, false)
})

test('managed accounts and existing accounts have distinct next steps', () => {
  const managed = getGoalAccountGuide({ ...data, investmentMethod: 'managed' }, 'fidelity')
  assert.match(managed.title, /Fidelity Go/)
  assert.equal(managed.useExisting, false)
  assert.doesNotMatch(managed.invest.join(' '), /preview/)
  const ready = { ...data, goalAccountSetup: { type: 'cash', status: 'ready' } }
  for (const timeframe of ['<1', '2', '3', '5', '10', 'none']) {
    const goal = { name: 'Home', timeframe, approach: 'brokerage' }
    assert.equal(needsGoalAccount({ ...ready, investingGoals: [goal] }), false)
  }
})

test('another provider avoids Fidelity instructions, links and repeated opening prompts', () => {
  const other = getGoalAccountGuide(data, 'other')
  assert.doesNotMatch([other.title, other.instructions, other.fund, other.invest].join(' '), /Fidelity/)
  assert.equal(other.openUrl ?? other.transferUrl ?? other.investUrl, null)
  const tier = (status) => getFlightPlan({ ...data, goalAccountSetup: { type: 'brokerage', status, provider: 'other' } })
    .tiers.find(({ id }) => id === 'invest-beyond-retirement')
  assert.doesNotMatch(tier('later').actions.join(' '), /Fidelity/)
  assert.deepEqual(tier('ready').actions, [])
})

test('the money market hint only applies below three years and never limits the choice', () => {
  for (const timeframe of ['<1', '1', '2', 2.5]) assert.equal(isShortTermGoal({ timeframe }), true)
  for (const timeframe of ['3', 4, '5', '15', 'none', '']) assert.equal(isShortTermGoal({ timeframe }), false)
  for (const timeframe of ['<1', '2', '3', '4', '5', '8', 'none']) {
    for (const approach of ['cash', 'brokerage']) {
      const goal = { name: 'Home', timeframe, approach }
      const setup = { type: approach === 'cash' ? 'brokerage' : 'cash', status: 'later', provider: 'fidelity' }
      const plan = { ...data, investmentMethod: 'managed', goalAccountSetup: setup, investingGoals: [goal] }
      assert.equal(getGoalAccountType(goal, setup), approach)
      assert.equal(needsGoalAccount(plan), false)
      const guide = getGoalAccountGuide(plan, 'fidelity')
      assert.equal(guide.useExisting, approach === 'cash')
      assert.match(guide.title, approach === 'cash' ? /existing Fidelity/ : /Fidelity Go/)
      const separate = getGoalAccountGuide({ ...plan, goalAccountSetup: { ...setup, useExisting: false } }, 'fidelity')
      assert.match(separate.title, approach === 'cash' ? /Cash Management/ : /Fidelity Go/)
      assert.equal(Boolean(guide.invest), approach === 'brokerage')
    }
  }
})

test('a legacy account keeps its existing approach after a date edit', () => {
  assert.equal(getGoalAccountType({ timeframe: '2' }, { type: 'brokerage' }), 'brokerage')
  assert.equal(getGoalAccountType({ timeframe: '8' }, { type: 'cash' }), 'cash')
})

test('Fidelity follow-up is reviewable without reopening a confirmed account', () => {
  const setup = { status: 'pending', provider: 'fidelity', location: 'undecided', type: 'brokerage' }
  const journey = { ...data, goalAccountSetup: setup }
  assert.equal(hasFidelityChoice(journey), false)
  assert.equal(getFidelityQuestion(journey).name, 'Fidelity brokerage account')
  assert.equal(getFidelityQuestion({ ...journey, investmentMethod: 'managed' }), null)
  assert.equal(getFidelityQuestion({ ...data, goalAccountSetup: { ...setup, status: 'ready' } }), null)
  const reuse = saveFidelityChoice(journey, true)
  assert.equal(reuse.status, 'ready')
  const complete = { ...journey, goalAccountSetup: reuse }
  assert.equal(hasFidelityChoice(complete), true)
  assert.deepEqual(saveFidelityChoice(complete, true), reuse)
  const separate = saveFidelityChoice(complete, false)
  assert.equal(separate.status, 'pending')
  assert.equal(hasFidelityChoice({ ...journey, goalAccountSetup: separate }), true)
  const opened = { ...separate, location: 'fidelity', status: 'ready' }
  assert.deepEqual(saveFidelityChoice({ ...journey, goalAccountSetup: opened }, false), opened)
})

test('the savings account choice only appears on the cash path and remains editable', () => {
  const setup = { status: 'pending', provider: 'fidelity', location: 'undecided', type: 'cash' }
  const journey = { ...data, goalAccountSetup: setup }
  assert.equal(getFidelityQuestion(journey).name, 'Fidelity savings account')
  const reuse = saveFidelityChoice(journey, true)
  assert.equal(reuse.location, 'fidelity-cash')
  assert.equal(hasFidelityChoice({ ...journey, goalAccountSetup: reuse }), true)
  assert.equal(getFidelityQuestion({ ...journey, goalAccountSetup: { ...setup, provider: 'other' } }), null)
})

test('only ready investment accounts get the holdings question', () => {
  const ready = { provider: 'fidelity', status: 'ready', type: 'brokerage', location: 'fidelity' }
  const goal = { name: 'Home', approach: 'brokerage' }
  const journey = { ...data, investingGoals: [goal], goalAccountSetup: ready }
  assert.equal(asksAboutGoalInvestments(journey), true)
  for (const change of [{ status: 'pending' }, { status: 'later' }, { type: 'cash' }]) {
    assert.equal(asksAboutGoalInvestments({ ...journey, goalAccountSetup: { ...ready, ...change } }), false)
  }
  assert.equal(asksAboutGoalInvestments({ ...journey, investingGoals: [{ ...goal, approach: 'cash' }] }), false)
})

test('an investment plan only becomes a holding on confirmation and stays with its account', () => {
  const choices = [{ type: 'Bond fund', name: 'Example fund', percent: 100 }]
  const planned = {
    ...data, goalAccountSetup: {
      provider: 'other', type: 'brokerage', location: 'brokerage', status: 'ready',
      investments: { status: 'not-yet', choices },
    },
  }
  assert.equal(goalInvestmentFields(planned, 'unsure').goalAccountSetup.investments.holdings, undefined)
  const logged = { ...planned, ...goalInvestmentFields(planned, 'invested', choices) }
  assert.deepEqual(logged.goalAccountSetup.investments, { status: 'invested', holdings: choices })
  const existing = getGoalAccountChoice(logged, { hasAccount: true, location: 'brokerage' })
  assert.deepEqual(existing.investments.holdings, choices)
  const changed = getGoalAccountChoice(logged, { hasAccount: true, location: 'fidelity' })
  assert.equal(changed.investments, undefined)
})

test('monthly savings targets use only the remaining amount and explain the goal date', () => {
  const goal = { amount: '24000', savedCents: 240000, timeframe: '4' }
  const result = goalTargetSummary(goal)
  assert.equal(result.value, '$450')
  assert.match(result.explanation, /\$24,000 in 4 years/)
  assert.match(goalTargetSummary({ ...goal, timeframe: '1' }).explanation, /in 1 year,/)
  for (const timeframe of ['none', '<1']) {
    const flexible = goalTargetSummary({ ...goal, timeframe })
    assert.equal(flexible.label, 'Total savings goal')
    assert.equal(flexible.value, '$24,000')
  }
  const reached = goalTargetSummary({ ...goal, savedCents: 3000000 })
  assert.equal(reached.label, 'Goal reached')
  assert.equal(reached.value, '$24,000')
  assert.equal(goalTargetSummary({ ...goal, amount: '' }).value, '—')
})
