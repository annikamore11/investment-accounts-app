import { hasFidelityEmergencyFund, isFidelity } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { calendarMonth, getGoalAccountType, getGoalTimeline, goalMonths, isGoalMonth, monthAfter } from '@/utils/accountSetup'
import { formatCents } from '@/utils/paycheckPlan'

export function goalMonthLabel(value) {
  if (!isGoalMonth(value)) return null
  const [year, month] = value.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export function goalTimeLabel(goal) {
  if (isGoalMonth(goal?.timeframe)) return goalMonthLabel(goal.timeframe)
  const raw = String(goal?.timeframe ?? '').trim().toLowerCase()
  if (raw === '<1') return 'Under 1 year'
  if (raw === 'none') return 'Flexible'
  const years = Number(raw)
  return years > 0 && Number.isFinite(years) ? `${years} ${years === 1 ? 'year' : 'years'}` : null
}

// A home purchase can have a hard deadline even for someone who is
// comfortable with investment risk elsewhere. Keep this answer goal-specific.
export function downPaymentReview(data) {
  const goal = data.investingGoals?.[0]
  const name = goal?.name?.trim()
  if (!/^(?:(?:first )?(?:home|house) down[ -]?payment|down[ -]?payment(?: (?:for|on) (?:a |my )?(?:home|house))?)$/i.test(name)) return null
  const timeframe = String(goal.timeframe ?? '').trim().toLowerCase()
  const amount = Number(goal.amount)
  const basis = JSON.stringify([name, timeframe, amount])
  const saved = data.actionProgress?.downPaymentRisk
  const answer = saved?.basis === basis && ['fixed', 'months', 'years', 'unsure'].includes(saved.answer) ? saved.answer : null
  const months = goalMonths(goal)
  const underYear = timeframe === '<1' || (months != null && months < 12)
  const nearTerm = underYear || (months != null && months <= 60)
  return {
    basis, answer, timeline: goalTimeLabel(goal), nearTerm,
    savings: answer ? downPaymentSavings(data.goalAccountSetup, answer, { nearTerm, underYear }) : null,
    targetCents: Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : null,
  }
}

function downPaymentSavings(setup, answer, { nearTerm, underYear }) {
  if (['high-yield', 'low-interest', 'savings'].includes(setup?.location)) {
    return {
      title: setup.location === 'high-yield' ? 'You’re already using high-yield savings' : 'You’re already saving in cash',
      detail: 'Keep your down payment separate from your emergency fund. Before you make an offer, check how long it takes to transfer the money for closing.',
    }
  }
  if (['money-market', 'fidelity-cash'].includes(setup?.location)) {
    return {
      title: 'Plan for access at closing',
      detail: 'Check how long a transfer from your account takes. If you want deposit insurance, a federally insured savings account is an option for the money you’ll need at closing.',
    }
  }
  if (underYear) return {
    title: 'Make sure your down payment is available',
    detail: 'With less than a year to go, a market drop could leave you short. Consider keeping the money you’ll need in federally insured savings and allowing time for transfers.',
  }
  const timing = {
    fixed: 'A market drop could put your purchase date at risk.',
    months: 'A few months may be too little time for your investments to recover.',
    years: nearTerm ? 'Even with room to wait, a drop could delay your purchase.' : 'Revisit your plan when you’re about five years from buying or your date firms up.',
    unsure: 'Think about the earliest you might buy and how much cash you’d need then.',
  }
  const later = !nearTerm && answer === 'years'
  const shift = setup?.investments?.status === 'invested'
    ? 'As you get closer to buying, you could put new deposits into federally insured savings and move the invested portion of your down payment there in stages.'
    : 'As you get closer to buying, you could put more of each new deposit into federally insured savings.'
  return {
    title: later ? 'When to revisit savings' : 'Consider a gradual shift to savings',
    detail: `${timing[answer]} ${shift}`,
  }
}

// The target is the pace required by the goal, independent of what the
// person later commits to depositing in their paycheck plan.
export function goalTargetSummary(goal) {
  const { monthlyTarget, remainingCents } = getGoalTimeline(goal)
  const timeline = goalTimeLabel(goal)
  const target = remainingCents == null ? null : formatCents(Math.round(Number(goal.amount) * 100))
  if (!target) return { label: 'Savings target', value: '—', explanation: 'Enter a target amount and a timeline to see how much to save each month.' }
  if (remainingCents === 0) return { label: 'Goal reached', value: target, explanation: 'You’ve already saved enough to meet this target.' }
  if (monthlyTarget == null) return {
    label: 'Total savings goal', value: target,
    explanation: goalMonths(goal) === 0
      ? 'Your target month has arrived. Update your balance or choose a new date.'
      : 'Choose a target month to see how much to save each month.',
  }
  return {
    label: 'Monthly savings target', value: formatCents(monthlyTarget * 100),
    explanation: `Save about this much each month to reach ${target} ${isGoalMonth(goal.timeframe) ? 'by' : 'in'} ${timeline}, before interest or investment returns.`,
  }
}

export const FIDELITY_TRANSFER_URL = 'https://www.fidelity.com/customer-service/deposit-money'
const cashUrl = 'https://www.fidelity.com/spend-save/faqs-cash-management-account'
const goUrl = 'https://www.fidelity.com/wealth/fidelity-go'
const tradeUrl = 'https://www.fidelity.com/trading/faqs-placing-orders'
const openUrl = 'https://www.fidelity.com/open-account/overview'

export const GOAL_LOCATIONS = [
  {
    value: 'low-interest', label: 'Low or no interest at a bank',
    tip: 'High-yield savings is another option for this goal. Money market funds such as Fidelity’s SPAXX have no FDIC insurance.',
  },
  {
    value: 'high-yield', label: 'High-yield savings',
    tip: 'This account can earn interest while you save for your goal.',
  },
  {
    value: 'money-market', label: 'Money market fund',
    tip: 'Allow time for transfers to your bank. Money market funds have no FDIC insurance.',
  },
  { value: 'fidelity-cash', label: 'Cash at Fidelity (including Cash Management)' },
  { value: 'savings', label: 'Other cash or savings account' },
  { value: 'fidelity', label: 'Fidelity investment account' },
  { value: 'brokerage', label: 'Another investment account' },
]

// The fund log belongs to the chosen investment account. A cash goal,
// pending setup or a decision to stay at the bank has no trades to record.
export function asksAboutGoalInvestments(data) {
  const setup = data.goalAccountSetup
  return setup?.status === 'ready' && setup.type === 'brokerage'
    && getGoalAccountType(data.investingGoals?.[0], setup) === 'brokerage'
}

// Project from an entered balance only. A plan doesn't record actual deposits.
export function goalPace(goal, monthlyCents, setup, today = calendarMonth()) {
  const months = goalMonths(goal, today)
  const { remainingCents, monthlyTarget } = getGoalTimeline(goal, today)
  if (months == null || !remainingCents || !Number.isSafeInteger(goal?.savedCents)) return null
  if (months === 0) return { label: 'Target month reached', detail: 'Update your balance or choose a new target month.' }
  if (goal.balanceMonth && goal.balanceMonth < today) {
    return { refresh: true, label: 'Update your balance', detail: 'Your last balance is from ' + goalMonthLabel(goal.balanceMonth) + '. Enter today’s value to check your progress.' }
  }
  if (!Number.isSafeInteger(monthlyCents) || monthlyCents < 0) return null
  // Count the last partial deposit as a full month. Don't project growth.
  const deposits = monthlyCents > 0 ? Math.ceil(remainingCents / monthlyCents) : null
  const behind = deposits == null || deposits > months
  const monthsEarly = deposits == null ? 0 : Math.max(0, months - deposits)
  const estimatedMonth = deposits == null ? null : monthAfter(today, deposits)
  const extraCents = Math.max(0, monthlyCents - monthlyTarget * 100)
  const drop = Number.isSafeInteger(goal.previousSavedCents) && goal.previousSavedCents > goal.savedCents
    ? goal.previousSavedCents - goal.savedCents : 0
  const inSavings = goal.approach === 'cash' || setup?.type === 'cash'
    || ['high-yield', 'low-interest', 'savings', 'fidelity-cash', 'money-market'].includes(setup?.location)
  const invested = !inSavings && (setup?.investments?.status === 'invested'
    || (!setup?.investments?.status && goal.approach === 'brokerage'))
  const balanceNote = drop ? `Your balance is down ${formatCents(drop)} since your last update.` : null
  const marketNote = !invested ? null
    : behind ? 'A market drop can put you behind even if you made every planned paycheck deposit. Values can swing either way, and recovery by your date isn’t guaranteed.'
      : drop ? 'Market swings can lower your balance even if you made every deposit.' : null
  const amount = formatCents(monthlyTarget * 100)
  const planned = formatCents(monthlyCents)
  const target = goalMonthLabel(goal.timeframe) || goalTimeLabel(goal)
  const estimate = goalMonthLabel(estimatedMonth)
  const early = monthsEarly === 1 ? '1 month early' : monthsEarly + ' months early'
  return {
    label: behind ? 'Behind schedule' : monthsEarly ? 'On track to finish ' + early : 'On track',
    behind, target, estimatedMonth, monthsEarly, extraCents,
    detail: behind ? `Your plan sets aside ${planned} a month. You’d need about ${amount} a month to meet your date.`
      : extraCents ? `Your ${planned} monthly plan is ${formatCents(extraCents)} above the ${amount} you need.`
        : `Your planned ${planned} a month covers your goal by your target date.`,
    estimate,
    balanceNote, marketNote,
  }
}

export function nextInvestmentPreference(data) {
  const risk = Number(data.riskTolerance)
  if (!Number.isInteger(risk) || risk < 1 || risk > 10) return 'risk'
  if (!['self-directed', 'managed'].includes(data.investmentMethod)) return 'strategy'
  return null
}

export function goalInvestmentFields(data, status, holdings) {
  const setup = data.goalAccountSetup
  const previous = setup.investments
  const investments = status === 'invested'
    ? { status, holdings }
    : { ...previous, status }
  return {
    goalAccountSetup: { ...setup, investments },
    investingApproachReviewed: false,
  }
}

export function shouldOfferGoalTransfer(goal, location) {
  return goal?.approach === 'brokerage' && ['low-interest', 'high-yield', 'savings'].includes(location)
}

// The current account and the intended destination can differ. Keep the bank
// location until the user confirms the investment account is ready.
export function getGoalAccountChoice(data, { hasAccount, location, moveToFidelity, addWalkthrough }) {
  const saved = data.goalAccountSetup
  const goal = data.investingGoals?.[0]
  if (hasAccount == null) return null
  if (!hasAccount) {
    const provider = 'fidelity'
    const type = getGoalAccountType(goal, saved)
    if (addWalkthrough == null) return null
    const sameGuide = saved?.status !== 'ready' && saved?.moveToFidelity == null && saved?.provider === provider && saved.type === type
    const status = addWalkthrough ? 'pending' : 'later'
    if (sameGuide) return saved.status === status ? saved : { ...saved, status }
    return { startingCents: saved?.status === 'pending' ? saved.startingCents ?? null : null, location: 'undecided', provider, type, status }
  }
  if (!GOAL_LOCATIONS.some((option) => option.value === location)) return null
  if (shouldOfferGoalTransfer(goal, location)) {
    if (moveToFidelity == null) return null
    const sameChoice = saved?.location === location && saved.moveToFidelity === moveToFidelity
    if (sameChoice) return saved
    return {
      startingCents: null,
      location, moveToFidelity, type: 'brokerage',
      provider: moveToFidelity ? 'fidelity' : 'other',
      status: moveToFidelity ? 'pending' : 'later',
    }
  }
  const unchanged = saved?.status === 'ready' && saved.location === location
  return {
    ...(unchanged ? saved : { startingCents: null }),
    location, status: 'ready',
    provider: ['fidelity', 'fidelity-cash'].includes(location) ? 'fidelity' : 'other',
    type: ['fidelity', 'brokerage'].includes(location) ? 'brokerage' : 'cash',
  }
}

export function getGoalSetupOptions(data, type = getGoalAccountType(data.investingGoals?.[0], data.goalAccountSetup)) {
  const atFidelity = hasFidelityEmergencyFund(data)
  const cash = type === 'cash'
  const managed = !cash && data.investmentMethod === 'managed'
  const setup = data.goalAccountSetup
  const sameProvider = atFidelity && setup?.provider === 'fidelity'
  const askBrokerage = sameProvider && !cash && !managed
  const offerCashAccount = sameProvider && cash
  // SPAXX can be held in both brokerage and Cash Management accounts.
  // A previous preference to reuse an account doesn't confirm its type.
  const useExisting = askBrokerage ? setup.emergencyBrokerage === true : offerCashAccount && setup.useExisting !== false
  const showGuide = !askBrokerage || setup.emergencyBrokerage === false
  const hint = managed
    ? 'You can open a separate Fidelity Go account for managed investing with the same login.'
    : cash
      ? 'You can use the same login and track your goal savings in that account.'
      : 'You can use the same login and may already have the account you need.'
  return {
    atFidelity, cash, managed, askBrokerage, offerCashAccount, useExisting, showGuide,
    fidelityHint: `Your emergency fund is already at Fidelity. ${hint}`,
  }
}

// Only add a follow-up for people choosing Fidelity who already keep their
// emergency savings there. Keep it available for review after confirmation.
export function getFidelityQuestion(data) {
  const setup = data.goalAccountSetup
  const { askBrokerage, offerCashAccount } = getGoalSetupOptions(data)
  if (!askBrokerage && !offerCashAccount) return null
  const answer = askBrokerage ? setup.emergencyBrokerage : setup.type === 'cash' ? setup.useExisting : undefined
  if (setup.status === 'ready' && typeof answer !== 'boolean') return null
  return {
    name: askBrokerage ? 'Fidelity brokerage account' : 'Fidelity savings account',
    brokerage: askBrokerage,
    answer,
  }
}

export function hasFidelityChoice(data) {
  const question = getFidelityQuestion(data)
  if (!question) return false
  // In older plans selecting Yes and confirming the account were separate actions.
  return question.answer === false || (question.answer === true && data.goalAccountSetup.status === 'ready')
}

export function saveFidelityChoice(data, answer) {
  const setup = data.goalAccountSetup
  const question = getFidelityQuestion(data)
  if (!question || typeof answer !== 'boolean') return setup
  if (answer === question.answer && (setup.status === 'ready' || !answer)) return setup
  return {
    ...setup,
    ...(setup.useExisting !== answer && setup.investments ? { investments: null } : {}),
    ...(question.brokerage ? { emergencyBrokerage: answer } : {}),
    useExisting: answer,
    type: question.brokerage ? 'brokerage' : 'cash',
    status: answer ? 'ready' : 'pending',
    ...(setup.moveToFidelity && !setup.sourceLocation ? { sourceLocation: setup.location } : {}),
    location: answer ? (question.brokerage ? 'fidelity' : 'fidelity-cash') : setup.sourceLocation || setup.location,
  }
}

function fidelityLogin(data) {
  if (hasFidelityEmergencyFund(data)) return 'Use the same Fidelity login as your emergency fund.'
  if (data.contributesToOtherRetirementAccount === true && isFidelity(data.rothIraInstitution)) {
    return 'Use your existing Fidelity login.'
  }
  return 'Sign in to Fidelity or create a login.'
}

export const GOAL_APPROACHES = [
  { value: 'cash', label: 'Savings or money market', description: 'Earn interest or dividends with less risk.' },
  { value: 'brokerage', label: 'Invest in the market', description: 'More potential growth, with a risk of loss.' },
]

export function getGoalAccountGuide(data, provider, type = getGoalAccountType(data.investingGoals?.[0], data.goalAccountSetup)) {
  const { cash, managed, atFidelity } = getGoalSetupOptions(data, type)
  const fidelity = provider === 'fidelity'
  // A confirmed brokerage account skips this walkthrough entirely.
  const useExisting = fidelity && cash && atFidelity && data.goalAccountSetup?.useExisting !== false
  const account = cash ? (fidelity ? 'Fidelity Cash Management Account' : 'savings account')
    : managed ? (fidelity ? 'Fidelity Go account' : 'managed investment account') : 'individual brokerage account'
  const intro = cash
    ? 'Keep your emergency savings available. Money market funds have no FDIC insurance.'
    : 'Keep your emergency fund available for unexpected expenses. The money you invest for this goal can lose value.'

  let instructions
  if (useExisting) {
    instructions = [
      fidelityLogin(data),
      'Select the account with your emergency savings.',
      'Track the amount for this goal separately so you don’t count the same money twice.',
    ]
  } else if (fidelity) {
    instructions = [
      fidelityLogin(data),
      `Select “Open an account” and choose ${cash || managed ? 'a' : 'an'} ${account}.`,
      managed ? 'Choose a taxable account for this goal. Keep your emergency fund outside the managed portfolio.'
        : 'Check the account details and fees before submitting your application.',
    ]
  } else {
    instructions = cash ? [
      'Look for an insured bank or credit union that gives you access to your cash when you need it.',
      'Choose a savings account and complete the application with your provider.',
    ] : [
      'Compare account fees, investment choices and minimum balances.',
      `Choose ${managed ? 'a' : 'an'} ${account} for a non-retirement goal and apply on your provider’s website.`,
    ]
  }

  const fund = [
    fidelity ? 'Go to Transfers and link your bank if needed.' : 'Link your bank through your provider’s website.',
    `Choose your bank as the source and ${useExisting ? 'your existing Fidelity account' : 'your new account'} as the destination.`,
    'Choose a one-time transfer. Check the amount and accounts before confirming.',
  ]
  let invest = null
  if (managed) {
    invest = [
      'Answer the questions about your goal, timeline and comfort with risk.',
      'Review the proposed investments and fees.',
      fidelity ? 'Fidelity Go invests for you once the balance reaches $10.' : 'Check the minimum balance and when automatic investing starts.',
    ]
  } else if (!cash) {
    invest = [
      'A deposit starts as cash. Compare diversified funds and their fees.',
      'In Trade, select the account, enter the fund and choose how much to buy.',
      'Check the fund, amount and account in the order preview before buying.',
    ]
  }

  return {
    intro, instructions, fund, invest, useExisting,
    title: useExisting ? 'Check your existing Fidelity account' : `Open ${cash || managed ? 'a' : 'an'} ${account}`,
    application: fidelity && !useExisting ? 'Have your address, Social Security number and employment details handy for your application on Fidelity’s site.' : null,
    openUrl: fidelity ? (cash ? cashUrl : managed ? goUrl : openUrl) : null,
    openLabel: cash ? 'Compare Fidelity cash options' : managed ? 'Explore Fidelity Go' : 'Open an account at Fidelity',
    transferUrl: fidelity ? FIDELITY_TRANSFER_URL : null,
    investUrl: fidelity && !cash ? (managed ? goUrl : tradeUrl) : null,
    investLabel: managed ? 'How Fidelity Go invests' : 'How to place a trade at Fidelity',
  }
}
