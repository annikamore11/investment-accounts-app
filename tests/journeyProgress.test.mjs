// These helpers exist so that one answer is one database write. The thing
// worth testing is that they return fields instead of performing writes,
// and that a caller merging all of them produces the state the old run of
// per-key writes was trying to reach.
import test from 'node:test'
import assert from 'node:assert/strict'
import { staleStepFields } from '@/utils/journeyProgress'
import { clearedIncomeFields } from '@/utils/budgetMath'
import { clearedEmployer401kFields } from '@/utils/retirementMath'

const journey = {
  completedSteps: { budget: [0, 1, 2], retirement: [0] },
  staleSteps: { budget: [], retirement: [] },
}

test('marking a step stale un-completes it and flags it, in one object', () => {
  const fields = staleStepFields(journey, 'budget', 1)
  assert.deepEqual(fields.completedSteps.budget, [0, 2])
  assert.deepEqual(fields.staleSteps.budget, [1])
  // Other sections are carried through untouched.
  assert.deepEqual(fields.completedSteps.retirement, [0])
})

test('it changes nothing when there is nothing to change', () => {
  // Step 9 was never completed and is already not stale.
  assert.deepEqual(staleStepFields(journey, 'budget', 9), { staleSteps: { budget: [9], retirement: [] } })
  // Already stale and already not completed: nothing at all.
  const already = { completedSteps: { budget: [0] }, staleSteps: { budget: [1] } }
  assert.deepEqual(staleStepFields(already, 'budget', 1), {})
})

test('it does not mind a journey saved before these fields existed', () => {
  assert.deepEqual(staleStepFields({}, 'budget', 0), { staleSteps: { budget: [0] } })
  assert.deepEqual(staleStepFields({ completedSteps: {} }, 'budget', 0), { staleSteps: { budget: [0] } })
})

test('none of the three helpers writes anything', () => {
  // Each takes no setter and returns a plain object: the whole point of the
  // change, since each call used to be its own non-atomic database write.
  assert.equal(staleStepFields.length, 3, 'staleStepFields should take (journeyData, sectionId, stepIndex)')
  assert.equal(clearedIncomeFields.length, 0)
  assert.equal(clearedEmployer401kFields.length, 0)
  for (const result of [staleStepFields(journey, 'budget', 1), clearedIncomeFields(), clearedEmployer401kFields()]) {
    assert.equal(typeof result, 'object')
    assert.ok(!Array.isArray(result))
  }
})

test('the whole "I switched to self-employed" answer composes into one object', () => {
  // This is what WorkAndAge.jsx now builds and writes once, where it used
  // to make up to 27 separate writes.
  const fields = {
    employment: 'self-employed',
    age: '25-34',
    hasEmployer401k: false,
    ...clearedEmployer401kFields(),
    ...clearedIncomeFields(),
    ...staleStepFields(journey, 'budget', 1),
  }
  // Nothing got lost to a key collision between the three sources.
  assert.equal(fields.employment, 'self-employed')
  assert.equal(fields.hasEmployer401k, false)
  assert.equal(fields.userContribution, '')
  assert.equal(fields.netMonthlyIncome, '')
  assert.deepEqual(fields.completedSteps.budget, [0, 2])
  assert.deepEqual(fields.staleSteps.budget, [1])

  // The three sources don't overlap, so the merge order can't matter.
  const keys = [
    Object.keys(clearedEmployer401kFields()),
    Object.keys(clearedIncomeFields()),
    Object.keys(staleStepFields(journey, 'budget', 1)),
  ]
  const all = keys.flat()
  assert.equal(all.length, new Set(all).size, 'two helpers write the same field; merge order would matter')
})
