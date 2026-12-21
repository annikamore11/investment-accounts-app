import assert from 'node:assert/strict'
import test from 'node:test'
import { EMERGENCY_ACCOUNTS, emergencyAccount, emergencyAccountFields, emergencyAccountLabel, FIDELITY, hasFidelityEmergencyFund } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { needsEmergencyAccount } from '@/utils/accountSetup'
import { emergencyFundNeedsFidelityMove } from '@/utils/flightPlan'

test('existing emergency accounts retain their type and do not trigger setup or a transfer', () => {
  for (const { value, label } of EMERGENCY_ACCOUNTS) {
    const answer = emergencyAccountFields({}, true, value, 4500)
    assert.equal(emergencyAccountLabel(answer.existingEmergencyFundType), label)
    assert.equal(answer.emergencyFundCurrentAmount, 4500)
    assert.equal(needsEmergencyAccount(answer), false)
    assert.equal(emergencyFundNeedsFidelityMove(answer), false)
  }
})

test('an insured sweep, a bank money market deposit and an investment fund stay distinct', () => {
  const fund = emergencyAccountFields({}, true, 'money-market', 1000)
  assert.equal(fund.existingEmergencyFundInstitution, FIDELITY)
  const sweep = emergencyAccountFields(fund, true, 'fidelity-sweep', 1000)
  assert.equal(sweep.existingEmergencyFundInstitution, FIDELITY)
  assert.notEqual(fund.existingEmergencyFundType, sweep.existingEmergencyFundType)
  const deposit = emergencyAccountFields(sweep, true, 'money-market-deposit', 1000)
  assert.equal(deposit.existingEmergencyFundInstitution, '')
  assert.equal(deposit.existingEmergencyFundType, 'money-market-deposit')
})

test('legacy answers do not silently become SPAXX and unchanged provider details survive edits', () => {
  assert.equal(emergencyAccount('high-yield-money-market'), undefined)
  assert.equal(emergencyAccountLabel('high-yield-money-market'), 'High-yield or money market')
  const previous = { hasEmergencyFund: true, existingEmergencyFundInstitution: 'Credit union', existingEmergencyFundType: 'traditional' }
  assert.equal(emergencyAccountFields(previous, true, 'traditional', 300).existingEmergencyFundInstitution, 'Credit union')
})

test('starting from zero clears the old account without losing a later decision to defer', () => {
  const existing = emergencyAccountFields({}, true, 'money-market', 300)
  const fresh = emergencyAccountFields(existing, false, 'money-market', 0)
  assert.equal(needsEmergencyAccount(fresh), true)
  assert.equal(fresh.existingEmergencyFundType, '')
  assert.equal(fresh.existingEmergencyFundInstitution, '')
  assert.equal(fresh.emergencyFundCurrentAmount, 0)
  const later = emergencyAccountFields({ ...fresh, emergencyAccountSetupDeferred: true }, false, '', 500)
  assert.equal(needsEmergencyAccount(later), false)
})

test('Fidelity transfer resources require a confirmed emergency account at Fidelity', () => {
  const confirmed = { hasEmergencyFund: true, existingEmergencyFundInstitution: FIDELITY }
  assert.equal(hasFidelityEmergencyFund(confirmed), true)
  assert.equal(hasFidelityEmergencyFund({ ...confirmed, hasEmergencyFund: false }), false)
  assert.equal(hasFidelityEmergencyFund({ hasEmergencyFund: true, emergencyFundInstitution: FIDELITY, moveToFidelity: true }), false)
  assert.equal(hasFidelityEmergencyFund({ hasEmergencyFund: true, rothIraInstitution: FIDELITY }), false)
  assert.equal(hasFidelityEmergencyFund({ hasEmergencyFund: true, existingEmergencyFundType: 'high-yield-money-market' }), false)
  for (const type of ['money-market', 'fidelity-sweep']) {
    const answer = emergencyAccountFields({}, true, type, 0)
    assert.equal(hasFidelityEmergencyFund(answer), true)
    assert.equal(hasFidelityEmergencyFund(emergencyAccountFields(answer, true, 'checking', 0)), false)
    const typeOnly = { hasEmergencyFund: true, existingEmergencyFundType: type }
    assert.equal(hasFidelityEmergencyFund(typeOnly), true)
    assert.equal(emergencyFundNeedsFidelityMove({ ...typeOnly, moveToFidelity: true }), false)
    assert.equal(hasFidelityEmergencyFund({ ...typeOnly, existingEmergencyFundInstitution: 'Local bank' }), false)
  }
})
