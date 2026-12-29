import assert from 'node:assert/strict'
import test from 'node:test'
import { accountDraft, accountEdit } from '@/utils/accountEdits'
import { investmentAccounts, investmentNextStep } from '@/utils/actionPlan'
import { asksAboutGoalInvestments } from '@/utils/goalAccount'
import { currentRothChoices, currentRothHoldings } from '@/utils/retirementInvestments'

const holdings = [{ type: 'Balanced fund', name: 'Fund A', percent: 100 }]
const other = [{ type: 'Bond fund', name: 'Fund B', percent: 70 }]
const data = {
  hasEmergencyFund: true, existingEmergencyFundType: 'money-market', emergencyFundCurrentAmount: 100,
  contributesToOtherRetirementAccount: true, rothIraInstitution: 'Fidelity',
  hasEmployer401k: true, retirement401kInstitution: 'Work',
  retirementHoldings: { roth: { provider: 'Fidelity', holdings }, workplace: { provider: 'Work', holdings } },
  retirementInvestmentChecks: { roth: { provider: 'Fidelity', method: 'manual' }, workplace: 'Work' },
  investingGoals: [{ name: 'Home', approach: 'brokerage', savedCents: 600000 }],
  goalAccountSetup: { type: 'brokerage', status: 'ready', location: 'fidelity', provider: 'fidelity', investments: { status: 'invested', holdings } },
  actionProgress: { schedules: { workplace: { amount: 500 } } },
}
const account = (input, id) => investmentAccounts(input).find(item => item.id === id)
function edit(input, id, values) {
  const item = account(input, id)
  return accountEdit(input, item, { ...accountDraft(input, item), ...values })
}

test('emergency account edits save dollars, enforce Fidelity for the sweep and validate the balance', () => {
  const { fields } = edit(data, 'emergency', { type: 'fidelity-sweep', balance: '$2,408.47', provider: 'Bank' })
  assert.equal(fields.emergencyFundCurrentAmount, 2408.47)
  assert.equal(fields.existingEmergencyFundInstitution, 'Fidelity Investments')
  assert.equal(fields.existingEmergencyFundType, 'fidelity-sweep')
  for (const balance of ['', '0.005', '-100', '1,2']) assert.ok(edit(data, 'emergency', { balance }).error)
  assert.equal(edit(data, 'emergency', { type: 'high-yield-savings', provider: ' My Bank ', balance: '0' }).fields.existingEmergencyFundInstitution, 'My Bank')
})

test('account changes reopen only that review and retain other holdings and recorded schedules', () => {
  const investments = Object.fromEntries(investmentAccounts(data).map(a => [a.id, a.basis]))
  const before = { ...data, actionProgress: { ...data.actionProgress, investments } }
  const { fields } = edit(before, 'workplace', { provider: 'New provider', holdings: other })
  const after = { ...before, ...fields }
  assert.deepEqual(investmentAccounts(after).filter(a => !a.done).map(a => a.id), ['workplace'])
  assert.equal(after.retirementInvestmentChecks.workplace, null)
  assert.deepEqual(after.retirementInvestmentChecks.roth, data.retirementInvestmentChecks.roth)
  assert.deepEqual(currentRothHoldings(after), holdings)
  assert.deepEqual(account(after, 'workplace').holdings, other)
  assert.deepEqual(after.actionProgress, before.actionProgress)
})

test('planned Roth edits remain separate from current holdings until explicitly confirmed', () => {
  const input = { ...data, rothInvestmentPlan: { provider: 'Fidelity', choices: holdings } }
  const planned = { ...input, ...edit(input, 'roth', { holdings: other }).fields }
  assert.deepEqual(currentRothHoldings(planned), holdings)
  assert.deepEqual(currentRothChoices(planned), other)
  const saved = { ...planned, ...edit(planned, 'roth', { planned: false, provider: 'Vanguard' }).fields }
  assert.deepEqual(currentRothHoldings(saved), other)
  assert.deepEqual(currentRothChoices(saved), [])
  assert.equal(saved.retirementInvestmentChecks.roth, null)
  assert.equal(saved.retirementInvestmentChecks.workplace, 'Work')
})

test('goal account changes preserve savings and avoid moving investments to a cash account', () => {
  const invested = { ...data, ...edit(data, 'goal', { location: 'brokerage', holdings: other }).fields }
  assert.equal(invested.goalAccountSetup.provider, 'other')
  assert.deepEqual(invested.goalAccountSetup.investments.holdings, other)
  const cash = { ...invested, ...edit(invested, 'goal', { location: 'high-yield' }).fields }
  assert.equal(asksAboutGoalInvestments(cash), false)
  assert.equal(cash.goalAccountSetup.investments, undefined)
  assert.deepEqual(cash.investingGoals, data.investingGoals)
  assert.equal(investmentNextStep(cash, account(cash, 'goal')), null)
})

test('editing a planned goal keeps it planned and an empty log does not imply a purchase', () => {
  const input = { ...data, goalAccountSetup: { ...data.goalAccountSetup, investments: { status: 'not-yet', choices: holdings } } }
  const updated = { ...input, ...edit(input, 'goal', { holdings: other }).fields }
  assert.deepEqual(updated.goalAccountSetup.investments, { status: 'not-yet', choices: other })
  const cleared = { ...data, ...edit(data, 'roth', { holdings: [] }).fields }
  assert.deepEqual(currentRothHoldings(cleared), [])
  assert.equal(cleared.rothInvestmentAnswer.status, 'unsure')
  assert.equal(investmentNextStep(cleared, account(cleared, 'roth')), null)
})

test('invalid holding percentages cannot be saved in any investment account', () => {
  for (const id of ['workplace', 'roth', 'goal']) {
    const result = edit(data, id, { holdings: [...holdings, ...other] })
    assert.match(result.error, /more than 100%/)
    assert.equal(result.fields, undefined)
  }
})
