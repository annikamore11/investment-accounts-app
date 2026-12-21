import { formatCents } from '@/utils/paycheckPlan'
import { investmentSplit } from '@/utils/retirementInvestments'

export default function InvestmentSplit({ holdings, cents, planned = false }) {
  const amount = formatCents(cents)
  const split = investmentSplit(holdings, cents)
  return (
    <div className="mt-3 rounded-xl bg-plan-highlight-surface px-4 py-3">
      {split && (
        <p className="mb-2 text-sm">Here’s how <strong>{amount}</strong> would split using your {planned ? 'chosen' : 'current'} mix.</p>
      )}
      <dl className="divide-y divide-chrome-border/60">
        {holdings.map(({ type, name, percent }, index) => (
          <div key={index} className="flex items-center justify-between gap-3 py-2">
            <dt className="min-w-0 wrap-anywhere">
              <span className="font-medium text-canvas-heading">{name || type}</span>
              {name && <span className="block text-sm text-canvas-muted">{type}</span>}
            </dt>
            <dd className="flex shrink-0 flex-wrap items-baseline justify-end gap-x-3 tabular-nums">
              {percent != null && <span className="text-sm text-canvas-muted">{percent}%</span>}
              {split && <strong className="text-canvas-heading">{formatCents(split[index])}</strong>}
            </dd>
          </div>
        ))}
      </dl>
      {cents > 0 && !split && <p className="mt-2 text-sm">Add percentages totaling 100% to see how your {amount} deposit could split across these investments.</p>}
    </div>
  )
}
