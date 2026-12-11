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
  getSetupOptions,
  isRothIRAMaxed,
  ROTH_IRA_ANNUAL_LIMIT,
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

// The 4 persistent topic pages' display names — shared by the Dashboard's
// lock messaging and the topic pages themselves.
export const TOPIC_LABELS = {
  budget: 'Budget & Income',
  emergencyFund: 'Emergency Fund',
  retirement: 'Retirement',
  investing: 'Investing',
}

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
  const savedEnough = current >= target
  // A dollar figure alone doesn't finish this — EmergencyFundAmount.jsx's
  // "No" branch plans a Fidelity account but doesn't open one, so money
  // "set aside" can cross the target while still sitting nowhere real.
  // That happens on the dashboard itself (see EmergencyFundActions in
  // FlightPlanTierActions.jsx), not by asking the journey's question again.
  const complete = savedEnough && hasAccount

  const actions = []
  if (!hasAccount) actions.push('Open an emergency fund account at Fidelity')
  if (!savedEnough) actions.push(`Save ${money(target - current)} more toward your starter cushion`)

  let callToAction
  if (!hasAccount) {
    callToAction = current > 0
      ? `You have ${money(current)} set aside to put into an account. First step is to open and fund this account to get the max return.`
      : `Open an emergency fund account at Fidelity, then start setting aside ${money(target)} for surprises.`
  } else if (!savedEnough) {
    callToAction = `You have ${money(current)} saved toward your ${money(target)} starter cushion — add ${money(target - current)} more to hit it.`
  }

  return {
    id: 'starter-cushion',
    // Named for the action it actually asks for, which changes once the
    // account exists — "starter emergency cushion" told someone with no
    // account nothing about what to go do.
    title: hasAccount ? 'Starter emergency cushion' : 'Set up emergency fund account',
    subtitle: hasAccount
      ? `${money(target)} set aside for surprises`
      : `Open the account where your ${money(target)} cushion will live`,
    complete,
    actions,
    callToAction,
  }
}

const build401kMatchTier = (journeyData) => {
  if (journeyData.hasEmployer401k !== true) return null

  const { user, company, missingMatch } = getContributionSummary(journeyData)
  const { showRoth401kSetup } = getSetupOptions(journeyData)

  const actions = []
  if (missingMatch) actions.push(`Raise your 401(k) contribution to ${company}%`)
  // Tax treatment, not a blocker on capturing the match itself — doesn't
  // gate this tier's `complete`, just rides along as a related action.
  if (showRoth401kSetup) actions.push('Turn on Roth contributions in your 401(k)')

  return {
    id: 'capture-401k-match',
    title: 'Capture the full 401(k) match',
    subtitle: missingMatch
      ? `You're at ${user}% — your employer matches up to ${company}%`
      : `You're already capturing the full ${company}% match`,
    complete: !missingMatch,
    actions,
    callToAction: missingMatch
      ? `You're contributing ${user}% to your 401(k), and your employer matches up to ${company}%. Raise your contribution to ${company}% to capture the full match — it's free money.`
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
  const savedEnough = goal > 0 && current >= goal
  const needsMove = emergencyFundNeedsFidelityMove(journeyData)

  const actions = []
  if (!hasAccount) actions.push('Open an emergency fund account at Fidelity')
  if (!savedEnough && goal > 0) actions.push(`Save ${money(goal - current)} more toward your full emergency fund`)
  // The one place an emergency-fund-to-Fidelity move is ever surfaced.
  if (needsMove) actions.push('Move your emergency fund to Fidelity')

  let callToAction
  if (!hasAccount) {
    callToAction = `You have ${money(current)} set aside toward your ${money(goal)} emergency fund. Open and fund an account for it so it starts earning real interest.`
  } else if (!savedEnough && goal > 0) {
    callToAction = `You have ${money(current)} of ${money(goal)} saved — add ${money(goal - current)} more to fully fund it.`
  } else if (needsMove) {
    callToAction = `Your emergency fund is fully funded — move it to Fidelity to keep everything in one place.`
  }

  return {
    id: 'fully-fund-emergency-savings',
    title: 'Fully fund your emergency savings',
    subtitle: goal > 0 ? `${money(current)} of ${money(goal)} saved` : 'Set a goal to track progress here',
    complete: hasAccount && savedEnough && !needsMove,
    actions,
    callToAction,
  }
}

const buildMaxRothIraTier = (journeyData) => {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const maxed = isRothIRAMaxed(journeyData)
  const needsMove = rothIraNeedsFidelityMove(journeyData)

  const actions = []
  let callToAction
  if (!hasRoth) {
    actions.push('Open a Roth IRA at Fidelity')
    callToAction = 'Open a Roth IRA at Fidelity to start growing retirement savings tax-free.'
  } else {
    if (!maxed) {
      actions.push(`Work toward maxing your Roth IRA (${money(ROTH_IRA_ANNUAL_LIMIT)}/year)`)
      callToAction = `You're contributing to your Roth IRA — work toward maxing it out at ${money(ROTH_IRA_ANNUAL_LIMIT)}/year for the biggest tax-free growth.`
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
    subtitle: hasRoth ? `Up to ${money(ROTH_IRA_ANNUAL_LIMIT)}/year` : "You haven't opened one yet",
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
    subtitle: 'Across your 401(k) and Roth IRA combined',
    complete: !belowGoal,
    actions: item ? [item.detail] : [],
    callToAction: item ? `You're saving ${combinedTotal}% for retirement, aiming for 15% combined. ${item.detail}` : undefined,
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
    callToAction: hasChosenMethod
      ? 'Open a Fidelity brokerage account for your non-retirement investing.'
      : 'Decide how you want to invest beyond retirement — managed (Fidelity Go) or self-directed — then open a brokerage account for it.',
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

// A bonus is a one-time windfall, not a recurring tier of its own — it
// doesn't get a tracked complete/incomplete state (there's no reliable way
// to know it's actually been deposited anywhere). Instead it's a pointer at
// whatever the plan's real current priority already is, so the advice
// never drifts out of sync with the tiers above it.
const getBonusRecommendation = (journeyData, tiers) => {
  if (journeyData.hasBonusIncome !== true) return null
  const amount = Number(journeyData.annualBonusAmount) || 0
  if (amount <= 0) return null

  const targetTier = tiers.find((tier) => !tier.complete)
  if (!targetTier) return null

  return {
    amount,
    targetTierId: targetTier.id,
    targetTierTitle: targetTier.title,
  }
}

// Airline elite status, standing in for "how far along the Flight Plan
// you are" as one headline word instead of a raw tier count — it borrows
// the flight motif's own vocabulary (airlines really do sort frequent
// flyers into exactly these four) rather than inventing a new one.
export const FLIGHT_RANKS = ['Bronze', 'Silver', 'Gold', 'Platinum']

export const getFlightRank = (tiers) => {
  if (tiers.length === 0) return FLIGHT_RANKS[0]
  const fraction = tiers.filter((tier) => tier.complete).length / tiers.length
  if (fraction >= 1) return FLIGHT_RANKS[3]
  if (fraction >= 0.5) return FLIGHT_RANKS[2]
  if (fraction > 0) return FLIGHT_RANKS[1]
  return FLIGHT_RANKS[0]
}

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
    rank: getFlightRank(tiers),
    bonusRecommendation: getBonusRecommendation(journeyData, tiers),
    monthlyLeftover: getLeftover(journeyData),
  }
}
