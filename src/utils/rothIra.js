import { annualBasePay, annualGrossPay, getPaychecksPerYear } from '@/utils/budgetMath'

// IRS Notices 2025-67 and 2026-66. Both years share the IRA and catch-up amounts.
// https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-ira-contribution-limits
export const ROTH_IRA_ANNUAL_LIMIT = 7500
export const IRA_CATCH_UP_LIMIT = ROTH_IRA_ANNUAL_LIMIT + 1100
const incomeRanges = {
  2026: { single: [153000, 168000], joint: [242000, 252000] },
  2027: { single: [158000, 173000], joint: [250000, 260000] },
}

export const IRA_YEAR = new Date().getFullYear() >= 2027 ? 2027 : 2026

export function projectedRothCents(data, percent, paycheckCents) {
  if (paycheckCents != null) return paycheckCents * getPaychecksPerYear(data)
  if (percent === '' || !Number.isFinite(Number(percent))) return null
  return Math.round(annualBasePay(data) * Number(percent))
}

export function rothLimits(data, amountCents, year = IRA_YEAR) {
  const { single, joint } = incomeRanges[year]
  const gross = annualGrossPay(data)
  const catchUp = data.age === '46+' && data.rothIraCatchUp === true
  const limitCents = (catchUp ? IRA_CATCH_UP_LIMIT : ROTH_IRA_ANNUAL_LIMIT) * 100
  const difference = amountCents == null ? null : amountCents - limitCents
  return {
    year, single, joint, gross, limitCents, difference,
    // Gross pay is only a reason to show guidance. Eligibility depends on
    // filing status and modified AGI, neither of which the budget collects.
    checkIncome: gross >= single[0],
  }
}
