import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, ChevronRight, PiggyBank, ShieldCheck, Wallet } from 'lucide-react'
import { getGoalTimeline } from '@/utils/accountSetup'
import { TOPIC_LABELS } from '@/utils/flightPlan'
import { goalTimeLabel } from '@/utils/goalAccount'
import { formatCents } from '@/utils/paycheckPlan'
import { planAnalytics, scheduleSummary } from '@/utils/planAnalytics'
import { formatRetirementRate, RETIREMENT_GOAL_PERCENT } from '@/utils/retirementMath'
import styles from './SectionDashboards.module.css'

const money = cents => cents == null ? 'Not entered' : formatCents(cents)
const months = n => n === 1 ? '1 month' : n + ' months'
const icons = { budget: Wallet, emergencyFund: ShieldCheck, retirement: PiggyBank, investing: ChartNoAxesCombined, automation: CalendarDays }

function Card({ id, onOpen, children, insight, review }) {
  const Icon = icons[id]
  return (
    <article data-section={id} className={styles.card}>
      <h2>
        <button type="button" onClick={() => onOpen(id, review?.view)} className="dashboard-link" data-section={id}>
          <span className={styles.icon}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
          {TOPIC_LABELS[id]}
          {review && <span className="sr-only">{review.label}</span>}
          <ArrowUpRight size={18} aria-hidden="true" className="ml-auto" />
        </button>
      </h2>
      {review && <p aria-hidden="true" className={styles.review}>
        {review.label} <ChevronRight size={17} />
      </p>}
      <div className={styles.body}>{children}</div>
      {insight && <p className={styles.insight}>{insight}</p>}
    </article>
  )
}

function Metric({ value, label }) {
  return <p className={styles.metric}><strong>{value}</strong>{label}</p>
}

function Key({ rows }) {
  return (
    <dl className={styles.key}>
      {rows.map(([label, cents, color]) => (
        <div key={label}>
          <dt>{color && <span style={{ background: color }} />}{label}</dt>
          <dd>{money(cents)}</dd>
        </div>
      ))}
    </dl>
  )
}

function Budget({ budget, planned, incomeNotice, onOpen }) {
  const { takeHome, living, debt, savings, buffer } = budget
  const review = incomeNotice ? { view: 'pay', label: 'Review budget changes' } : null
  const shortfall = buffer < 0
  const parts = [
    ['Expenses', living, 'var(--accent)'],
    ...(debt !== 0 ? [['Debt minimums', debt, 'var(--debt)']] : []),
    ...(planned || savings ? [[planned ? 'Planned savings' : 'Roth IRA', savings, 'var(--mid)']] : []),
    ['Unallocated', buffer, 'var(--pale)'],
  ]
  const note = buffer == null ? 'Add your pay and spending to see what’s left.'
    : debt == null ? 'Add debt minimums to check your remaining budget.'
    : shortfall ? 'Your monthly commitments exceed your take-home pay.'
    : savings && takeHome > 0 ? formatRetirementRate(savings / takeHome * 100) + ' of take-home pay goes to savings.'
      : buffer ? 'You have room in your budget for savings.' : 'Your full take-home pay is allocated.'
  const label = shortfall ? 'Monthly shortfall' : planned ? 'Left each month after planned savings' : 'Available each month'
  const showTrack = buffer != null && !shortfall && takeHome > 0
  return (
    <Card id="budget" onOpen={onOpen} insight={note} review={review}>
      <Metric value={buffer == null ? 'Incomplete' : money(Math.abs(buffer))}
        label={<>{showTrack && <span className={styles.buffer} />}{label}</>} />
      {showTrack && <div aria-hidden="true" className={styles.track}>
        {parts.map(([label, value, color]) => value > 0 && <span key={label} style={{ flex: value, background: color }} />)}
      </div>}
      <Key rows={[['Monthly take-home', takeHome], ...parts.slice(0, -1)]} />
    </Card>
  )
}

function Emergency({ fund, onOpen, hasAccount }) {
  const { balance, target, left, covered, goalMonths, monthly, monthsLeft } = fund
  const count = goalMonths ? Math.min(12, Math.ceil(goalMonths)) : 1
  const progress = target ? Math.min(1, balance / target) : 0
  const note = balance == null ? 'Enter a balance to see your progress.'
    : !target ? 'Pick a target to track your progress.'
      : !left ? 'You’ve reached your savings goal.'
        : monthsLeft ? 'About ' + months(monthsLeft) + ' to go at ' + money(monthly) + '/month.'
          : money(left) + ' left to reach your goal.'
  const coverage = covered > 0 && covered < 0.1 ? '<0.1' : Math.floor(covered * 10) / 10
  return (
    <Card id="emergencyFund" onOpen={onOpen} insight={note}>
      <Metric value={covered == null ? money(balance) : coverage + (coverage === 1 ? ' month' : ' months')}
        label={covered == null ? 'Emergency savings' : 'of expenses covered'} />
      {target && balance != null ? (
        <div className={styles.track} role="img" aria-label={Math.floor(progress * 100) + '% of emergency goal saved'}>
          {Array.from({ length: count }, (_, index) => (
            <span key={index} style={{ flex: 1, background: 'var(--track)' }}>
              <span style={{ width: Math.min(100, Math.max(0, (progress * count - index) * 100)) + '%', background: 'var(--accent)' }} />
            </span>
          ))}
        </div>
      ) : null}
      <Key rows={[[hasAccount ? 'Saved' : 'Available to set aside', balance], ['Savings goal', target], ...(monthly == null ? [] : [['Monthly plan', monthly]])]} />
    </Card>
  )
}

function Retirement({ plan, balance, planned, onOpen }) {
  if (!plan) return (
    <Card id="retirement" onOpen={onOpen} insight="Review your income and contributions to see your savings rate.">
      <Metric value={money(balance)} label="Recorded retirement balance" />
    </Card>
  )
  const { payrollCents, rothCents, matchCents, extraCents, plannedRate } = plan
  const total = plan.ownMonthlyCents + matchCents
  const rows = [
    ['401(k)', payrollCents, 'var(--accent)'],
    ['Employer match', matchCents, 'var(--mid)'],
    ['Roth IRA', rothCents, 'var(--roth)'],
    ['Other savings', extraCents, 'var(--extra)'],
  ].filter(([, value]) => value > 0)
  const target = RETIREMENT_GOAL_PERCENT
  const scale = Math.max(target, plannedRate)
  let position = 0
  const segments = rows.map(([label, cents, color]) => {
    const length = cents / total * plannedRate / scale * 100
    const offset = position
    position += length
    return <circle key={label} cx="50" cy="50" r="42" pathLength="100" stroke={color} strokeDasharray={length + ' 100'} strokeDashoffset={-offset} />
  })
  return (
    <Card id="retirement" onOpen={onOpen} insight={balance == null ? 'Add your retirement balance at your next check-in.' : money(balance) + ' in recorded retirement savings.'}>
      <div className={styles.retirement}>
        <Metric value={formatRetirementRate(plannedRate)} label={planned ? 'Planned share of gross pay' : 'Current share of gross pay'} />
        <div className={styles.ring}>
          <svg viewBox="0 0 100 100" fill="none" strokeWidth="11" aria-hidden="true">
            <circle cx="50" cy="50" r="42" stroke="var(--track)" />
            {segments}
          </svg>
          <span>{target}%<small>target</small></span>
        </div>
      </div>
      <Key rows={[['Monthly total', total], ...rows]} />
    </Card>
  )
}

function Projection({ saved, projected, target }) {
  const max = Math.max(target, projected)
  const y = value => 58 - 51 * value / max
  const points = 'M4 ' + y(saved) + ' L296 ' + y(projected)
  return (
    <svg className={styles.projection} viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
      {[7, 32, 58].map(height => <path key={height} d={'M4 ' + height + ' H296'} stroke="var(--track)" />)}
      <path d={points + ' L296 58 H4 Z'} fill="var(--tint)" />
      <path d={'M4 ' + y(saved) + ' L296 ' + y(target)} stroke="var(--mid)" strokeWidth="2" strokeDasharray="5 4" />
      <path d={points} stroke="var(--accent)" strokeWidth="2.4" />
      <circle cx="4" cy={y(saved)} r="3" fill="var(--accent)" />
      <circle cx="296" cy={y(target)} r="3" fill="var(--mid)" />
      <circle cx="296" cy={y(projected)} r="3.5" fill="var(--accent)" />
    </svg>
  )
}

function Investing({ goal, projection, onOpen }) {
  const { saved, target, projected, gap, monthlyCents } = projection
  const timeline = goalTimeLabel(goal)
  const reached = target && saved >= target
  if (monthlyCents == null) {
    const { monthlyTarget } = getGoalTimeline(goal)
    const note = !goal?.name ? 'Choose what you’re saving for to start tracking a goal.'
      : reached ? 'You’ve reached your goal.' : 'Choose your monthly deposit in your paycheck plan.'
    return (
      <Card id="investing" onOpen={onOpen} insight={note}>
        <Metric value={goal?.name ? money(saved) : 'No goal yet'} label={goal?.name && goal.name + ' · Saved so far'} />
        {goal?.name && <Key rows={[
          ['Target', target],
          ...(monthlyTarget > 0 && saved != null ? [['Monthly target', monthlyTarget * 100]] : []),
        ]} />}
      </Card>
    )
  }
  const plot = target && projected != null && !reached
  const note = !goal?.name ? 'Choose what you’re saving for to start tracking a goal.'
    : saved == null ? 'Enter your starting balance to see a projection.'
      : reached ? 'You’ve reached your goal.'
        : !plot ? 'Set a target and timeline to compare your monthly plan.'
          : gap ? money(gap) + ' more per month would close the gap.'
            : 'Planned deposits cover your goal on time.'
  return (
    <Card id="investing" onOpen={onOpen} insight={note}>
      <Metric value={goal?.name ? money(saved) : money(monthlyCents)}
        label={goal?.name ? goal.name + ' · Saved so far' : 'Planned each month for other goals'} />
      {plot ? (
        <>
          <Projection {...projection} />
          <Key rows={[['Projected in ' + timeline, projected, 'var(--accent)'], ['Target', target, 'var(--mid)']]} />
          <p className={styles.caption}>{money(monthlyCents)}/month, excluding returns</p>
        </>
      ) : goal?.name && <Key rows={[['Target', target], ['Monthly plan', monthlyCents]]} />}
    </Card>
  )
}

function Automation({ schedules, frequency, onOpen }) {
  const tasks = scheduleSummary(schedules)
  const manual = tasks.filter(task => task.needsAction).length
  const cadence = { weekly: 'weekly', biweekly: 'every two weeks', semimonthly: 'first / second paycheck' }[frequency] || 'monthly'
  return (
    <Card id="automation" onOpen={onOpen}>
      <p className={styles.scheduleTitle}>{!tasks.length ? 'No recurring contributions planned.'
        : manual ? manual + (manual === 1 ? ' item needs' : ' items need') + ' a manual step.' : 'All contributions marked automatic.'}</p>
      {tasks.map(task => (
        <div className={styles.schedule} key={task.id}>
          <span>{task.label}</span>
          <span>{task.payroll ? task.amount + '% of pay' : task.amounts.map(money).join(' / ') + ' ' + cadence}</span>
          <span data-manual={task.needsAction}>{task.status}</span>
        </div>
      ))}
    </Card>
  )
}

export default function SectionDashboards({ data, cashflow, retirementKnown, confirmedPlan, incomeNotice, schedules, onOpen }) {
  const metrics = planAnalytics(data, cashflow, confirmedPlan?.allocations, retirementKnown)
  const planned = Boolean(confirmedPlan)
  return (
    <nav aria-label="Section dashboards" className={styles.grid}>
      <Budget budget={metrics.budget} {...{ planned, incomeNotice, onOpen }} />
      <Emergency fund={metrics.emergency} hasAccount={data.hasEmergencyFund} onOpen={onOpen} />
      <Retirement plan={metrics.retirement} balance={data.retirementBalanceCents} planned={planned} onOpen={onOpen} />
      <Investing goal={data.investingGoals?.[0]} projection={metrics.goal} onOpen={onOpen} />
      {schedules && <Automation schedules={schedules} frequency={data.payFrequency} onOpen={onOpen} />}
    </nav>
  )
}
