// Shared by the Retirement section's plan step so "what should this person do
// next" is computed once from their numbers, not re-derived per component.

import { getPlanStatus } from '@/utils/planStatus'
import { annualBasePay, getFreeToInvest, getGrossMonthlyIncome, getPaychecksPerMonth, getRothRate } from '@/utils/budgetMath'

export const RETIREMENT_GOAL_PERCENT = 15

// Every field that only makes sense once there's a 401(k) — cleared
// together whenever hasEmployer401k flips to false, so an answer from a
// previous "employed at a company" pass (match %, contribution %, Roth
// capability) can't keep feeding the recommendation after someone says
// they don't have a 401(k) anymore. Called from WorkAndAge.jsx, the one
// place that can set hasEmployer401k false.
//
// Returns the fields rather than writing them — see clearedIncomeFields
// in budgetMath.js for why.
export const clearedEmployer401kFields = () => ({
  bonus401kMode: null,
  bonus401kPercent: null,
  companyMatch: '',
  annualMatchLimitCents: null,
  employerMatchTiers: [],
  userContribution: '',
  matchAfterTenure: null,
  canContributeRothIn401k: null,
  contributingRothIn401k: null,
})

// Use regular pre-tax pay for both directions of the conversion.
export const getMonthlyDollarsForPercent = (journeyData, percent) =>
  Math.round(getGrossMonthlyIncome(journeyData) * (percent / 100))

// Inverse of the above — lets an input accept a raw dollar amount and
// store it back as the canonical percent the rest of this file works in.
export const getPercentForMonthlyDollars = (journeyData, dollars) => {
  const gross = getGrossMonthlyIncome(journeyData)
  return gross > 0 ? (dollars / gross) * 100 : 0
}

// 401(k)/Roth IRA elections are set per paycheck, not monthly — with
// biweekly or semimonthly pay, "monthly" is an average nobody actually
// sees on a pay stub. These convert to/from the same per-paycheck figure
// someone would type into their plan's contribution election.
export const getPerPaycheckDollarsForPercent = (journeyData, percent) =>
  Math.round(getMonthlyDollarsForPercent(journeyData, percent) / getPaychecksPerMonth(journeyData))

export const getPercentForPerPaycheckDollars = (journeyData, dollarsPerPaycheck) =>
  getPercentForMonthlyDollars(journeyData, dollarsPerPaycheck * getPaychecksPerMonth(journeyData))

// Whether taking more out of each paycheck costs more per month than the
// person actually has spare — the one place a recommendation needs
// checking against affordability, not just correctness.
//
// Takes the real cost to take-home in dollars, not a percent of gross: for
// a traditional contribution those differ by the tax that is no longer
// withheld, and judging a $304 contribution as a $304 hit would call
// affordable increases unaffordable. Has401kMatch.jsx already computes the
// true figure for the panel it shows, and passes it in.
//
// Judged against money that isn't already committed, not raw leftover:
// what is going into a Roth IRA each month cannot also fund a bigger
// 401(k) contribution.
//
// `known` is false until there's a budget to judge against. Without it an
// unanswered expenses step reads as "spends nothing", which would call
// every contribution affordable — the one answer worse than staying
// quiet.
export const getAffordabilityNote = (journeyData, extraMonthlyCost) => {
  const free = getFreeToInvest(journeyData)
  const known = (Number(journeyData.monthlyExpenses) || 0) > 0
  return { free, known, exceedsFree: known && extraMonthlyCost > free }
}

export { ROTH_IRA_ANNUAL_LIMIT } from '@/utils/rothIra'

export function getEmployerMatchPercent(tiers, contribution = Infinity) {
  let remaining = contribution
  let match = 0
  for (const { rate, width } of tiers) {
    const matched = Math.min(remaining, Number(width))
    match += matched * Number(rate) / 100
    remaining -= matched
  }
  return match
}

// Stop inside the tier where the employer reaches its annual dollar limit.
// A 50% match takes twice the employee contribution to reach the same cap.
function contributionForMatch(tiers, target) {
  let remaining = target
  let contribution = 0
  for (const { rate, width } of tiers) {
    if (remaining <= 0) break
    const portion = Math.min(Number(width), remaining * 100 / Number(rate))
    contribution += portion
    remaining -= portion * Number(rate) / 100
  }
  return contribution
}

export const getContributionSummary = (journeyData) => {
  // Authoritative guard, not just a courtesy at write time — these fields
  // only mean anything when there's a 401(k), and treating a stale
  // leftover value (e.g. from a previous "employed at a company" answer
  // before switching to self-employed) as real would silently corrupt
  // every downstream total. clearedEmployer401kFields resets them going
  // forward; this makes existing saved data self-correct too.
  const hasEmployer401k = journeyData.hasEmployer401k === true
  const user = hasEmployer401k ? (Number(journeyData.userContribution) || 0) : 0
  const hasFormula = hasEmployer401k && journeyData.companyMatch != null && String(journeyData.companyMatch).trim() !== ''
  const contributionKnown = hasEmployer401k && journeyData.userContribution != null && String(journeyData.userContribution).trim() !== ''
  const tiers = hasFormula && journeyData.employerMatchTiers?.length
    ? journeyData.employerMatchTiers
    : [{ rate: 100, width: hasFormula ? Number(journeyData.companyMatch) || 0 : 0 }]
  const maximum = getEmployerMatchPercent(tiers)
  const limit = journeyData.annualMatchLimitCents
  const annualLimitCents = maximum > 0 && Number.isSafeInteger(limit) && limit > 0 ? limit : null
  const pay = maximum > 0 ? annualBasePay(journeyData) : 0
  const needsMatchPay = annualLimitCents != null && !(pay > 0)
  const matchKnown = hasFormula && !needsMatchPay
  // Cents divided by annual dollars gives percentage points of regular pay.
  const company = needsMatchPay ? 0 : annualLimitCents == null ? maximum : Math.min(maximum, annualLimitCents / pay)
  const fullMatchContribution = company < maximum ? contributionForMatch(tiers, company)
    : tiers.reduce((total, { width }) => total + Number(width), 0)
  const capturedMatch = Math.min(company, getEmployerMatchPercent(tiers, user))
  const total = user + capturedMatch

  return {
    user,
    company,
    matchKnown,
    needsMatchPay,
    annualLimitCents,
    annualMatchCents: pay > 0 && contributionKnown ? Math.round(pay * capturedMatch) : null,
    annualMaxMatchCents: pay > 0 ? Math.round(pay * company) : null,
    fullMatchContribution,
    capturedMatch,
    total,
    missingMatch: contributionKnown && user + 1e-9 < fullMatchContribution,
  }
}

export function getMatchBeforeRothSuggestion(journeyData) {
  const { missingMatch, fullMatchContribution } = getContributionSummary(journeyData)
  if (!missingMatch || getOtherAccountPercent(journeyData) <= 0) return null
  return {
    title: 'Get more of your employer match',
    detail: `You’re contributing to your Roth IRA while leaving some employer match on the table. If it fits your budget, consider contributing ${formatMatchTarget(fullMatchContribution)} of your pay to your 401(k) for the full match, then putting any additional retirement savings toward your Roth IRA if eligible.`,
  }
}

export const getOtherAccountPercent = (journeyData) => (
  journeyData.contributesToOtherRetirementAccount === true
    ? getRothRate(journeyData)
    : 0
)

// The 15% goal is across every retirement account, not the 401(k) alone —
// someone maxing a Roth IRA outside of work shouldn't be told they're
// behind just because their 401(k) contribution alone is low.
export const getCombinedSavingsRate = (journeyData) => {
  const { total: total401k } = getContributionSummary(journeyData)
  const otherPercent = getOtherAccountPercent(journeyData)
  const combinedTotal = total401k + otherPercent

  return {
    total401k,
    otherPercent,
    combinedTotal,
    belowGoal: combinedTotal < RETIREMENT_GOAL_PERCENT,
  }
}

export const formatRetirementRate = (rate) => `${Math.round(rate * 10) / 10}%`
// The election input accepts tenths. Never round a full-match target down.
export const formatMatchTarget = rate => `${Math.ceil(rate * 10 - 1e-9) / 10}%`

export function getPlannedRetirementContributions(journeyData, cashflow, allocations) {
  const gross = cashflow.gross
  if (!allocations || !Number.isFinite(gross) || gross <= 0) return null

  const { user, capturedMatch, annualLimitCents, annualMatchCents, total } = getContributionSummary(journeyData)
  const payrollCents = Math.round(gross * user)
  const matchCents = annualLimitCents && annualMatchCents != null
    ? Math.round(annualMatchCents / 12)
    : Math.round(gross * capturedMatch)
  const { current } = getPlanStatus(journeyData, cashflow)
  const snapshotRoth = Math.round((cashflow.iraMonthly || 0) * 100)
  const rothCents = allocations.roth ?? snapshotRoth
  const extraCents = allocations.retirement ?? 0
  // Budget dollars are rounded. Preserve the recorded rate until the Roth amount changes.
  const rate = (roth, extra) => {
    if (roth === snapshotRoth && journeyData.contributesToOtherRetirementAccount === true) {
      return total + getRothRate(journeyData) + extra / gross
    }
    return total + (roth + extra) / gross
  }

  return {
    payrollCents,
    matchCents,
    rothCents,
    extraCents,
    ownMonthlyCents: payrollCents + rothCents + extraCents,
    currentRate: rate(current.roth, current.retirement),
    plannedRate: rate(rothCents, extraCents),
  }
}
// An annualized rate cannot reveal prior deposits or when contributions began.
// Only count the user's answer toward the milestone.
export const isRothIRAMaxed = (journeyData) => (
  journeyData.contributesToOtherRetirementAccount === true && journeyData.willMaxRothIRA === true
)

// The single "where should additional retirement savings go" recommendation
// — covers both what used to be a separate Roth-account item and a
// separate 15%-goal item, since they're really the same decision once the
// goal is computed across accounts. Used by RetirementPlan.jsx as the
// final item.
export const getAdditionalSavingsItem = (journeyData) => {
  const matchSuggestion = getMatchBeforeRothSuggestion(journeyData)
  if (matchSuggestion) return { severity: 'action', ...matchSuggestion }
  const { user } = getContributionSummary(journeyData)
  const { combinedTotal, belowGoal } = getCombinedSavingsRate(journeyData)
  const hasOther = journeyData.contributesToOtherRetirementAccount === true
  // Same guard as getContributionSummary — canContributeRothIn401k is only
  // meaningful with an actual 401(k) behind it.
  const canRoth = journeyData.hasEmployer401k === true ? journeyData.canContributeRothIn401k : null
  const alreadyContributing401k = user > 0
  // Only call it "extra" or "beyond the match" when there's actually a
  // match (current or eventual) to be beyond — otherwise this is just
  // where their retirement savings should go, full stop, and saying
  // "beyond the match" would reference something that doesn't exist.
  const hasMatchContext = journeyData.hasEmployer401k === true
    && (Number(journeyData.companyMatch) > 0 || journeyData.matchAfterTenure === true)
  const savingsPhrase = hasMatchContext ? 'savings beyond the match' : 'your retirement savings'

  if (!belowGoal) {
    return {
      severity: 'done',
      title: `You're hitting the ${RETIREMENT_GOAL_PERCENT}% savings benchmark`,
      detail: canRoth === true
        ? `Between your accounts, you're at ${formatRetirementRate(combinedTotal)} — right on track. Your 401(k) also supports Roth contributions, so you're welcome to consolidate future savings there, but no change needed.`
        : `Between your accounts, you're at ${formatRetirementRate(combinedTotal)} — right on track.`,
    }
  }

  // Every branch below is still short of the goal, so every one of them
  // ends with the same real dollar figure for what closing that gap
  // actually costs per month — turns "aim for 15% combined" into a number
  // someone can check against their own budget.
  const gapDollars = getMonthlyDollarsForPercent(journeyData, RETIREMENT_GOAL_PERCENT - combinedTotal)
  const gapNote = ` That's about $${gapDollars.toLocaleString()}/month to fully close the gap to ${RETIREMENT_GOAL_PERCENT}%.`

  let item

  if (canRoth === true) {
    // Already contributing to a Roth IRA — affirm that instead of
    // redirecting away from it just because the 401(k) also offers Roth.
    // The 401(k) becomes an addition to reach 15%, not a replacement.
    if (hasOther && alreadyContributing401k) {
      // Already doing both — whether there's anything left to *tell* them
      // about the 401(k) portion depends on whether we actually know it's
      // Roth (contributingRothIn401k) or are just assuming, since canRoth
      // only confirms the plan supports it, not that their contribution
      // is designated that way.
      const alreadyRothIn401k = journeyData.contributingRothIn401k === true
      item = {
        severity: 'action',
        title: "You're Contributing to Both Accounts",
        detail: alreadyRothIn401k
          ? (hasMatchContext
              ? `You're already contributing to your Roth IRA and Roth money in your 401(k) — keep working toward ${RETIREMENT_GOAL_PERCENT}% combined, beyond the match.`
              : `You're already contributing to your Roth IRA and Roth money in your 401(k) — keep working toward ${RETIREMENT_GOAL_PERCENT}% combined.`)
          : (hasMatchContext
              ? `You're already contributing to your Roth IRA and your 401(k) — just make sure that 401(k) money is going in as Roth, since your plan supports it. Keep working toward ${RETIREMENT_GOAL_PERCENT}% combined, beyond the match.`
              : `You're already contributing to your Roth IRA and your 401(k) — just make sure that 401(k) money is going in as Roth, since your plan supports it. Keep working toward ${RETIREMENT_GOAL_PERCENT}% combined.`),
      }
    } else if (hasOther) {
      // Roth is available in both places, so this isn't "stick with the
      // IRA" — it's genuinely either/or (or a mix). Leading with "keep
      // contributing to your Roth IRA" would wrongly read as the primary
      // recommendation with the 401(k) as an afterthought.
      item = {
        severity: 'action',
        title: 'Either Account Works From Here',
        detail: hasMatchContext
          ? `Once your match is covered, your 401(k) also lets you contribute Roth money — keep building your Roth IRA, start adding Roth savings to your 401(k), or split it between both. Whichever's easiest, aim for ${RETIREMENT_GOAL_PERCENT}% combined.`
          : `Your 401(k) also lets you contribute Roth money — keep building your Roth IRA, start adding Roth savings to your 401(k), or split it between both. Whichever's easiest, aim for ${RETIREMENT_GOAL_PERCENT}% combined.`,
      }
    } else {
      item = {
        severity: 'action',
        title: 'Put Extra Savings Into Your 401(k)',
        detail: `Your plan lets you contribute Roth money, so that's the simplest place for ${savingsPhrase} — same tax-free growth as a Roth IRA, one account, higher contribution limits. A separate Roth IRA is still worth considering if you'd like the flexibility. Aim for ${RETIREMENT_GOAL_PERCENT}% combined.`,
      }
    }
  } else if (isRothIRAMaxed(journeyData) && journeyData.hasEmployer401k === true) {
    item = {
      severity: 'action',
      title: 'Add the Rest to Your 401(k)',
      detail: hasMatchContext
        ? `You're maxing out your Roth IRA this year, so any additional retirement savings beyond the match needs to go into your 401(k) to keep working toward ${RETIREMENT_GOAL_PERCENT}%.`
        : `You're maxing out your Roth IRA this year, so any additional retirement savings needs to go into your 401(k) to keep working toward ${RETIREMENT_GOAL_PERCENT}%.`,
    }
  } else if (journeyData.hasEmployer401k !== true) {
    if (isRothIRAMaxed(journeyData)) {
      return {
        severity: 'done',
        title: 'You expect to reach your IRA limit',
        detail: journeyData.employment === 'self-employed'
          ? 'If you’d like to save more, explore retirement accounts for self-employed people in the retirement investing guide.'
          : 'Check your contributions across all your IRAs before putting more money in this year.',
      }
    }
    item = {
      severity: 'action',
      title: hasOther ? 'Review your Roth IRA contributions' : 'Explore a Roth IRA',
      detail: hasOther
        ? 'Check how much you can still put into your IRA this year. The savings benchmark covers all retirement accounts.'
        : 'A Roth IRA is one way to invest for retirement without a workplace plan. Check eligibility and choose an amount that fits your budget.',
    }
  } else if (hasOther && alreadyContributing401k) {
    // Reaching here means the Roth IRA isn't maxed yet (that's handled
    // above) — since the 401(k) doesn't offer Roth, the IRA is still the
    // better tax deal, so it's worth prioritizing over the 401(k) rather
    // than just affirming both are already happening.
    item = {
      severity: 'action',
      title: 'Max Out Your Roth IRA First',
      detail: hasMatchContext
        ? `You're already contributing to both, but since your 401(k) doesn't offer Roth, prioritize maxing out your Roth IRA first for the better tax treatment. Once that's maxed, any extra beyond the match can go into your 401(k) to keep working toward ${RETIREMENT_GOAL_PERCENT}%.`
        : `You're already contributing to both, but since your 401(k) doesn't offer Roth, prioritize maxing out your Roth IRA first for the better tax treatment. Once that's maxed, any extra can go into your 401(k) to keep working toward ${RETIREMENT_GOAL_PERCENT}%.`,
    }
  } else {
    item = {
      severity: 'action',
      title: hasOther ? 'Keep Growing Your Roth IRA' : 'Open a Roth IRA',
      detail: `Your 401(k) doesn't offer Roth contributions, so a Roth IRA is the better tax deal for ${savingsPhrase} — work toward ${RETIREMENT_GOAL_PERCENT}% combined. Adding more straight to your 401(k) instead is a simpler fallback if you'd rather not manage a second account.`,
    }
  }

  return { ...item, detail: item.detail + gapNote }
}

// Which "Set Up Your Accounts" option cards are actually still useful — not
// just which accounts exist in the abstract, but whether there's still
// something to do. Showing a setup guide for an account someone's already
// contributing to isn't personalization, it's noise.
export const getSetupOptions = (journeyData) => ({
  // No dedicated non-Roth setup guide exists yet — only show this once
  // there's actually a 401(k) and the plan is confirmed to support Roth
  // contributions, and skip it once contributingRothIn401k confirms
  // they're already contributing Roth money — canContributeRothIn401k
  // alone only says the plan *can* accept Roth money, not that their
  // contribution actually is Roth.
  showRoth401kSetup: journeyData.hasEmployer401k === true
    && journeyData.canContributeRothIn401k === true
    && journeyData.contributingRothIn401k !== true,
})
