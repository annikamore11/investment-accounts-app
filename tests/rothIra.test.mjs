import { test } from 'node:test'
import assert from 'node:assert/strict'
import { projectedRothCents, rothLimits } from '@/utils/rothIra'
import { annualGrossPay, getRetirementFromTakeHome, getRothRate } from '@/utils/budgetMath'

const income = { age: '26-35', grossMonthlyIncome: 6500, payFrequency: 'monthly' }

test('the full-year comparison uses exact paycheck amounts, including cents', () => {
  for (const [payFrequency, cents, difference] of [
    ['monthly', 12500, -600000], ['monthly', 62500, 0], ['monthly', 62501, 12],
    ['semimonthly', 31250, 0], ['biweekly', 28846, -4], ['weekly', 14424, 48],
    ['monthly', 0, -750000],
  ]) {
    const data = { ...income, payFrequency, contributesToOtherRetirementAccount: true, rothIraPerPaycheckCents: cents }
    const projected = projectedRothCents(data, 9.6, cents)
    assert.equal(rothLimits(data, projected, 2026).difference, difference)
    assert.equal(getRetirementFromTakeHome(data), Math.round(projected / 1200))
  }
})

test('percent projections use exact regular salary or paychecks, excluding bonuses', () => {
  const data = { ...income, incomeEntryMode: 'salary', incomeEntryBasis: 'gross', incomeEntryAmount: 89999, hasBonusIncome: true, annualBonusAmount: 10001 }
  assert.equal(projectedRothCents(data, '7.5', null), 674993)
  assert.equal(projectedRothCents(data, '', null), null)
  assert.equal(projectedRothCents(data, '.', null), null)
  const paycheck = { ...data, incomeEntryMode: 'paycheck', incomeEntryAmount: 6000, payFrequency: 'biweekly' }
  assert.equal(projectedRothCents(paycheck, 4, null), 624000)
  assert.equal(annualGrossPay(paycheck), 166001)
})

test('a bonus can trigger the income prompt without changing a fixed Roth contribution or its rate', () => {
  const base = { ...income, grossMonthlyIncome: 12000, rothIraPerPaycheckCents: 60000 }
  const bonus = { ...base, hasBonusIncome: true, annualBonusAmount: 12000 }
  assert.equal(rothLimits(base, null, 2026).checkIncome, false)
  assert.equal(rothLimits(bonus, null, 2026).checkIncome, true)
  assert.equal(getRothRate(bonus), 5)
  assert.equal(projectedRothCents(bonus, null, bonus.rothIraPerPaycheckCents), 720000)
})

test('46+ alone does not imply eligibility for the catch-up amount', () => {
  const data = { ...income, age: '46+' }
  assert.equal(rothLimits(data, 860000).difference, 110000)
  assert.equal(rothLimits({ ...data, rothIraCatchUp: true }, 860000).difference, 0)
  assert.equal(rothLimits({ ...income, rothIraCatchUp: true }, 750000).difference, 0)
})

test('income prompts use gross pay only to flag a check of filing status and MAGI', () => {
  const data = { ...income, grossMonthlyIncome: 12750 }
  assert.equal(rothLimits({ ...data, grossMonthlyIncome: 12749 }, null, 2026).checkIncome, false)
  const rules = rothLimits(data, null, 2026)
  assert.equal(rules.checkIncome, true)
  assert.deepEqual(rules.single, [153000, 168000])
  assert.deepEqual(rules.joint, [242000, 252000])
  assert.equal(rothLimits(data, null, 2027).checkIncome, false)
  assert.deepEqual(rothLimits(data, null, 2027).joint, [250000, 260000])
})

test('a fixed Roth contribution keeps its dollar amount when pay changes', () => {
  const data = { ...income, contributesToOtherRetirementAccount: true, rothIraPerPaycheckCents: 62500 }
  assert.equal(getRothRate(data), 9.6)
  const raise = { ...data, grossMonthlyIncome: 12500 }
  assert.equal(getRothRate(raise), 5)
  assert.equal(getRetirementFromTakeHome(raise), 625)
})
