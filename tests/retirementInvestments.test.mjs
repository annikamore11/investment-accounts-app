import assert from 'node:assert/strict'
import test from 'node:test'
import { currentRothChoices, currentRothHoldings, rothChoiceFields, asksAboutRothInvestments, getRothInvestingAction, investmentChecked, rothAutomationMethod, investmentSplit, rothInvestmentAnswer, rothLogFields, rothPaycheckAmounts, validateHoldings } from '@/utils/retirementInvestments'

const both = {
  hasEmployer401k: true, userContribution: '6', retirement401kInstitution: 'Vanguard',
  contributesToOtherRetirementAccount: true, rothIraInstitution: 'Fidelity',
}

test('only regular contributors get the Roth investment question during onboarding', () => {
  assert.equal(asksAboutRothInvestments({ ...both, otherRetirementAccountPercent: 4 }), true)
  assert.equal(asksAboutRothInvestments({ ...both, otherRetirementAccountPercent: 0, rothIraPerPaycheckCents: 1 }), true)
  assert.equal(asksAboutRothInvestments({ ...both, otherRetirementAccountPercent: 4, rothIraPerPaycheckCents: 0 }), false)
  assert.equal(asksAboutRothInvestments({ ...both, rothIraStartingCents: 20000 }), false)
  assert.equal(asksAboutRothInvestments({ ...both, contributesToOtherRetirementAccount: false, otherRetirementAccountPercent: 4 }), false)
})

test('investing is a next step until the guide or the log is complete, independent of automation', () => {
  assert.equal(getRothInvestingAction({}), null)
  assert.equal(getRothInvestingAction({ ...both, contributesToOtherRetirementAccount: false }), null)
  assert.equal(getRothInvestingAction(both).view, 'roth-investing')
  const deferred = { ...both, rothInvestingReviewed: true }
  assert.equal(getRothInvestingAction(deferred), null)
  const pending = { ...deferred, ...rothLogFields(deferred, 'Fidelity', 'not-yet') }
  assert.equal(getRothInvestingAction(pending).action, 'Invest my Roth IRA money')
  assert.equal(getRothInvestingAction({ ...pending, retirementInvestmentChecks: { roth: 'Fidelity' } }).view, 'roth-investing')
  const logged = { ...pending, ...rothLogFields(pending, 'Fidelity', 'invested', [fund('100')]) }
  assert.equal(getRothInvestingAction(logged), null)
})

test('Roth records keep the workplace log and never imply an automatic purchase', () => {
  const workplace = { provider: 'Vanguard', holdings: [fund('50')] }
  const data = { ...both, retirementHoldings: { workplace }, retirementInvestmentChecks: { workplace: 'Vanguard' } }
  const recorded = { ...data, ...rothLogFields(data, 'Fidelity', 'invested', [fund('25')]) }
  assert.equal(rothInvestmentAnswer(recorded), 'invested')
  assert.deepEqual(recorded.retirementHoldings.workplace, workplace)
  assert.equal(investmentChecked(recorded, 'roth'), false)
  assert.equal(investmentChecked(recorded, 'workplace'), true)
  assert.equal(rothInvestmentAnswer({ ...recorded, rothIraInstitution: 'Schwab' }), null)
  assert.equal(investmentChecked({ ...recorded, retirement401kInstitution: 'Schwab' }, 'workplace'), false)
})

test('a status answer is separate from recorded purchases and tied to the provider', () => {
  for (const status of ['not-yet', 'unsure']) {
    const data = { ...both, ...rothLogFields(both, 'Fidelity', status) }
    assert.equal(rothInvestmentAnswer(data), status)
    assert.equal(data.retirementHoldings, undefined)
    assert.equal(rothInvestmentAnswer({ ...data, rothIraInstitution: 'Vanguard' }), null)
    const recorded = { ...data, ...rothLogFields(data, 'Fidelity', 'invested', [fund('')]) }
    assert.equal(rothInvestmentAnswer(recorded), 'invested')
    assert.equal(investmentChecked(recorded, 'roth'), false)
  }
})

const fund = (percent) => ({ type: 'U.S. stock fund', name: ' Index ', percent })
test('current holdings support partial information and exact hundredths', () => {
  assert.deepEqual(validateHoldings([fund('')]).holdings[0], { type: 'U.S. stock fund', name: 'Index', percent: null })
  assert.equal(validateHoldings([fund('33.33'), fund('33.33'), fund('33.34')]).total, 100)
  assert.equal(validateHoldings([fund('25'), fund(null)]).total, 25)
  assert.deepEqual(validateHoldings([]).holdings, [])
})

test('fund percentages cannot exceed the account balance', () => {
  for (const amount of ['-2', '0', '100.001', 'NaN', '101', '1e2']) assert.ok(validateHoldings([fund(amount)]).error)
  assert.ok(validateHoldings([fund('70'), fund('30.01')]).error)
  assert.ok(validateHoldings([{ ...fund('20'), type: '' }]).error)
})

test('automation answers follow the provider and read older confirmations', () => {
  const legacy = { ...both, retirementInvestmentChecks: { roth: 'Fidelity' } }
  assert.equal(rothAutomationMethod(legacy), 'automatic')
  assert.equal(rothAutomationMethod(both), '')
  for (const method of ['manual', 'cash', 'unsure', 'automatic']) {
    const data = { ...both, retirementInvestmentChecks: { roth: { provider: 'Fidelity', method } } }
    assert.equal(rothAutomationMethod(data), method)
    assert.equal(investmentChecked(data, 'roth'), method === 'automatic')
    assert.equal(rothAutomationMethod({ ...data, rothIraInstitution: 'Vanguard' }), '')
  }
})

test('Roth examples use the plan schedule or the recorded amount, excluding other retirement savings', () => {
  const data = { ...both, payFrequency: 'biweekly', rothIraPerPaycheckCents: 15001 }
  assert.deepEqual(rothPaycheckAmounts(data), [15001])
  assert.deepEqual(rothPaycheckAmounts({ payFrequency: 'biweekly', incomeEntryAmount: 52000, incomeEntryBasis: 'gross', incomeEntryMode: 'salary', otherRetirementAccountPercent: 5 }), [10000])
  const plan = { allocations: { roth: 30000, retirement: 50000 }, firstShare: 60 }
  assert.deepEqual(rothPaycheckAmounts(data, plan), [10000])
  assert.deepEqual(rothPaycheckAmounts({ ...data, payFrequency: 'semimonthly' }, plan), [18000, 12000])
  assert.deepEqual(rothPaycheckAmounts(data, { allocations: { roth: 0 } }), [0])
})

test('only complete holding percentages produce an example and every cent is accounted for', () => {
  assert.deepEqual(investmentSplit([fund(80), fund(20)], 15000), [12000, 3000])
  assert.deepEqual(investmentSplit([fund(50), fund(50)], 15001), [7501, 7500])
  assert.equal(investmentSplit([fund(60), fund(null)], 15000), null)
  assert.equal(investmentSplit([fund(80)], 15000), null)
  assert.equal(investmentSplit([fund(100)], 0), null)
})

test('a planned Roth investment can be revisited before it becomes a holding', () => {
  const choices = [fund(100)]
  const planned = { ...both, ...rothChoiceFields(both, 'Fidelity', choices, false) }
  assert.deepEqual(currentRothChoices(planned), choices)
  assert.deepEqual(currentRothHoldings(planned), [])
  assert.deepEqual(currentRothChoices({ ...planned, rothIraInstitution: 'Vanguard' }), [])
  assert.equal(investmentChecked(planned, 'roth'), false)
  const purchased = { ...planned, ...rothChoiceFields(planned, 'Fidelity', choices, true) }
  assert.deepEqual(currentRothHoldings(purchased), choices)
  assert.deepEqual(currentRothChoices(purchased), [])
  assert.equal(investmentChecked(purchased, 'roth'), false)
})
