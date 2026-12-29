import { Briefcase, ChevronDown, CreditCard, Gift, Receipt } from 'lucide-react'

const CHECK_INS = [
  {
    title: 'Changed jobs?',
    description: 'Review your pay and workplace retirement benefits.',
    Icon: Briefcase,
    step: 'Work and age',
    action: 'Update work details',
  },
  {
    title: 'Got a bonus or commission?',
    description: 'See which step on your Flight Path could use the extra money.',
    Icon: Gift,
    step: 'Income',
    action: 'Update pay, bonus, or commission',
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
    action: 'Update debts',
  },
]

// `bare` hands back just the four prompts, for a caller that owns the
// row and the disclosure around them — see the "More on your plan" list
// in FlightPlanDashboard.jsx.
export default function PlanCheckIn({ onSelect, collapsed = false, bare = false }) {
  const title = onSelect && !collapsed ? 'Update your plan after a life change' : 'When to update your plan'
  const rows = (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {CHECK_INS.map(({ title: prompt, description, Icon, step, action }) => (
        <li key={step} className="border-t border-chrome-border">
          {onSelect ? (
            <button
              type="button"
              onClick={() => onSelect(step)}
              className="group flex min-h-14 w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-chrome-hover"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-canvas-heading">{prompt}</span>
                <span className="mt-0.5 block text-xs text-plan-action group-hover:underline">{action}</span>
              </span>
            </button>
          ) : (
            <div className="flex items-start gap-3 px-2 py-3">
              {!bare && <Icon className="mt-1 size-4 shrink-0 text-canvas-muted" aria-hidden="true" />}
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

  if (bare) return rows

  return collapsed ? (
    <details className="group/check-in border-t border-chrome-border">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-2 text-sm font-medium text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 shrink-0 group-open/check-in:rotate-180" aria-hidden="true" />
      </summary>
      {rows}
    </details>
  ) : (
    <section aria-labelledby="plan-check-in-title">
      <h2 id="plan-check-in-title" className="mb-2 text-lg font-semibold tracking-tight text-canvas-heading">{title}</h2>
      {rows}
    </section>
  )
}
