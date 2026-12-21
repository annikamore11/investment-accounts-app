import { hasFidelityEmergencyFund, isFidelity } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { getGoalAccountType } from '@/utils/accountSetup'

export const FIDELITY_TRANSFER_URL = 'https://www.fidelity.com/customer-service/deposit-money'
const cashUrl = 'https://www.fidelity.com/spend-save/faqs-cash-management-account'
const goUrl = 'https://www.fidelity.com/wealth/fidelity-go'
const tradeUrl = 'https://www.fidelity.com/trading/faqs-placing-orders'
const openUrl = 'https://www.fidelity.com/open-account/overview'

export const GOAL_LOCATIONS = [
  {
    value: 'low-interest', label: 'Low or no interest at a bank',
    tip: 'Consider Fidelity’s SPAXX money market fund for cash earning little interest. Its yield varies, it can lose value and it has no FDIC insurance.',
  },
  {
    value: 'high-yield', label: 'High-yield savings',
    tip: 'You may already earn a competitive rate. Check your annual percentage yield and how quickly you can withdraw money.',
  },
  {
    value: 'money-market', label: 'Money market fund',
    tip: 'Check the fund’s current yield and withdrawal timing. Money market funds can lose value and have no FDIC insurance.',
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
export function getGoalAccountChoice(data, { hasAccount, location, provider, moveToFidelity }) {
  const saved = data.goalAccountSetup
  const goal = data.investingGoals?.[0]
  if (hasAccount == null) return null
  if (!hasAccount) {
    if (!provider) return null
    const type = getGoalAccountType(goal, saved)
    const sameGuide = saved?.status !== 'ready' && saved?.moveToFidelity == null && saved?.provider === provider && saved.type === type
    if (sameGuide) return saved
    return { startingCents: null, location: 'undecided', provider, type, status: 'pending' }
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
  { value: 'cash', label: 'Savings or money market' },
  { value: 'brokerage', label: 'Invest in the market' },
]

export function getGoalAccountGuide(data, provider, type = getGoalAccountType(data.investingGoals?.[0], data.goalAccountSetup)) {
  const { cash, managed, atFidelity } = getGoalSetupOptions(data, type)
  const fidelity = provider === 'fidelity'
  // A confirmed brokerage account skips this walkthrough entirely.
  const useExisting = fidelity && cash && atFidelity && data.goalAccountSetup?.useExisting !== false
  const account = cash ? (fidelity ? 'Fidelity Cash Management Account' : 'savings account')
    : managed ? (fidelity ? 'Fidelity Go account' : 'managed investment account') : 'individual brokerage account'
  const intro = cash
    ? 'Keep your emergency savings available. Money market funds can lose value and have no FDIC insurance.'
    : 'Keep your emergency fund available for unexpected expenses. The money you invest for this goal can lose value.'

  let instructions
  if (useExisting) {
    instructions = [
      fidelityLogin(data),
      'Select the account with your emergency savings. Check how your cash earns interest and when you can withdraw it.',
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
      'Compare insured banks or credit unions by interest rate, fees and access to your cash.',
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
