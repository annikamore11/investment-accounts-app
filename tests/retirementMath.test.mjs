// The affordability check is the one place a recommendation gets tested
// against whether the person can actually pay for it, so the two ways it
// can be wrong both matter: saying "you can't afford this" to someone who
// can, and staying silent for someone who can't.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getAffordabilityNote,
  getContributionSummary,
  getCombinedSavingsRate,
  formatMatchTarget,
  getMatchBeforeRothSuggestion,
  getMonthlyDollarsForPercent,
  getPercentForMonthlyDollars,
  getPerPaycheckDollarsForPercent,
  getPercentForPerPaycheckDollars,
  getPlannedRetirementContributions,
  clearedEmployer401kFields,
} from '@/utils/retirementMath'
import { getFreeToInvest, getIncomeFigures, getMoneyFlow } from '@/utils/budgetMath'

const base = {
  employment: 'employed-company',
  taxesWithheld: true,
  taxStateCode: 'CA',
  payFrequency: 'biweekly',
  incomeEntryMode: 'salary',
  incomeEntryBasis: 'gross',
  incomeEntryAmount: 73020,
  grossMonthlyIncome: 6085,
  netMonthlyIncome: '',
  incomeEstimatedSide: 'net',
  monthlyExpenses: 3200,
  debts: [{ minPayment: 250 }],
  hasEmployer401k: true,
  userContribution: 5,
  contributingRothIn401k: false,
}

test('401(k) conversions and employer match use regular pay even with a bonus', () => {
  const data = {
    ...base, incomeEntryAmount: 60000, grossMonthlyIncome: 5000, payFrequency: 'semimonthly',
    hasBonusIncome: true, annualBonusAmount: 12000, companyMatch: 4,
  }
  assert.equal(getMonthlyDollarsForPercent(data, 5), 250)
  assert.equal(getPercentForMonthlyDollars(data, 250), 5)
  assert.equal(getPerPaycheckDollarsForPercent(data, 5), 125)
  assert.equal(getPercentForPerPaycheckDollars(data, 125), 5)
  const planned = getPlannedRetirementContributions(data, getMoneyFlow(data), {})
  assert.equal(planned.payrollCents, 25000)
  assert.equal(planned.matchCents, 20000)
})

test('the confirmed retirement rate replaces the recorded Roth amount and includes existing payroll and match', () => {
  const journey = { ...base, companyMatch: 4, retirementBalanceCents: 20000000 }
  const cashflow = { gross: 6000, iraMonthly: 180 }
  const planned = getPlannedRetirementContributions(journey, cashflow, { roth: 24000, retirement: 30000 })
  assert.deepEqual(planned, {
    payrollCents: 30000,
    matchCents: 24000,
    rothCents: 24000,
    extraCents: 30000,
    ownMonthlyCents: 84000,
    currentRate: 12,
    plannedRate: 18,
  })
  assert.deepEqual(
    getPlannedRetirementContributions({ ...journey, retirementBalanceCents: 0 }, cashflow, { roth: 24000, retirement: 30000 }),
    planned,
  )
})

test('self-employed plans can project a retirement rate without importing stale payroll contributions', () => {
  const journey = { ...base, employment: 'self-employed', hasEmployer401k: false, companyMatch: 4 }
  assert.equal(getPlannedRetirementContributions(journey, { gross: 6000, iraMonthly: 180 }, { roth: 24000, retirement: 36000 }).plannedRate, 10)
  assert.equal(getPlannedRetirementContributions(journey, { gross: 0, iraMonthly: 0 }, { roth: 0, retirement: 0 }), null)
})

test('it judges against money that is actually spare, not raw leftover', () => {
  const withIra = { ...base, contributesToOtherRetirementAccount: true, otherRetirementAccountPercent: 10 }
  const free = getFreeToInvest(withIra)
  // A cost just over what's free is flagged; just under is not.
  assert.equal(getAffordabilityNote(withIra, free + 1).exceedsFree, true)
  assert.equal(getAffordabilityNote(withIra, free - 1).exceedsFree, false)
  // And "free" excludes the Roth IRA, so it is smaller than plain leftover.
  assert.ok(free < getFreeToInvest({ ...withIra, contributesToOtherRetirementAccount: false }))
})

test('it stays quiet until there is a budget to judge against', () => {
  const noBudget = { ...base, monthlyExpenses: 0 }
  const note = getAffordabilityNote(noBudget, 100000)
  assert.equal(note.known, false)
  assert.equal(note.exceedsFree, false, 'an unanswered budget must not read as "spends nothing"')

  const budgeted = getAffordabilityNote(base, 100000)
  assert.equal(budgeted.known, true)
  assert.equal(budgeted.exceedsFree, true)
})

test('it takes the real cost to take-home, not a percent of gross', () => {
  // This is the bug the rewrite fixed: a traditional contribution's cost to
  // spendable money is less than the contribution, because tax stops being
  // withheld on it. Charging the gross amount called affordable increases
  // unaffordable.
  const free = getFreeToInvest(base)
  const grossAmount = getMonthlyDollarsForPercent(base, 10)

  const plainNet = getIncomeFigures({ ...base, userContribution: 0 }).net
  const atTen = getIncomeFigures({ ...base, userContribution: 10 }).net
  const realCost = plainNet - atTen

  assert.ok(realCost < grossAmount, 'a traditional contribution should cost less than it contributes')
  // A case where the two answers differ: the gross amount exceeds what is
  // free but the real cost does not.
  if (grossAmount > free && realCost < free) {
    assert.equal(getAffordabilityNote(base, realCost).exceedsFree, false)
    assert.equal(getAffordabilityNote(base, grossAmount).exceedsFree, true)
  }
  // Either way the function is answering about the number it was handed.
  assert.equal(getAffordabilityNote(base, realCost).free, free)
})

test('percent and dollars convert both ways, and survive a zero income', () => {
  assert.equal(getMonthlyDollarsForPercent(base, 10), 609)
  assert.equal(Math.round(getPercentForMonthlyDollars(base, 609) * 100) / 100, 10.01)
  assert.equal(getMonthlyDollarsForPercent(base, 0), 0)

  // No income yet: a division that would be NaN returns 0 instead.
  assert.equal(getPercentForMonthlyDollars({}, 500), 0)
  assert.equal(getMonthlyDollarsForPercent({}, 10), 0)
})

test('per-paycheck conversion matches the election someone actually types in', () => {
  // Biweekly: 2.17 paychecks a month.
  const monthly = getMonthlyDollarsForPercent(base, 10)
  assert.equal(getPerPaycheckDollarsForPercent(base, 10), Math.round(monthly / 2.17))
  // And back again, within rounding.
  const back = getPercentForPerPaycheckDollars(base, getPerPaycheckDollarsForPercent(base, 10))
  assert.ok(Math.abs(back - 10) < 0.2, `round-tripped to ${back}`)
})

test('clearedEmployer401kFields returns every 401(k) answer, and writes none', () => {
  const fields = clearedEmployer401kFields()
  assert.deepEqual(Object.keys(fields).sort(), [
    'annualMatchLimitCents', 'bonus401kMode', 'bonus401kPercent',
    'canContributeRothIn401k', 'companyMatch', 'contributingRothIn401k', 'employerMatchTiers',
    'matchAfterTenure', 'userContribution',
  ])
  // Applying them leaves nothing for the estimate to deduct.
  const cleared = { ...base, ...fields }
  assert.equal(getIncomeFigures(cleared).contributionPercent, 0)
  assert.equal(getIncomeFigures(cleared).deductions, 0)
})

test('the annual employer limit caps only matching dollars and tracks changes to regular pay', () => {
  const data = { ...base, incomeEntryAmount: 100000, grossMonthlyIncome: 8333, companyMatch: 6,
    annualMatchLimitCents: 300000, hasBonusIncome: true, annualBonusAmount: 20000 }
  const match = getContributionSummary(data)
  assert.equal(match.company, 3)
  assert.equal(match.fullMatchContribution, 3)
  assert.equal(match.annualMatchCents, 300000)
  assert.equal(match.user, 5)
  assert.equal(match.missingMatch, false)
  assert.equal(getCombinedSavingsRate(data).combinedTotal, 8)
  assert.equal(getMoneyFlow(data).net, getMoneyFlow({ ...data, annualMatchLimitCents: null }).net)
  const lower = getContributionSummary({ ...data, incomeEntryAmount: 40000 })
  assert.equal(lower.annualMaxMatchCents, 240000)
  assert.equal(lower.annualMatchCents, 200000)
  assert.equal(lower.missingMatch, true)
  assert.equal(getContributionSummary({ ...data, hasEmployer401k: false }).annualLimitCents, null)
  assert.equal(getContributionSummary({ ...data, companyMatch: 0 }).annualLimitCents, null)
})

test('partial and tiered matches stop at the cap even partway through a tier', () => {
  const data = { ...base, incomeEntryAmount: 120000, grossMonthlyIncome: 10000, companyMatch: 4,
    employerMatchTiers: [{ rate: 100, width: 3 }, { rate: 50, width: 2 }], annualMatchLimitCents: 420000 }
  const match = getContributionSummary(data)
  assert.equal(match.fullMatchContribution, 4)
  assert.equal(match.capturedMatch, 3.5)
  assert.equal(match.missingMatch, false)
  assert.equal(getPlannedRetirementContributions(data, getMoneyFlow(data), {}).matchCents, 35000)
  const partial = getContributionSummary({ ...data, userContribution: 3, annualMatchLimitCents: 200000,
    employerMatchTiers: [{ rate: 50, width: 8 }] })
  assert.equal(partial.annualMatchCents, 180000)
  assert.equal(partial.missingMatch, true)
  assert.equal(formatMatchTarget(partial.fullMatchContribution), '3.4%')
})

test('an annual match cap needs a pay amount before claiming the match', () => {
  const match = getContributionSummary({ hasEmployer401k: true, companyMatch: 4, userContribution: 4, annualMatchLimitCents: 100000 })
  assert.equal(match.matchKnown, false)
  assert.equal(match.annualMatchCents, null)
  assert.equal(match.needsMatchPay, true)
})

test('the contribution needed for a tiered match can be higher than the amount the employer adds', () => {
  const journeyData = {
    hasEmployer401k: true, userContribution: 4, companyMatch: 4,
    employerMatchTiers: [{ rate: 100, width: 3 }, { rate: 50, width: 2 }],
    contributesToOtherRetirementAccount: true, otherRetirementAccountPercent: 2,
  }
  const { company, capturedMatch, fullMatchContribution, missingMatch } = getContributionSummary(journeyData)
  assert.deepEqual({ company, capturedMatch, fullMatchContribution, missingMatch }, {
    company: 4, capturedMatch: 3.5, fullMatchContribution: 5, missingMatch: true,
  })
  assert.match(getMatchBeforeRothSuggestion(journeyData).detail, /5% of your pay/)
  assert.equal(getMatchBeforeRothSuggestion({ ...journeyData, userContribution: 5 }), null)
  assert.equal(getMatchBeforeRothSuggestion({ ...journeyData, companyMatch: '' }), null)
  assert.equal(getMatchBeforeRothSuggestion({ ...journeyData, otherRetirementAccountPercent: 0 }), null)
})
