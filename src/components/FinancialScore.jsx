import { Check, ChevronDown, Circle } from 'lucide-react'
import FlightBackdrop from './FlightBackdrop'
import { formatCents } from '@/utils/paycheckPlan'
import { formatRetirementRate } from '@/utils/retirementMath'

const metrics = [
  { key: 'available', label: 'Available monthly', format: formatCents },
  { key: 'savings', label: 'Emergency savings', format: (amount) => formatCents(amount * 100) },
  { key: 'rate', label: 'Retirement savings rate', format: formatRetirementRate },
]

function Metric({ metric, value, previous }) {
  const { key, label, format } = metric
  const shortfall = key === 'available' && value < 0
  const change = key === 'rate' ? Math.round((value - previous) * 10) / 10 : value - previous
  const showChange = Number.isFinite(previous) && change !== 0
  return (
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-3 @2xl:block @2xl:px-6 @2xl:py-0">
      <dt className="text-xs font-medium text-canvas-muted">{shortfall ? 'Monthly shortfall' : label}</dt>
      <dd className={`wrap-anywhere text-2xl font-semibold tracking-tight tabular-nums @2xl:mt-1 @2xl:text-3xl ${shortfall ? 'text-plan-warning' : 'text-canvas-heading'}`}>
        {format(value)}
      </dd>
      {showChange && (
        <dd className="mt-1 flex w-full flex-wrap items-baseline justify-end gap-x-2 text-xs tabular-nums @2xl:justify-start">
          <span className={`font-semibold ${change > 0 ? 'text-plan-action' : 'text-canvas-muted'}`}>
            {change > 0 ? '+' : '−'}{key === 'rate'
              ? `${Math.abs(change)} ${Math.abs(change) === 1 ? 'pt' : 'pts'}`
              : format(Math.abs(change))}
          </span>
          <span className="text-canvas-subtle">from {format(previous)}</span>
        </dd>
      )}
    </div>
  )
}

function ScoreRing({ progress }) {
  const count = progress.checkpoints.length
  const step = 100 / count
  return (
    <div
      role="meter"
      aria-label="Milestones reached"
      aria-valuenow={progress.reached}
      aria-valuemin={0}
      aria-valuemax={count}
      className="relative grid size-24 shrink-0 place-items-center @2xl:size-32"
    >
      <svg aria-hidden="true" viewBox="0 0 112 112" className="absolute inset-0 size-full -rotate-90" fill="none">
        {progress.checkpoints.map(({ label }, index) => (
          <circle
            key={label} cx="56" cy="56" r="50" pathLength="100"
            stroke={index < progress.reached ? '#adf3c5' : 'rgba(255,255,255,0.2)'}
            strokeWidth="7" strokeLinecap="round"
            strokeDasharray={`${step - 3.5} 100`} strokeDashoffset={-index * step - 1.75}
          />
        ))}
      </svg>
      <div aria-hidden="true" className="text-center tabular-nums">
        <div className="text-4xl font-semibold leading-none tracking-tight @2xl:text-5xl">{progress.score}</div>
        <div className="mt-0.5 text-[12px] font-medium text-white/75">of 100</div>
      </div>
    </div>
  )
}

function DashboardHero({ children, isGuest }) {
  return (
    <div className="relative isolate overflow-hidden bg-[linear-gradient(112deg,#0b302a,#104b3a_60%,#196348)] px-5 pt-5 text-white @2xl:px-7 @2xl:pt-6">
      {!isGuest && (
        <svg aria-hidden="true" viewBox="0 0 420 220" preserveAspectRatio="none" className="pointer-events-none absolute right-0 top-0 -z-10 h-56 w-1/2 opacity-10 @2xl:opacity-20" fill="none" stroke="#abefbf">
          {Array.from({ length: 18 }, (_, i) => (
            <path key={i} d={`M ${i * 12} -20 C 250 25, 150 ${220 - i * 9}, 460 ${235 - i * 10}`} />
          ))}
        </svg>
      )}
      {children}
    </div>
  )
}

export default function FinancialScore({ progress, values, previous, isGuest, nextAction }) {
  const total = progress.checkpoints.length
  const next = nextAction ?? progress.checkpoints.find(({ reached }) => !reached)?.label
  const visible = metrics.filter(({ key }) => Number.isFinite(values?.[key]))

  return (
    <section aria-labelledby="financial-score-heading" className="@container mb-6 overflow-hidden rounded-2xl border border-chrome-border bg-chrome-panel shadow-sm">
      <DashboardHero isGuest={isGuest}>
        <div className={`flex items-center gap-4 @2xl:gap-7 ${isGuest ? 'relative isolate -mx-5 -mt-5 px-5 pt-5 pb-28 @2xl:-mx-7 @2xl:-mt-6 @2xl:min-h-[24cqw] @2xl:px-7 @2xl:py-6' : ''}`}>
          {isGuest && <FlightBackdrop compact />}
          <ScoreRing progress={progress} />
          <div>
            <h2 id="financial-score-heading" className="text-xl font-semibold tracking-tight @2xl:text-2xl">
              FundJoi Score
              <span className="sr-only"> {progress.score} out of 100</span>
            </h2>
            <p className="mt-1 text-xs text-white/80 @2xl:text-sm">{progress.reached} of {total} milestones reached</p>
          </div>
        </div>
        <div className={`border-t border-white/20 ${isGuest ? '-mx-5 bg-[#042c25] px-5 @2xl:-mx-7 @2xl:px-7' : 'mt-4 @2xl:mt-5'}`}>
          <details className="group/score">
            <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center justify-between gap-x-5 gap-y-1 py-3 text-xs [&::-webkit-details-marker]:hidden">
              <span className="font-medium">
                {next ? <><span className="mr-2 text-[#adf3c5]">Up next</span>{next}</> : 'All milestones reached'}
              </span>
              <span className="inline-flex items-center gap-2 text-white/85 group-hover/score:text-white">
                <span className="group-open/score:hidden">View milestones</span>
                <span className="hidden group-open/score:inline">Hide milestones</span>
                <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open/score:rotate-180 motion-reduce:transition-none" />
              </span>
            </summary>
            <ul className="grid gap-x-8 gap-y-3 pb-5 pt-2 @2xl:grid-cols-2">
              {progress.checkpoints.map(({ label, reached }) => {
                const Icon = reached ? Check : Circle
                return (
                  <li key={label} className="flex items-start gap-2 text-xs">
                    <Icon className={`mt-0.5 size-4 shrink-0 ${reached ? 'text-[#adf3c5]' : 'text-white/60'}`} aria-hidden="true" />
                    <span className="sr-only">{reached ? 'Reached' : 'Open'} </span>
                    {label}
                  </li>
                )
              })}
            </ul>
          </details>
        </div>
      </DashboardHero>
      {visible.length > 0 && (
        <dl className="divide-y divide-chrome-border px-5 py-1 @2xl:grid @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:divide-x @2xl:divide-y-0 @2xl:px-1 @2xl:py-5">
          {visible.map((metric) => (
            <Metric key={metric.key} metric={metric} value={values[metric.key]} previous={previous?.[metric.key]} />
          ))}
        </dl>
      )}
    </section>
  )
}
