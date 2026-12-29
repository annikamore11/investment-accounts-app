import assert from 'node:assert/strict'
import test from 'node:test'
import { ROTH_PROVIDERS, WORKPLACE_PROVIDERS, UNKNOWN_PROVIDER, savedProvider } from '@/components/journey/sections/Retirement/providers'
import { rothIraNeedsFidelityMove } from '@/utils/flightPlan'

test('provider choices round-trip and preserve unlisted saved providers', () => {
  for (const providers of [ROTH_PROVIDERS, WORKPLACE_PROVIDERS]) {
    assert.equal(new Set(providers).size, providers.length)
    for (const choice of [...providers, 'Other', UNKNOWN_PROVIDER, 'Local Credit Union']) {
      assert.equal(savedProvider(choice, providers), choice)
    }
    assert.equal(savedProvider(null, providers), '')
    assert.equal(savedProvider(' fidelity investments ', providers), 'Fidelity')
    assert.equal(savedProvider('SCHWAB', providers), 'Charles Schwab')
    assert.equal(savedProvider('vanguard', providers), 'Vanguard')
  }
})

test('a provider choice alone never adds a transfer to the plan', () => {
  const data = { contributesToOtherRetirementAccount: true, rothIraInstitution: 'Vanguard' }
  assert.equal(rothIraNeedsFidelityMove(data), false)
})

// Retirement no longer asks where an existing Roth IRA lives — asking to
// add the walkthrough is enough on its own, whatever (if anything) is on
// record for the institution. The one thing that still turns the move
// off is the institution already reading as Fidelity — set only once the
// move is actually confirmed done (see FlightPlanTierActions).
test('wanting the walkthrough added to the plan requests a move, unless it already reads as Fidelity', () => {
  const requested = { contributesToOtherRetirementAccount: true, moveRothIraToFidelity: true }
  assert.equal(rothIraNeedsFidelityMove(requested), true)
  for (const provider of ['', UNKNOWN_PROVIDER, 'Vanguard']) {
    assert.equal(rothIraNeedsFidelityMove({ ...requested, rothIraInstitution: provider }), true)
  }
  for (const provider of ['Fidelity', 'Fidelity Investments']) {
    assert.equal(rothIraNeedsFidelityMove({ ...requested, rothIraInstitution: provider }), false)
  }
  assert.equal(rothIraNeedsFidelityMove({ ...requested, contributesToOtherRetirementAccount: false }), false)
})
