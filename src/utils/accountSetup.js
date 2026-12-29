export function needsEmergencyAccount(data) {
  return data.hasEmergencyFund === false && data.emergencyAccountSetupDeferred !== true
}

export function needsRetirementAccount(data) {
  return data.hasEmployer401k !== true && data.contributesToOtherRetirementAccount === false && data.rothIraSetupDeferred !== true
}

export function hasRothIraAnswer(data) {
  return typeof data.contributesToOtherRetirementAccount === 'boolean'
}

// Older plans only recorded a starting amount on completing the walkthrough.
// A deposit estimate entered in the questionnaire no longer implies setup.
export function hasCompletedRothWalkthrough(data) {
  return data.rothIraWalkthroughComplete ?? (data.rothIraStartingCents != null)
}

export function needsWorkplace401kSetup(data) {
  return data.hasEmployer401k === true
    && data.userContribution != null && String(data.userContribution).trim() !== ''
    && Number(data.userContribution) === 0
}

// A calendar month stays fixed across check-ins. Older goals stored years.
export function calendarMonth(date = new Date()) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
}

export function isGoalMonth(value) {
  return /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value)
}

function monthIndex(value) {
  const [year, month] = value.split('-').map(Number)
  return year * 12 + month - 1
}

export function goalMonths(goal, today = calendarMonth()) {
  const value = String(goal?.timeframe ?? '').trim()
  if (isGoalMonth(value)) return Math.max(0, monthIndex(value) - monthIndex(today))
  const years = Number(value)
  return Number.isFinite(years) && years > 0 ? Math.max(1, Math.round(years * 12)) : null
}

export function suggestedGoalMonth(goal, today = calendarMonth()) {
  if (isGoalMonth(goal?.timeframe)) return goal.timeframe
  const months = goalMonths(goal, today)
  if (!months) return ''
  return monthAfter(today, months)
}

export function monthAfter(today, months) {
  const index = monthIndex(today) + months
  return Math.floor(index / 12) + '-' + String(index % 12 + 1).padStart(2, '0')
}

export function isShortTermGoal(goal, today) {
  const months = goalMonths(goal, today)
  return goal?.timeframe === '<1' || (months != null && months < 36)
}

// How someone wants to use a goal account is separate from whether they
// already have one. Keep older plans' account choices when no approach was saved.
export function getGoalAccountType(goal, setup) {
  return goal?.approach ?? setup?.type ?? (isShortTermGoal(goal) ? 'cash' : 'brokerage')
}

export const getGoalTimeline = (goal, today) => {
  const months = goalMonths(goal, today)
  const amount = Number(goal?.amount)
  const savedCents = Number.isSafeInteger(goal?.savedCents) && goal.savedCents > 0 ? goal.savedCents : 0
  const remainingCents = Number.isFinite(amount) && amount > 0 ? Math.max(0, Math.round(amount * 100) - savedCents) : null
  const monthlyTarget = remainingCents === 0 ? 0
    : months > 0 && remainingCents != null ? Math.ceil(remainingCents / (100 * months)) : null
  return { nearTerm: isShortTermGoal(goal, today), monthlyTarget, remainingCents, savedCents }
}

export function needsGoalAccount(data) {
  if (data.goalAccountSetup?.status === 'pending') return true
  const goal = data.investingGoals?.[0]
  if (!goal?.name?.trim()) return false
  return !['ready', 'later'].includes(data.goalAccountSetup?.status)
}

export function getAccountSetupAction(data, { includeGoal = true, includeWorkplace = true } = {}) {
  if (needsEmergencyAccount(data)) {
    return {
      topic: 'emergencyFund', view: 'account', title: 'Set up your emergency savings account',
      reason: 'Choose a place to keep cash for unexpected bills. You can start with what you have or fund it later.',
      action: 'Set up emergency savings', tierId: 'starter-cushion',
    }
  }
  if (includeWorkplace && needsWorkplace401kSetup(data)) {
    return {
      topic: 'retirement', view: 'workplace-401k', title: 'Get started with your workplace 401(k)',
      reason: 'Learn how payroll contributions and a possible employer match work, then see what to ask HR or your plan administrator.',
      action: 'Open the 401(k) walkthrough', tierId: 'capture-401k-match',
    }
  }
  if (needsRetirementAccount(data)) {
    return {
      topic: 'retirement', view: 'account-setup', title: 'Set up a retirement account',
      reason: 'See how to open a Roth IRA at Fidelity, decide whether to start with a deposit, and learn how to invest the money.',
      action: 'Open the retirement walkthrough', tierId: 'max-roth-ira',
    }
  }
  return includeGoal && needsGoalAccount(data) ? getGoalSetupAction(data) : null
}

export function getGoalSetupAction(data) {
  const goal = data.investingGoals?.[0]
  const setup = data.goalAccountSetup
  const cash = getGoalAccountType(goal, setup) === 'cash'
  const provider = setup?.provider === 'fidelity' ? 'Fidelity' : 'your provider'
  const title = cash ? 'Set up savings for your goal' : 'Set up your investment account'
  const reason = setup?.moveToFidelity && !cash
    ? 'See how to move your goal savings from your bank to Fidelity and start investing.'
    : `Get started at ${provider}${goal?.name ? ` for “${goal.name}”` : ''}. You can add money later.`
  return {
    topic: 'investing', view: 'account-setup', tierId: 'invest-beyond-retirement',
    title: setup ? title : 'Choose where to save for your goal',
    reason: setup ? reason : 'Pick an account for your goal before deciding how much to set aside each payday.',
    action: !setup ? 'Choose a goal account' : cash ? 'Set up goal savings' : 'Set up investing',
  }
}
