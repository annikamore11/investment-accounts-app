import assert from 'node:assert/strict'
import test from 'node:test'
import { confirmedFidelityAccount, fidelityTasks } from '@/utils/fidelitySetup'
import { getGoalAccountChoice } from '@/utils/goalAccount'

const plan = {
  emergencyAccountSetupDeferred: false, rothIraSetupDeferred: false,
  hasEmergencyFund: false, emergencyFundCurrentAmount: 750,
  contributesToOtherRetirementAccount: false, rothIraStartingCents: 10000,
  investingGoals: [{ name: 'Home', approach: 'brokerage', savedCents: 30000 }],
  goalAccountSetup: { status: 'pending', provider: 'fidelity', type: 'brokerage', startingCents: 2000 },
}
const ids = data => fidelityTasks(data).map(task => task.id)
const confirm = (data, id) => ({ ...data, ...confirmedFidelityAccount(data, id) })

test('missing accounts and unanswered setup choices do not request guides', () => {
  const missing = { hasEmergencyFund: false, contributesToOtherRetirementAccount: false }
  assert.deepEqual(ids(missing), [])
  assert.deepEqual(ids({ ...missing, emergencyAccountSetupDeferred: false }), ['emergency'])
  assert.deepEqual(ids({ ...missing, rothIraSetupDeferred: false }), ['roth'])
})

test('cash goals require a walkthrough choice just like investment goals', () => {
  const data = { investingGoals: [{ name: 'Trip', approach: 'cash' }] }
  const choice = addWalkthrough => getGoalAccountChoice(data, { hasAccount: false, addWalkthrough })
  assert.equal(choice(null), null)
  data.goalAccountSetup = choice(false)
  assert.deepEqual(ids(data), [])
  data.goalAccountSetup = choice(true)
  assert.deepEqual(ids(data), ['goal'])
  data.goalAccountSetup = choice(false)
  assert.deepEqual(ids(data), [])
})

test('one list includes all requested Fidelity accounts, independent of a workplace plan', () => {
  assert.deepEqual(ids({ ...plan, hasEmployer401k: true }), ['emergency', 'goal', 'roth'])
  const saved = confirm(plan, 'emergency')
  assert.deepEqual(ids(saved), ['goal', 'roth'])
  assert.equal(saved.emergencyFundCurrentAmount, 750)
  assert.equal(saved.existingEmergencyFundInstitution, 'Fidelity Investments')
  assert.equal(saved.existingEmergencyFundType, '')
  const opened = confirm(saved, 'roth')
  assert.deepEqual(ids(opened), ['goal'])
  assert.equal(opened.otherRetirementAccountPercent, 0)
  assert.equal(opened.rothIraStartingCents, 10000)
  assert.equal(opened.rothInvestingReviewed, false)
  const done = confirm(opened, 'goal')
  assert.deepEqual(ids(done), [])
  assert.equal(done.goalAccountSetup.location, 'fidelity')
  assert.equal(done.goalAccountSetup.startingCents, 2000)
  assert.equal(done.investingGoals[0].savedCents, 30000)
  assert.deepEqual(confirmedFidelityAccount(done, 'goal'), {})
})

test('a transfer is offered only when requested and not yet confirmed', () => {
  const data = { hasEmergencyFund: true, existingEmergencyFundType: 'checking' }
  assert.deepEqual(ids(data), [])
  const moving = { ...data, moveToFidelity: true }
  assert.equal(fidelityTasks(moving)[0].moving, true)
  assert.deepEqual(ids(confirm(moving, 'emergency')), [])
  assert.deepEqual(ids({ ...moving, existingEmergencyFundInstitution: 'Fidelity' }), [])
})

test('deferred and existing accounts are left alone', () => {
  assert.deepEqual(ids({ ...plan, emergencyAccountSetupDeferred: true, rothIraSetupDeferred: true, goalAccountSetup: { status: 'later' } }), [])
  const existing = {
    hasEmergencyFund: true, contributesToOtherRetirementAccount: true, rothIraInstitution: 'Other',
    goalAccountSetup: { status: 'ready', provider: 'other', location: 'brokerage' },
  }
  assert.deepEqual(ids(existing), [])
  assert.deepEqual(confirm(existing, 'roth'), existing)
})

test('new goals default to Fidelity and use the current savings or investing approach', () => {
  const cash = { ...plan, investingGoals: [{ approach: 'cash' }] }
  assert.equal(getGoalAccountChoice({}, { hasAccount: false, addWalkthrough: true }).provider, 'fidelity')
  assert.equal(fidelityTasks({ ...plan, investmentMethod: 'managed' })[1].name, 'Fidelity Go')
  assert.equal(fidelityTasks(cash)[1].cash, true)
  assert.equal(confirm(cash, 'goal').goalAccountSetup.location, 'fidelity-cash')
})

test('a new brokerage walkthrough requires a choice and can be removed or added back', () => {
  const data = { investingGoals: plan.investingGoals }
  const answer = (addWalkthrough) => getGoalAccountChoice(data, { hasAccount: false, addWalkthrough })
  assert.equal(answer(null), null)
  data.goalAccountSetup = answer(false)
  assert.deepEqual(ids(data), [])
  assert.equal(data.goalAccountSetup.status, 'later')
  data.goalAccountSetup = answer(true)
  assert.deepEqual(ids(data), ['goal'])
  assert.equal(fidelityTasks(data)[0].name, 'Brokerage account')
  data.goalAccountSetup.startingCents = 12500
  data.goalAccountSetup = answer(false)
  assert.deepEqual(ids(data), [])
  assert.equal(data.goalAccountSetup.startingCents, 12500)
  data.investmentMethod = 'managed'
  data.goalAccountSetup = answer(true)
  assert.equal(fidelityTasks(data)[0].name, 'Fidelity Go')
})
