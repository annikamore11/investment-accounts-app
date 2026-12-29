import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlanStatus, implementationFields } from '@/utils/planStatus'
import { getPlannedRetirementContributions } from '@/utils/retirementMath'

const flow = { gross: 6000, taxesWithheld: true, iraMonthly: 150 }
const data = { hasEmployer401k: true, companyMatch: 0, userContribution: 5,
  investingGoals: [{ name: 'House' }], actionProgress: { schedules: { goal: { method: 'automatic' } } } }
const allocations = { roth: 15000, retirement: 21000, goal: 85000 }
const checkIn = (d, amounts, plan = allocations, cashflow = flow) => ({
  ...d, ...implementationFields(d, getPlanStatus(d, cashflow, plan).items, amounts),
})

test('payroll and the recorded IRA count once regardless of the automation method', () => {
  const report = getPlanStatus(data, flow, allocations)
  assert.equal(report.status, null)
  assert.deepEqual(report.items.map(i => i.id), ['retirement', 'goal'])
  const before = getPlannedRetirementContributions(data, flow, allocations)
  assert.equal(before.currentRate, 7.5)
  assert.equal(before.plannedRate, 11)
  const partial = checkIn(data, { retirement: 21000, goal: 0 })
  assert.equal(getPlanStatus(partial, flow, allocations).status, 'some')
  assert.equal(getPlannedRetirementContributions(partial, flow, allocations).currentRate, 11)
  assert.deepEqual(partial.actionProgress.schedules, data.actionProgress.schedules)
  const notYet = checkIn(data, { retirement: 0, goal: 0 })
  assert.equal(getPlanStatus(notYet, flow, allocations).status, 'none')
  assert.equal(getPlannedRetirementContributions(notYet, flow, allocations).currentRate, 7.5)
})

test('a revised plan keeps previous contributions but never silently adopts a new amount', () => {
  const all = checkIn(data, allocations)
  assert.equal(getPlanStatus(all, flow, allocations).status, 'all')
  const revised = { ...allocations, retirement: 45000 }
  const report = getPlanStatus(all, flow, revised)
  assert.equal(report.status, null)
  assert.equal(report.items.find(i => i.id === 'retirement').baseline, 21000)
  assert.equal(report.items.find(i => i.id === 'goal').answered, true)
  assert.equal(getPlannedRetirementContributions(all, flow, revised).currentRate, 11)
  assert.equal(getPlannedRetirementContributions(all, flow, revised).plannedRate, 15)
  const changed = { ...all, investingGoals: [{ name: 'Trip' }] }
  assert.equal(getPlanStatus(changed, flow, allocations).current.goal, 0)
})

test('a reported Roth contribution replaces the snapshot amount and a new snapshot takes priority', () => {
  const plan = { roth: 30000 }
  const updated = checkIn(data, plan, plan)
  assert.equal(getPlannedRetirementContributions(updated, flow, plan).currentRate, 10)
  assert.equal(getPlanStatus(updated, { ...flow, iraMonthly: 240 }, plan).current.roth, 24000)
  assert.equal(getPlanStatus(data, flow, { roth: 15000 }).items.length, 0)
})

test('tax projections stay separate from a partial set-aside and expire when income changes', () => {
  const taxes = { ...flow, taxesWithheld: false, tax: 660 }
  const plan = { tax: 66000 }
  assert.equal(getPlanStatus(data, taxes, plan).taxReported, false)
  const partial = checkIn(data, { tax: 45000 }, plan, taxes)
  const report = getPlanStatus(partial, taxes, plan)
  assert.equal(report.current.tax, 45000)
  assert.equal(report.status, 'some')
  assert.equal(report.taxReported, true)
  assert.equal(getPlanStatus(partial, { ...taxes, gross: 7000 }, plan).taxReported, false)
  assert.equal(getPlanStatus(partial, flow, allocations).current.tax, undefined)
})

test('a goal check-in keeps an unchanged 15% retirement rate despite rounded budget dollars', () => {
  const snapshot = { ...data, contributesToOtherRetirementAccount: true, otherRetirementAccountPercent: 10 }
  const cashflow = { ...flow, gross: 6004, iraMonthly: 600 }
  const plan = { roth: 60000, goal: 10000 }
  const updated = checkIn(snapshot, { goal: 10000 }, plan, cashflow)
  const result = getPlannedRetirementContributions(updated, cashflow, plan)
  assert.equal(result.currentRate, 15)
  assert.equal(result.plannedRate, 15)
})
