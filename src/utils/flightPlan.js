// Turns journeyData into one ordered list of financial "tiers" — the
// Flight Plan shown on Home. Each tier's actions are generated here, once,
// so a Fidelity move or a contribution bump is only ever surfaced in the
// one tier it actually belongs to, instead of being asked about again in
// every section that happens to touch the same account.

import { isFidelity } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { getLeftover } from '@/utils/budgetMath'
import {
  getContributionSummary,
  getCombinedSavingsRate,
  getAdditionalSavingsItem,
  isRothIRAMaxed,
  ROTH_IRA_ANNUAL_LIMIT,
} from '@/utils/retirementMath'

// A debt above this rate costs more in interest than a typical investment
// returns, so paying it off outranks investing further — the standard
// personal-finance order-of-operations rule of thumb. Exported so the
// dashboard's "mark as paid off" controls can re-derive the same
// high-interest debts instead of hardcoding this threshold a second time.
export const HIGH_INTEREST_APR = 7

// A small starter cushion (common advice: ~$1,000) counts as its own tier,
// separate from the full 3-6 month goal — reaching it is a real milestone
// even when the full goal is still far off.
const STARTER_EMERGENCY_FUND_TARGET = 1000

// Whether a "move this to Fidelity" action still belongs on the plan.
// Mirrors RetirementInstitutionsCheck's isEmergencyFundAtFidelity, but an
// explicit decline (moveToFidelity === false) is its own outcome, not the
// same as never having asked — someone who already said "no, I'll keep it
// where it is" shouldn't see the Flight Plan nag them about it anyway.
export const emergencyFundNeedsFidelityMove = (journeyData) => {
  if (journeyData.hasEmergencyFund === false) return false
  if (journeyData.hasEmergencyFund === true) {
    if (journeyData.moveToFidelity === false) return false
    return !isFidelity(journeyData.existingEmergencyFundInstitution)
  }
  return false
}

export const rothIraNeedsFidelityMove = (journeyData) => {
  if (journeyData.contributesToOtherRetirementAccount !== true) return false
  if (journeyData.moveRothIraToFidelity === false) return false
  return !isFidelity(journeyData.rothIraInstitution)
}

const money = (amount) => `$${Math.round(amount).toLocaleString()}`

const buildStarterCushionTier = (journeyData) => {
  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0
  const target = goal > 0 ? Math.min(STARTER_EMERGENCY_FUND_TARGET, goal) : STARTER_EMERGENCY_FUND_TARGET
  const complete = current >= target

  return {
    id: 'starter-cushion',
    title: 'Starter emergency cushion',
    subtitle: `${money(target)} set aside for surprises`,
    complete,
    actions: complete ? [] : [`Save ${money(target - current)} more toward your starter cushion`],
  }
}

const build401kMatchTier = (journeyData) => {
  if (journeyData.hasEmployer401k !== true) return null

  const { user, company, missingMatch } = getContributionSummary(journeyData)
  return {
    id: 'capture-401k-match',
    title: 'Capture the full 401(k) match',
    subtitle: missingMatch
      ? `You're at ${user}% — your employer matches up to ${company}%`
      : `You're already capturing the full ${company}% match`,
    complete: !missingMatch,
    actions: missingMatch ? [`Raise your 401(k) contribution to ${company}%`] : [],
  }
}

const buildDebtPayoffTier = (journeyData) => {
  const debts = journeyData.debts || []
  if (debts.length === 0) return null

  const highInterestDebts = debts.filter((d) => Number(d.apr) > HIGH_INTEREST_APR)
  const complete = highInterestDebts.length === 0

  return {
    id: 'pay-down-high-interest-debt',
    title: 'Pay down high-interest debt',
    subtitle: complete
      ? 'No debt above the high-interest threshold'
      : `${highInterestDebts.length} debt${highInterestDebts.length > 1 ? 's' : ''} above ${HIGH_INTEREST_APR}% APR`,
    complete,
    actions: highInterestDebts.map((d) => `Pay off ${d.name || 'this debt'} (${d.apr}% APR)`),
  }
}

const buildFullyFundEmergencyTier = (journeyData) => {
  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0
  const complete = goal > 0 && current >= goal
  const needsMove = emergencyFundNeedsFidelityMove(journeyData)

  const actions = []
  if (!complete && goal > 0) actions.push(`Save ${money(goal - current)} more toward your full emergency fund`)
  // The one place an emergency-fund-to-Fidelity move is ever surfaced.
  if (needsMove) actions.push('Move your emergency fund to Fidelity')

  return {
    id: 'fully-fund-emergency-savings',
    title: 'Fully fund your emergency savings',
    subtitle: goal > 0 ? `${money(current)} of ${money(goal)} saved` : 'Set a goal to track progress here',
    complete: complete && !needsMove,
    actions,
  }
}

const buildMaxRothIraTier = (journeyData) => {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const maxed = isRothIRAMaxed(journeyData)
  const needsMove = rothIraNeedsFidelityMove(journeyData)

  const actions = []
  if (!hasRoth) {
    actions.push('Open a Roth IRA at Fidelity')
  } else {
    if (!maxed) actions.push(`Work toward maxing your Roth IRA (${money(ROTH_IRA_ANNUAL_LIMIT)}/year)`)
    // The one place a Roth-IRA-to-Fidelity move is ever surfaced.
    if (needsMove) actions.push('Move your Roth IRA to Fidelity')
  }

  return {
    id: 'max-roth-ira',
    title: 'Max your Roth IRA',
    subtitle: hasRoth ? `Up to ${money(ROTH_IRA_ANNUAL_LIMIT)}/year` : "You haven't opened one yet",
    complete: hasRoth && maxed && !needsMove,
    actions,
  }
}

const buildBoostTo15Tier = (journeyData) => {
  const { belowGoal } = getCombinedSavingsRate(journeyData)
  const item = belowGoal ? getAdditionalSavingsItem(journeyData) : null

  return {
    id: 'boost-retirement-to-15',
    title: 'Boost retirement savings to 15%',
    subtitle: 'Across your 401(k) and Roth IRA combined',
    complete: !belowGoal,
    actions: item ? [item.detail] : [],
  }
}

const buildInvestBeyondRetirementTier = (journeyData) => {
  const hasChosenMethod = !!journeyData.investmentMethod

  // A brokerage account is its own account — even at Fidelity, it isn't
  // the same account as the emergency fund's money market fund, and
  // there's no field yet tracking whether one's actually been opened.
  // Surfaced unconditionally until the journey collects that directly.
  const actions = []
  if (!hasChosenMethod) actions.push('Decide how you want to invest beyond retirement')
  actions.push('Open a Fidelity brokerage account for this money')

  return {
    id: 'invest-beyond-retirement',
    title: 'Invest beyond retirement',
    subtitle: 'Taxable brokerage, aligned to your goals',
    complete: hasChosenMethod,
    actions,
  }
}

// Builders run in the order tiers should appear — the standard personal-
// finance order-of-operations, not the order journeyData happens to store
// fields in. A builder returning null means the tier doesn't apply yet
// (e.g. no 401(k), no debt) and is left out entirely rather than shown as
// a hollow placeholder.
const TIER_BUILDERS = [
  buildStarterCushionTier,
  build401kMatchTier,
  buildDebtPayoffTier,
  buildFullyFundEmergencyTier,
  buildMaxRothIraTier,
  buildBoostTo15Tier,
  buildInvestBeyondRetirementTier,
]

export const getFlightPlan = (journeyData) => {
  const built = TIER_BUILDERS
    .map((build) => build(journeyData))
    .filter(Boolean)

  const firstIncompleteIndex = built.findIndex((tier) => !tier.complete)

  const tiers = built.map((tier, index) => ({
    ...tier,
    state: tier.complete ? 'complete' : index === firstIncompleteIndex ? 'current' : 'later',
  }))

  return {
    tiers,
    currentTier: tiers.find((tier) => tier.state === 'current') || null,
    isFullyComplete: firstIncompleteIndex === -1,
    monthlyLeftover: getLeftover(journeyData),
  }
}
