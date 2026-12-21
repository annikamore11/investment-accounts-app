import { getCombinedSavingsRate } from '@/utils/retirementMath'

// Compare the same units and precision that Home displays. Keep cash flow
// signed so moving from a deficit to a surplus includes both sides of zero.
export function getDashboardValues(data, cashflow, retirement) {
  const balance = data.emergencyFundCurrentAmount
  const hasBalance = balance != null && String(balance).trim() !== '' && Number.isFinite(Number(balance))
  return {
    available: cashflow.status === 'unknown' ? null : cashflow.availableCents,
    savings: hasBalance ? Math.round(Number(balance)) : null,
    rate: retirement.complete && !retirement.stale.length
      ? Math.round(getCombinedSavingsRate(data).combinedTotal * 10) / 10
      : null,
  }
}

// Each figure keeps one previous value. Changing one answer shouldn't
// erase comparisons for unrelated figures or turn a missing answer into 0.
export function previousDashboardValues(previous, before, after) {
  const result = {}
  for (const key of Object.keys(after)) {
    if (!Number.isFinite(before[key]) || !Number.isFinite(after[key])) continue
    const prior = before[key] === after[key] ? previous?.[key] : before[key]
    if (Number.isFinite(prior) && prior !== after[key]) result[key] = prior
  }
  return result
}
