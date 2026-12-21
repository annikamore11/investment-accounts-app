// Builds the financial milestones shown on Home. Each tier's actions are generated here, once,
// so a Fidelity move or a contribution bump is only ever surfaced in the
// one tier it actually belongs to, instead of being asked about again in
// every section that happens to touch the same account.

import { UNKNOWN_PROVIDER } from '@/components/journey/sections/Retirement/providers'
import { hasFidelityEmergencyFund, isFidelity } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { needsEmergencyAccount } from '@/utils/accountSetup'
import { rothLimits } from '@/utils/rothIra'
import { getLeftover } from '@/utils/budgetMath'
import {
  getContributionSummary,
  getCombinedSavingsRate,
  formatRetirementRate,
  getAdditionalSavingsItem,
  getSetupOptions,
  isRothIRAMaxed,
} from '@/utils/retirementMath'

// A debt above this rate costs more in interest than a typical investment
// returns, so paying it off outranks investing further — the standard
// personal-finance order-of-operations rule of thumb. Exported so the
// dashboard's "mark as paid off" controls can re-derive the same
// high-interest debts instead of hardcoding this threshold a second time.
export const HIGH_INTEREST_APR = 7

// Which topic page a tier's tasks belong to — lets the Dashboard route a
// clicked task straight to where it's actually managed, instead of only
// ever reopening Set Up.
export const TIER_TOPIC_IDS = {
  'starter-cushion': 'emergencyFund',
  'capture-401k-match': 'retirement',
  'pay-down-high-interest-debt': 'budget',
  'fully-fund-emergency-savings': 'emergencyFund',
  'max-roth-ira': 'retirement',
  'boost-retirement-to-15': 'retirement',
  'invest-beyond-retirement': 'investing',
}

// Display names for the plan's destinations and guide back links.
export const TOPIC_LABELS = {
  budget: 'Budget & Income',
  emergencyFund: 'Emergency Fund',
  retirement: 'Retirement',
  investing: 'Investing',
  automation: 'Automation',
  glossary: 'Financial glossary',
}

// A small starter cushion (common advice: ~$1,000) counts as its own tier,
// separate from the full 3-6 month goal — reaching it is a real milestone
// even when the full goal is still far off.
const STARTER_EMERGENCY_FUND_TARGET = 1000

// An existing account counts wherever it is held. Keep a previously
// requested transfer on the plan only until it has been completed.
export const emergencyFundNeedsFidelityMove = (journeyData) =>
  journeyData.hasEmergencyFund === true && journeyData.moveToFidelity === true
  && !hasFidelityEmergencyFund(journeyData)

export const rothIraNeedsFidelityMove = (journeyData) => {
  if (journeyData.contributesToOtherRetirementAccount !== true) return false
  if (journeyData.moveRothIraToFidelity !== true) return false
  if (!journeyData.rothIraInstitution || journeyData.rothIraInstitution === UNKNOWN_PROVIDER) return false
  return !isFidelity(journeyData.rothIraInstitution)
}

const money = (amount) => `$${Math.round(amount).toLocaleString()}`

// A plain-language, personalized sentence for whichever single tier is
// currently "next" on the Flight Plan — the one thing shown as a big
// clickable card on the Dashboard (see FlightPlanDashboard.jsx). Falls back
// to the generic subtitle for every other, non-current tier, so only the
// current one needs this spelled out.
const buildStarterCushionTier = (journeyData) => {
  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0
  const target = goal > 0 ? Math.min(STARTER_EMERGENCY_FUND_TARGET, goal) : STARTER_EMERGENCY_FUND_TARGET
  const hasAccount = journeyData.hasEmergencyFund === true
  const needsAccount = needsEmergencyAccount(journeyData)
  const savedEnough = current >= target
  // A dollar figure alone doesn't finish this — EmergencyFundAmount.jsx's
  // "No" branch plans a Fidelity account but doesn't open one, so money
  // "set aside" can cross the target while still sitting nowhere real.
  // That happens on the dashboard itself (see EmergencyFundActions in
  // FlightPlanTierActions.jsx), not by asking the journey's question again.
  const complete = savedEnough && hasAccount

  const actions = []
  if (needsAccount) actions.push('Choose where to keep your emergency savings')
  if (!savedEnough) actions.push(`Save ${money(target - current)} more toward your starter cushion`)

  let callToAction
  if (needsAccount) {
    callToAction = 'Review your account options and decide when to get started.'
  } else if (!savedEnough) {
    callToAction = `You have ${money(current)} saved toward your ${money(target)} starter cushion — add ${money(target - current)} more to hit it.`
  }

  return {
    id: 'starter-cushion',
    title: needsAccount ? 'Set up emergency fund account' : 'Starter emergency cushion',
    subtitle: needsAccount
      ? `Choose where to keep your ${money(target)} cushion`
      : `${money(current)} of ${money(target)} saved`,
    complete,
    actions,
    callToAction,
  }
}

const build401kMatchTier = (journeyData) => {
  if (journeyData.hasEmployer401k !== true) return null

  const { user, company, matchKnown, fullMatchContribution, missingMatch } = getContributionSummary(journeyData)
  const { showRoth401kSetup } = getSetupOptions(journeyData)

  const actions = []
  if (missingMatch) actions.push(`Review contributing ${formatRetirementRate(fullMatchContribution)} to receive the full match`)
  // Tax treatment, not a blocker on capturing the match itself — doesn't
  // gate this tier's `complete`, just rides along as a related action.
  if (showRoth401kSetup) actions.push('Turn on Roth contributions in your 401(k)')

  return {
    id: 'capture-401k-match',
    title: matchKnown ? 'Capture the full 401(k) match' : 'Find your employer match',
    subtitle: !matchKnown ? 'Check your benefits portal or ask HR'
      : company === 0 ? 'No current employer match recorded'
        : missingMatch ? `You contribute ${formatRetirementRate(user)}. The full match requires ${formatRetirementRate(fullMatchContribution)}.`
          : `Full employer match of ${formatRetirementRate(company)}`,
    complete: matchKnown && !missingMatch,
    actions,
    callToAction: missingMatch
      ? `Consider contributing ${formatRetirementRate(fullMatchContribution)} to receive the full ${formatRetirementRate(company)} employer match if it fits your budget.`
      : undefined,
  }
}

const buildDebtPayoffTier = (journeyData) => {
  const debts = journeyData.debts || []
  if (debts.length === 0) return null

  const highInterestDebts = debts.filter((d) => Number(d.apr) > HIGH_INTEREST_APR)
  const complete = highInterestDebts.length === 0
  const worst = highInterestDebts[0]

  return {
    id: 'pay-down-high-interest-debt',
    title: 'Pay down high-interest debt',
    subtitle: complete
      ? 'No debt above the high-interest threshold'
      : `${highInterestDebts.length} debt${highInterestDebts.length > 1 ? 's' : ''} above ${HIGH_INTEREST_APR}% APR`,
    complete,
    actions: highInterestDebts.map((d) => `Pay off ${d.name || 'this debt'} (${d.apr}% APR)`),
    callToAction: complete ? undefined : `You have ${highInterestDebts.length} debt${highInterestDebts.length > 1 ? 's' : ''} above ${HIGH_INTEREST_APR}% APR — paying ${worst?.name || 'this debt'} off first beats what investing would earn you.`,
  }
}

const buildFullyFundEmergencyTier = (journeyData) => {
  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0
  const hasAccount = journeyData.hasEmergencyFund === true
  const needsAccount = needsEmergencyAccount(journeyData)
  const savedEnough = goal > 0 && current >= goal
  const needsMove = emergencyFundNeedsFidelityMove(journeyData)

  const actions = []
  if (needsAccount) actions.push('Choose where to keep your emergency savings')
  if (!savedEnough && goal > 0) actions.push(`Save ${money(goal - current)} more toward your full emergency fund`)
  // The one place an emergency-fund-to-Fidelity move is ever surfaced.
  if (needsMove) actions.push('Move your emergency fund to Fidelity')

  let callToAction
  if (needsAccount) {
    callToAction = 'Choose where to keep your emergency savings.'
  } else if (!savedEnough && goal > 0) {
    callToAction = `You have ${money(current)} of ${money(goal)} saved — add ${money(goal - current)} more to fully fund it.`
  } else if (needsMove) {
    callToAction = `Your emergency fund is fully funded — move it to Fidelity to keep everything in one place.`
  }

  return {
    id: 'fully-fund-emergency-savings',
    title: 'Build your emergency savings',
    subtitle: goal > 0 ? `${money(current)} of ${money(goal)} saved` : 'Set a goal to track progress here',
    ongoing: true,
    complete: hasAccount && savedEnough && !needsMove,
    actions,
    callToAction,
  }
}

const buildMaxRothIraTier = (journeyData) => {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const maxed = isRothIRAMaxed(journeyData)
  const { year, limitCents } = rothLimits(journeyData)
  const needsMove = rothIraNeedsFidelityMove(journeyData)

  const actions = []
  let callToAction
  if (!hasRoth) {
    actions.push('Check Roth IRA eligibility and learn how to open an account')
    callToAction = 'See how a Roth IRA works and check whether you can contribute.'
  } else {
    if (!maxed) {
      actions.push('Check your remaining IRA contribution room for this year')
      callToAction = 'Check your IRA limit and decide what fits your budget after other contributions this year.'
    }
    // The one place a Roth-IRA-to-Fidelity move is ever surfaced.
    if (needsMove) {
      actions.push('Move your Roth IRA to Fidelity')
      callToAction = callToAction || 'Move your Roth IRA to Fidelity to keep everything in one place.'
    }
  }

  return {
    id: 'max-roth-ira',
    title: 'Max your Roth IRA',
    subtitle: hasRoth ? `${year} IRA limit of ${money(limitCents / 100)} before income adjustments`
      : journeyData.contributesToOtherRetirementAccount === false ? 'No Roth IRA yet' : 'Learn about personal retirement accounts',
    complete: hasRoth && maxed && !needsMove,
    actions,
    callToAction,
  }
}

const buildBoostTo15Tier = (journeyData) => {
  const { combinedTotal, belowGoal } = getCombinedSavingsRate(journeyData)
  const item = belowGoal ? getAdditionalSavingsItem(journeyData) : null

  return {
    id: 'boost-retirement-to-15',
    title: 'Boost retirement savings to 15%',
    subtitle: 'Across your retirement accounts',
    complete: !belowGoal,
    actions: item ? [item.detail] : [],
    callToAction: item ? `You're saving ${combinedTotal}% for retirement, aiming for 15% combined. ${item.detail}` : undefined,
  }
}

const buildInvestBeyondRetirementTier = (journeyData) => {
  const hasChosenMethod = !!journeyData.investmentMethod

  const setup = journeyData.goalAccountSetup
  const ready = setup?.status === 'ready'
  const actions = []
  if (!hasChosenMethod) actions.push('Decide how you want to invest beyond retirement')
  if (!ready) actions.push(setup?.provider === 'fidelity'
    ? 'Set up long-term investing at Fidelity'
    : 'Choose an account for long-term investing')

  return {
    id: 'invest-beyond-retirement',
    title: 'Invest beyond retirement',
    subtitle: 'Taxable brokerage, aligned to your goals',
    complete: hasChosenMethod,
    actions,
    callToAction: actions[0] ?? 'Review your investing approach and contributions.',
  }
}

// Builder order breaks ties between open priorities. Ongoing goals are
// recommended when the nearer-term priorities are complete.
const TIER_BUILDERS = [
  buildStarterCushionTier,
  build401kMatchTier,
  buildDebtPayoffTier,
  buildFullyFundEmergencyTier,
  buildMaxRothIraTier,
  buildBoostTo15Tier,
  buildInvestBeyondRetirementTier,
]

// A bonus is a one-time windfall, not a recurring tier of its own — it
// doesn't get a tracked complete/incomplete state (there's no reliable way
// to know it's actually been deposited anywhere). Instead it's a pointer at
// whatever the plan's real current priority already is, so the advice
// never drifts out of sync with the tiers above it.
const getBonusRecommendation = (journeyData, targetTier) => {
  if (journeyData.hasBonusIncome !== true) return null
  const amount = Number(journeyData.annualBonusAmount) || 0
  if (amount <= 0) return null

  if (!targetTier) return null

  return {
    amount,
    targetTierId: targetTier.id,
    targetTierTitle: targetTier.title,
  }
}

export const getFlightPlan = (journeyData) => {
  const built = TIER_BUILDERS
    .map((build) => build(journeyData))
    .filter(Boolean)

  const next = built.find((tier) => !tier.complete && !tier.ongoing)
    ?? built.find((tier) => !tier.complete)

  const tiers = built.map((tier) => ({
    ...tier,
    state: tier.complete ? 'complete' : tier.id === next?.id ? 'current' : 'later',
  }))

  return {
    tiers,
    currentTier: tiers.find((tier) => tier.state === 'current') || null,
    isFullyComplete: !next,
    bonusRecommendation: getBonusRecommendation(journeyData, next),
    monthlyLeftover: getLeftover(journeyData),
  }
}
