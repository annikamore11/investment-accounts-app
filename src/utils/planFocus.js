import { asksAboutGoalInvestments } from '@/utils/goalAccount'
import { getBudgetCashflow } from '@/utils/budgetMath'
import { getAccountSetupAction, getGoalSetupAction, getGoalTimeline, hasCompletedRothWalkthrough, hasRothIraAnswer } from '@/utils/accountSetup'
import { formatCents, getConfirmedPaycheckPlan, getGoalPlanChange, getPaycheckPriorities } from '@/utils/paycheckPlan'
import { getRothInvestingAction, rothInvestmentAnswer } from '@/utils/retirementInvestments'
import { formatRetirementRate, getMatchBeforeRothSuggestion, RETIREMENT_GOAL_PERCENT } from '@/utils/retirementMath'

export const FOCUS_OPTIONS = [
  { value: 'security', label: 'Build my emergency fund' },
  { value: 'retirement', label: 'Grow my retirement savings' },
  { value: 'goal', label: 'Save for my goal' },
  { value: 'auto', label: 'Let Monjoy choose' },
]

export const getFocusLabel = (focus, goalName) => focus?.kind === 'goal' && goalName
  ? 'Save for ' + goalName : FOCUS_OPTIONS.find((option) => option.value === focus?.kind)?.label

export function priorityReason({ suggested, caps }, goalName) {
  if (suggested === 'hold') return 'We’ll suggest a split once we know your numbers and there’s money left to save.'
  if (suggested === 'emergency') return 'Emergency fund first. Your savings cover less than three months of expenses.'
  if (suggested === 'retirement') return 'Retirement first. Your savings rate is below 10% of gross pay.'
  const names = [caps.emergency && 'your emergency fund', caps.retirement && 'retirement', caps.goal && goalName].filter(Boolean)
  if (!names.length) return 'You’ve reached your targets. We’ll leave the rest in checking.'
  return names.length === 1 ? 'Put more toward ' + names[0] + '.' : 'Split savings between ' + new Intl.ListFormat('en-US').format(names) + '.'
}

function emergencyProgress({ saved, target, monthlyCosts }, flow) {
  if (saved == null) return target > 0 ? `Work toward your ${formatCents(target)} emergency fund.` : 'Set money aside for unexpected bills.'
  if (!flow.hasDebtInfo || !flow.hasSpending || monthlyCosts <= 0) {
    return `${formatCents(saved)} saved toward ${formatCents(target)}.`
  }
  // Round coverage down just like the Home card so a near miss never looks funded.
  const covered = Math.floor(saved * 10 / monthlyCosts) / 10
  const months = Math.round(target * 10 / monthlyCosts) / 10
  if (months === 0 || covered >= months) return `${formatCents(saved)} saved toward ${formatCents(target)}.`
  const progress = saved > 0 && covered === 0 ? 'Less than 0.1' : covered
  return `${progress} of ${months} ${months === 1 ? 'month' : 'months'} of expenses covered. ${formatCents(target - saved)} to go.`
}

function retirementProgress(rate) {
  const target = formatRetirementRate(RETIREMENT_GOAL_PERCENT)
  const guideline = `A common long-term goal is ${target} of gross pay, including any employer match.`
  if (rate == null) return guideline
  const current = formatRetirementRate(rate)
  if (rate >= RETIREMENT_GOAL_PERCENT) {
    return `Looking good! You’re saving ${current} of gross pay including any employer match. You’ve reached the ${target} guideline.`
  }
  return `You’re saving ${current} now. ${guideline}`
}

function goalProgress(goal) {
  if (!(Number(goal?.amount) > 0)) return 'Put more of each paycheck toward this goal.'
  const target = formatCents(Math.round(Number(goal.amount) * 100))
  const progress = goal.savedCents == null ? `Your goal is ${target}.` : `${formatCents(goal.savedCents)} saved toward ${target}.`
  const { monthlyTarget } = getGoalTimeline(goal)
  return monthlyTarget ? `${progress} Your target is ${formatCents(monthlyTarget * 100)} a month.` : progress
}

export function getFocusOptions(data, flow, retirementKnown) {
  if (['shortfall', 'balanced'].includes(flow.status)) {
    return [{ value: 'auto', label: 'Make room in my budget', description: 'Start with regular bills and cards you’re paying off.' }]
  }
  const priority = getPaycheckPriorities(data, flow, retirementKnown)
  const { saved, rate, caps } = priority
  const goal = data.investingGoals?.[0]
  const descriptions = {
    security: emergencyProgress(priority, flow),
    retirement: retirementProgress(rate),
    goal: goalProgress(goal),
    auto: priorityReason(priority, goal?.name),
  }
  return FOCUS_OPTIONS.filter(({ value }) => {
    if (value === 'security') return saved == null || caps.emergency > 0
    if (value === 'goal') return caps.goal > 0
    return true
  }).map(({ value }) => ({ value, label: getFocusLabel({ kind: value }, goal?.name), description: descriptions[value] }))
}

const dollars = (value) => `$${Math.round(value).toLocaleString('en-US')}`
const recommend = (topic, title, reason, action, step, tierId) => ({ topic, title, reason, action, step, tierId })

export const FOUNDATION_SECTIONS = ['emergencyFund', 'retirement', 'investing']

const getFoundationAssessment = (sectionComplete) => {
  const assessment = 1 + FOUNDATION_SECTIONS.filter((id) => sectionComplete[id]).length
  if (!sectionComplete?.emergencyFund) {
    return {
      ...recommend(
        'emergencyFund',
        'How much would you need in an emergency?',
        'Learn how emergency funds work and how to start one if you need it.',
        'Explore emergency funds',
      ),
      assessment,
    }
  }
  if (!sectionComplete.retirement) {
    return {
      ...recommend('retirement', 'How does saving for retirement work?', 'Learn about your account options and see what you could set aside, even if you’re starting at $0.', 'Explore retirement accounts'),
      assessment,
    }
  }
  if (!sectionComplete.investing) {
    return {
      ...recommend('investing', 'What could investing help you do?', 'Tell us what you’re saving for and when you need the money.', 'Explore investing'),
      assessment,
    }
  }
  return null
}

export function needsGoalFocus(data) {
  return asksAboutGoalInvestments(data) && !!data.goalAccountSetup.investments?.status && !getFocusLabel(data.planFocus)
}

export function getGoalDepositAction(data, confirmed) {
  const record = asksAboutGoalInvestments(data) && data.goalAccountSetup.investments
  const cents = confirmed?.allocations.goal
  if (!record?.status || !getFocusLabel(data.planFocus) || !(cents > 0)) return null
  const guide = record.status === 'invested' || record.choices?.length
  const goal = data.investingGoals?.[0]?.name?.trim() || 'your goal'
  return {
    topic: 'investing', view: 'approach', tierId: 'invest-beyond-retirement',
    title: `Invest ${formatCents(cents)} a month toward ${goal}`,
    reason: guide ? 'See how your monthly amount could split across your investments.'
      : 'Compare funds, save your choices and see how to invest your monthly amount.',
    action: guide ? 'View my investing guide' : 'Choose investments',
  }
}

export const getPlanFocus = ({ journeyData, plan, budget, sectionComplete, retirementKnown, cashflow = getBudgetCashflow(journeyData, budget) }) => {
  const focus = journeyData.planFocus
  const { status, hasIncome, hasSpending, freeToInvest } = cashflow
  const foundationAccount = getAccountSetupAction(journeyData, { includeGoal: false })
  const matchSuggestion = getMatchBeforeRothSuggestion(journeyData)
  const unknownMatch = journeyData.hasEmployer401k === true && (journeyData.companyMatch === '' || journeyData.companyMatch == null)
  const matchLookup = unknownMatch ? {
    ...recommend('retirement', 'Find out how your employer match works', 'Check your benefits portal or ask HR what contribution would earn the full match.', 'Review your retirement suggestions', undefined, 'capture-401k-match'),
    view: 'workplace-401k',
  } : null
  const retirementReview = matchSuggestion ? {
    ...recommend('retirement', matchSuggestion.title, matchSuggestion.detail, 'Review your retirement suggestions', undefined, 'capture-401k-match'),
    view: 'workplace-401k',
  } : journeyData.userContribution != null && journeyData.userContribution !== '' ? matchLookup : null
  const assessment = sectionComplete ? getFoundationAssessment(sectionComplete) : null
  const pendingGoal = journeyData.goalAccountSetup?.status === 'pending' ? getGoalSetupAction(journeyData) : null
  const goalChange = getGoalPlanChange(journeyData)
  // Resolve an unanswered investment need before moving on to a separate savings goal.
  const rothInvesting = sectionComplete?.emergencyFund && sectionComplete.retirement && rothInvestmentAnswer(journeyData)
    ? getRothInvestingAction(journeyData) : null
  const hasFocus = Boolean(getFocusLabel(focus))
  if (!goalChange && !hasFocus && !rothInvesting && !foundationAccount && !pendingGoal && !assessment && !retirementReview && status !== 'shortfall' && status !== 'balanced') return null
  if (!hasIncome) {
    return recommend('budget', 'Confirm your monthly pay', 'Your take-home pay helps us suggest a goal that fits what you have available each month.', 'Update pay, bonus, or commission', 'Income')
  }
  if (!hasSpending) {
    return recommend('budget', 'Add your monthly spending', 'Your spending helps us figure out how much you can put toward your focus.', 'Update spending', 'Monthly spending')
  }

  if (foundationAccount?.view === 'workplace-401k' && !hasRothIraAnswer(journeyData) && assessment) {
    return assessment
  }
  if (foundationAccount) return foundationAccount.view === 'workplace-401k' ? retirementReview ?? foundationAccount : foundationAccount

  if (status === 'shortfall') {
    return {
      ...recommend('budget', 'Review your monthly shortfall', `Your current plan is short by about ${dollars(-freeToInvest)} a month after expenses and existing commitments.`, 'See where your pay goes'),
      view: 'pay',
    }
  }

  const hasSavingsFocus = focus?.kind === 'goal' || focus?.kind === 'auto'
  const goalAccount = hasSavingsFocus ? getAccountSetupAction(journeyData) : null
  if (rothInvesting) return rothInvesting
  if (assessment) return assessment
  if (pendingGoal) return pendingGoal
  if (retirementReview) return retirementReview
  if (goalAccount && (status === 'balanced' || goalChange)) return goalAccount
  if (needsGoalFocus(journeyData)) return null
  if (goalChange) {
    return {
      ...recommend('budget', 'Review your Paycheck Plan', goalChange.message, 'Review Paycheck Plan'),
      view: 'paycheck-plan',
    }
  }

  if (status === 'balanced') {
    if (getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)) {
      return {
        ...recommend('budget', 'Your paycheck plan is confirmed', 'See where your pay goes and revisit your plan when your pay or expenses change.', 'View where my pay goes'),
        view: 'pay',
      }
    }
    return {
      ...recommend('budget', 'Your take-home pay is already assigned', 'You can keep your goals and make a $0 plan for new transfers. Revisit it when your pay or expenses change.', 'Make a $0 paycheck plan'),
      view: 'paycheck-plan',
    }
  }

  if (!hasFocus) return null

  const starter = plan.tiers.find((tier) => tier.id === 'starter-cushion')
  const match = plan.tiers.find((tier) => tier.id === 'capture-401k-match')
  const debt = plan.tiers.find((tier) => tier.id === 'pay-down-high-interest-debt')
  const goal = journeyData.investingGoals?.[0]
  let kind = focus.kind
  if (kind === 'auto') {
    const priority = getPaycheckPriorities(journeyData, cashflow, retirementKnown)
    if (priority.suggested === 'mix' || priority.suggested === 'hold') return {
      ...recommend('budget', 'Review your paycheck split', priorityReason(priority, goal?.name), 'Open Paycheck Plan'),
      view: 'paycheck-plan',
    }
    kind = priority.suggested === 'emergency' ? 'security' : 'retirement'
  }
  if (kind === 'goal') {
    if (match && !match.complete) kind = 'retirement'
    else if (debt && !debt.complete) {
      return recommend('budget', 'Review your high-interest debt', 'Your starter cushion is in place. See what paying down costly debt would free up for your other goals.', 'Review debts', 'Debt', debt.id)
    }
  }

  if (kind === 'security') {
    if (journeyData.hasEmergencyFund === false && journeyData.emergencyAccountSetupDeferred === true) {
      const confirmed = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
      return confirmed ? {
        ...recommend('budget', 'Review your paycheck plan', 'See what you have available to set aside when you’re ready to open an emergency savings account.', 'View where my pay goes'),
        view: 'pay',
      } : {
        ...recommend('budget', 'Plan what to keep available for emergencies', 'You can decide what to set aside now and open a separate account when you’re ready.', 'Open Paycheck Plan'),
        view: 'paycheck-plan',
      }
    }
    if (starter && !starter.complete) {
      return recommend('emergencyFund', 'Build your starter cushion', starter.callToAction || starter.subtitle, 'Review emergency savings', undefined, starter.id)
    }
    const full = plan.tiers.find((tier) => tier.ongoing && tier.id === 'fully-fund-emergency-savings')
    if (full?.complete) {
      return recommend('emergencyFund', 'Keep your cushion ready', 'You’ve reached your savings goal. Check the balance when you use it or when your monthly expenses change.', 'Review emergency savings', 'Your goal', full.id)
    }
    const reason = focus.backup === 'limited'
      ? 'With limited backup available, more accessible savings can give you extra time to cover bills if your income stops.'
      : 'Your starter cushion is in place. Keep building accessible savings toward a goal that fits your expenses and the backup you can count on.'
    return recommend('emergencyFund', 'Grow your emergency savings', reason, 'Review balance and goal', 'Your goal', full?.id)
  }

  if (kind === 'goal') {
    const goalName = goal?.name?.trim()
    if (!goalName) {
      return recommend('investing', 'Name what you’re saving for', 'Tell us how much you need and when you’ll need it. Those two details help turn the goal into a monthly target.', 'Add a savings goal', 'Your goal')
    }
    if (goalAccount) return goalAccount
    const tierId = 'invest-beyond-retirement'
    const confirmed = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
    if (confirmed?.allocations.goal > 0) {
      const deposit = getGoalDepositAction(journeyData, confirmed)
      if (deposit && !confirmed.goalDepositReviewed) return deposit
      return recommend('automation', `Set aside money for ${goalName}`, 'Your Paycheck Plan includes this goal. Use the transfer schedule when you set up recurring savings with your provider.', 'Review my transfers', undefined, tierId)
    }
    const { monthlyTarget, savedCents } = getGoalTimeline(goal)
    if (monthlyTarget === 0) {
      return {
        ...recommend('investing', `You’ve reached your target for ${goalName}`, 'Review your balance or update your savings goal.', 'Review my goal', undefined, tierId),
        view: 'goal',
      }
    }
    if (confirmed && asksAboutGoalInvestments(journeyData)) {
      return {
        ...recommend('budget', `${goalName} is on hold`, 'Your Paycheck Plan sets aside $0 for this goal. You can change the amount when you’re ready.', 'Edit Paycheck Plan', undefined, tierId),
        view: 'paycheck-plan',
      }
    }
    const reason = monthlyTarget === null
      ? 'Choose how much of each paycheck to set aside for this goal and how much to keep in checking.'
      : `With ${formatCents(savedCents)} saved, your target works out to about ${dollars(monthlyTarget)} per month. Pick an amount that fits alongside your bills and other goals.`
    return {
      ...recommend('budget', `Make a savings plan for ${goalName}`, reason, 'Open Paycheck Plan', undefined, tierId),
      view: 'paycheck-plan',
    }
  }

  const retirementContext = focus.kind === 'retirement' && focus.retirementAge ? `You’re aiming for age ${focus.retirementAge}. ` : ''
  if (matchLookup) return matchLookup
  if (match && !match.complete) {
    return recommend('retirement', 'Check your employer match', `${retirementContext}Review how much you contribute and what your employer offers before deciding whether to increase it.`, 'Review 401(k) details', '401(k) details', match.id)
  }
  if (hasCompletedRothWalkthrough(journeyData) && cashflow.status === 'surplus') {
    const confirmed = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
    if (confirmed) {
      if (confirmed.allocations.retirement > 0 || confirmed.allocations.roth > Math.round(cashflow.iraMonthly * 100)) {
        return recommend('automation', 'Review your retirement transfers', 'Your Paycheck Plan includes new retirement contributions. See the amounts you can schedule.', 'Review my transfers')
      }
      return {
        ...recommend('budget', 'Review your confirmed paycheck plan', 'Your plan leaves retirement contributions at their current amount. See where the rest of your pay goes.', 'View where my pay goes'),
        view: 'pay',
      }
    }
    return {
      ...recommend('budget', 'Plan future retirement contributions', 'Decide how much you can set aside from each paycheck while leaving room for bills and other goals.', 'Open Paycheck Plan'),
      view: 'paycheck-plan',
    }
  }
  const retirementTier = plan.tiers.find((tier) => !tier.complete && ['max-roth-ira', 'boost-retirement-to-15'].includes(tier.id))
  return recommend(
    'retirement',
    'Review your retirement savings',
    `${retirementContext}See what you’re saving today. How much you’ll need also depends on your current savings and what you expect to spend in retirement.`,
    'Open Retirement',
    undefined,
    retirementTier?.id,
  )
}
