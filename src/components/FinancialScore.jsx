import { Check, ChevronRight, Circle } from 'lucide-react'
import HeroBackdrop from './HeroBackdrop'
import { formatCents } from '@/utils/paycheckPlan'
import { formatRetirementRate } from '@/utils/retirementMath'

const metrics = [
  { key: 'available', label: 'Available monthly', format: formatCents },
  { key: 'savings', label: 'Emergency fund', format: amount => formatCents(amount * 100) },
  { key: 'rate', label: 'Retirement savings rate', format: formatRetirementRate },
]

export function DashboardMetrics({ values, snapshot = false }) {
  const visible = metrics.filter(({ key }) => Number.isFinite(values[key]))
  // The savings dialog already shows the emergency balance with the other goals.
  const rows = snapshot ? visible.slice(0, 2) : visible.filter(({ key }) => key !== 'savings')
  if (!rows.length) return null

  return (
    <dl className={snapshot
      ? 'grid auto-cols-fr grid-flow-col divide-x divide-chrome-border py-6'
      : 'mb-5 divide-y divide-chrome-border px-1'}>
      {rows.map(({ key, label, format }) => {
        const value = values[key]
        const shortfall = key === 'available' && value < 0
        return (
          <div key={key} className={snapshot ? 'min-w-0 px-[5%] first:pl-0 last:pr-0' : 'flex flex-wrap items-baseline justify-between gap-x-3 py-3'}>
            <dt className="text-[14px] font-medium text-canvas-muted">{shortfall ? 'Monthly shortfall' : label}</dt>
            <dd className={`wrap-anywhere font-semibold tracking-tight tabular-nums ${snapshot ? 'text-2xl @xl:text-3xl' : 'text-lg'} ${shortfall ? 'text-plan-warning' : 'text-canvas-heading'}`}>
              {format(value)}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export default function FinancialScore({ progress, compact }) {
  const { score, checkpoints, reached } = progress
  return (
    <details className={`group/score relative isolate ${compact ? 'text-canvas-heading' : 'overflow-hidden rounded-[18px] text-white'}`}>
      <summary className={`relative isolate flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden ${compact ? 'gap-4 py-6' : 'gap-5 p-6 @xl:gap-8 @xl:p-9'}`}>
        {!compact && <HeroBackdrop fullHeight />}
        <span aria-hidden="true" className={`relative grid shrink-0 place-items-center font-semibold tracking-tight tabular-nums ${compact ? 'size-14 text-xl' : 'size-20 text-3xl @xs:size-24 @xl:size-32 @xl:text-[42px]'}`}>
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" fill="none" strokeWidth="7">
            <circle cx="50" cy="50" r="45" stroke="currentColor" opacity=".15" />
            {score > 0 && <circle cx="50" cy="50" r="45" pathLength="100"
              stroke={compact ? 'var(--plan-action)' : '#adf3c5'} strokeLinecap="round" strokeDasharray={`${score} 100`} />}
          </svg>
          {score}
        </span>
        <span>
          <span className={`block font-semibold tracking-tight ${compact ? 'text-base' : 'text-xl @xl:text-2xl'}`}>
            Monjoy Score<span className="sr-only"> {score} out of 100</span>
          </span>
          <span className={`block text-[14px] ${compact ? 'text-canvas-muted' : 'mt-1 text-white/85'}`}>{reached} of {checkpoints.length} milestones reached</span>
          <span className={compact ? 'sr-only' : 'mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-[#b5f4cc]'}>
            <span className="group-open/score:hidden">View milestones</span>
            <span className="hidden group-open/score:inline">Hide milestones</span>
            {!compact && <ChevronRight className="size-4 group-open/score:rotate-90" aria-hidden="true" />}
          </span>
        </span>
        {compact && <ChevronRight className="ml-auto size-5 shrink-0 group-open/score:rotate-90" aria-hidden="true" />}
      </summary>
      <ul className={`grid gap-x-6 gap-y-3 text-[14px] text-canvas-text @xl:grid-cols-2 ${compact ? 'pb-6' : 'bg-chrome-panel p-6'}`}>
        {checkpoints.map(({ label, reached }) => {
          const Icon = reached ? Check : Circle
          return (
            <li key={label} className="flex items-start gap-2">
              <Icon className={`mt-0.5 size-4 shrink-0 ${reached ? 'text-plan-action' : 'text-canvas-subtle'}`} aria-hidden="true" />
              <span className="sr-only">{reached ? 'Reached' : 'Open'} </span>
              {label}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
