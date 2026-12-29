import { getGoalTimeline } from '@/utils/accountSetup'
import { formatCents, getPaycheckPriorities } from '@/utils/paycheckPlan'

// Keep the funded goal first, but let people check in on the other balances
// even when their paycheck plan has no new deposits for them.
export function getMilestones(data, flow, allocations, retirement) {
  const { target, saved } = getPaycheckPriorities(data, flow, false)
  const goal = data.investingGoals?.[0]
  const { remainingCents, savedCents } = getGoalTimeline(goal)
  const emergency = target > 0 && (data.emergencyFundGoal > 0 || saved != null || allocations.emergency > 0) && {
    section: 'emergencyFund', name: 'Emergency fund', target, saved,
    remaining: saved == null ? null : Math.max(0, target - saved), monthly: allocations.emergency ?? 0,
  }
  const personal = goal?.name && remainingCents != null && Number(goal.amount) > 0 && {
    section: 'investing', name: goal.name, target: Math.round(Number(goal.amount) * 100),
    saved: Number.isSafeInteger(goal.savedCents) ? savedCents : null,
    remaining: remainingCents, monthly: allocations.goal ?? 0,
  }
  const targets = (data.planFocus?.kind === 'goal' ? [personal, emergency] : [emergency, personal]).filter(Boolean)
  const funded = targets.filter(item => item.monthly > 0)
  const first = funded.find(item => item.remaining === 0) || funded[0]
  const cards = first ? [first, ...targets.filter(item => item !== first)] : targets
  if (retirement || data.retirementBalanceCents != null) {
    cards.push({ section: 'retirement', name: 'Retirement savings', saved: data.retirementBalanceCents ?? null, retirement })
  }
  return cards
}

export const budgetPatterns = [
  {
    value: 'typical', label: 'Yes, most months look like this.',
    title: 'Make room in a typical month.',
    steps: [
      'Pick one recurring cost you can change. For example, compare phone plans or cancel a subscription you rarely use.',
      'If your bills are already as low as you can get them, look for a steady increase in take-home pay, such as regular extra hours.',
    ],
  },
  {
    value: 'one-time', label: 'No, I had some unusually large expenses.',
    title: 'Separate the one-time cost.',
    steps: [
      'Leave the one-time purchase out of regular expenses. If you’re still paying it off, include its monthly minimum under Debt.',
      'For costs that come up occasionally, like car repairs, estimate a year’s total and divide by 12. That’s a monthly amount to plan for when you have room.',
    ],
  },
  {
    value: 'unsure', label: 'I’m not sure.',
    title: 'Find out what repeats.',
    steps: [
      'Open last month’s activity in your banking app. Look for recurring bills and everyday purchases, then flag anything unusual.',
      'Compare those regular costs with your snapshot. When adding up expenses, count card purchases once, even if you also see the card payment in checking.',
    ],
  },
]

// Only call the gap recurring if the user says this is a typical month.
export function getBudgetMilestone(flow, answer) {
  if (!flow.hasDebtInfo || !['shortfall', 'balanced'].includes(flow.status)) return null
  const pattern = budgetPatterns.find(item => item.value === answer)
  if (!pattern) return null
  const gap = flow.status === 'shortfall' ? formatCents(-flow.availableCents) : null
  if (pattern.value === 'typical') {
    return {
      ...pattern,
      milestone: gap ? 'Close the ' + gap + ' monthly gap.' : 'Finish the month with money left over.',
      detail: 'Aim to keep regular expenses and debt payments below your take-home pay. Come back when your pay or bills change or you pay off a debt.',
    }
  }
  return {
    ...pattern,
    milestone: 'Cover a typical month with your pay.',
    detail: (gap ? 'Your snapshot shows a ' + gap + ' gap this month. ' : '') +
      'When you know your usual costs, update your snapshot to see whether your regular pay covers them with money left over.',
  }
}
