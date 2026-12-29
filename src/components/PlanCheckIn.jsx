import { Briefcase, ChevronDown, CreditCard, Gift, Receipt, PiggyBank, Flag } from 'lucide-react'

const CHECK_INS = [
  {
    title: 'Started a new job?',
    description: 'Review your pay and workplace retirement benefits.',
    Icon: Briefcase,
    step: 'Work and age',
    action: 'Update work details and pay',
  },
  {
    title: 'Got a raise or promotion?',
    description: 'Update your income to see how your plan changes.',
    Icon: Gift,
    step: 'Income',
    action: 'Update income',
  },
  {
    title: 'Monthly bills changed?',
    description: 'Update your spending to see what you can set aside each month.',
    Icon: Receipt,
    step: 'Monthly spending',
    action: 'Update spending',
  },
  {
    title: 'Paid off a debt?',
    description: 'Update your balances and see what comes next on your plan.',
    Icon: CreditCard,
    step: 'Debt',
    action: 'Update debt payments',
  },
]

export default function PlanCheckIn({ onSelect, includeSavings = false, goalName, expanded = false }) {
  const items = [...CHECK_INS]
  if (includeSavings) {
    items.push({ title: 'Reached a savings milestone?', action: 'Update emergency savings', Icon: PiggyBank, section: 'emergencyFund', step: 'Your goal' })
    items.push({
      title: 'Have a new savings goal?',
      action: goalName ? 'Update or replace ' + goalName : 'Set a goal',
      Icon: Flag, section: 'investing', step: 'Your goal',
    })
  }
  const rows = (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {items.map(({ title: prompt, description, Icon, step, action, section = 'budget' }) => (
        <li key={section + step} className="border-t border-chrome-border">
          {onSelect ? (
            <button
              type="button"
              onClick={() => onSelect(section, step)}
              className="group flex min-h-14 w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-chrome-hover"
            >
              <Icon aria-hidden="true" className="size-4 shrink-0 text-plan-action" />
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="block text-sm font-medium text-canvas-heading">{prompt}</span>
                <span className="mt-0.5 block text-xs text-plan-action group-hover:underline">{action}</span>
              </span>
            </button>
          ) : (
            <div className="flex items-start gap-3 px-2 py-3">
              <Icon className="mt-1 size-4 shrink-0 text-canvas-muted" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-canvas-heading">{prompt}</h3>
                <p className="mt-1 text-xs leading-relaxed text-canvas-muted">{description}</p>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  )

  if (expanded) return rows

  return <details className="group/check-in border-y border-chrome-border">
    <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-semibold text-plan-action [&::-webkit-details-marker]:hidden">
      <span>{onSelect ? 'Quick updates' : 'When to update your plan'}
        {onSelect && <span className="mt-1 block text-[13px] font-normal text-canvas-muted">{includeSavings ? 'Reached a goal, changed jobs or paid off a debt?' : 'New job, raise, debt payoff or a change in expenses'}</span>}
      </span>
      <ChevronDown className="size-4 shrink-0 group-open/check-in:rotate-180" aria-hidden="true" />
    </summary>
    {rows}
  </details>
}
