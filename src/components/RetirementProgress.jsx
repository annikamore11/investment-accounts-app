import { formatRetirementRate, RETIREMENT_GOAL_PERCENT } from '@/utils/retirementMath'

export default function RetirementProgress({ plan, planned = true, hero = false }) {
  const { currentRate, plannedRate } = plan
  const target = RETIREMENT_GOAL_PERCENT
  const width = rate => Math.min(100, rate / target * 100) + '%'
  const labels = [['Current', currentRate], ...(planned ? [['Planned', plannedRate]] : []), ['Goal', target]]
  return <div className={hero ? 'mt-5' : 'mb-4'}>
    <p className="text-sm">Share of gross pay{plan.matchCents > 0 && ' including employer match'}</p>
    <dl className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
      {labels.map(([label, rate]) => <div key={label}>
        <dt>{label}</dt>
        <dd className="text-xl font-semibold tabular-nums">{formatRetirementRate(rate)}</dd>
      </div>)}
    </dl>
    <div role="progressbar" aria-label="Current retirement savings rate" aria-valuemin={0} aria-valuemax={target}
      aria-valuenow={Math.min(target, currentRate)}
      aria-valuetext={formatRetirementRate(currentRate) + ' currently toward a ' + target + '% goal'}
      className={`relative mt-2 h-3 overflow-hidden rounded-full ${hero ? 'bg-white/15' : 'bg-[var(--track)]'}`}>
      {planned && <span className={`absolute inset-y-0 left-0 ${hero ? 'bg-[#9be3c0]/45' : 'bg-[var(--mid)]'}`}
        style={{ width: width(plannedRate) }} />}
      <span className={`absolute inset-y-0 left-0 ${hero ? 'bg-[#9be3c0]' : 'bg-[var(--accent)]'}`}
        style={{ width: width(currentRate) }} />
    </div>
  </div>
}
