import { ChevronRight, ChartNoAxesCombined, PiggyBank, ShieldCheck } from 'lucide-react'
import { TOPIC_LABELS } from '@/utils/flightPlan'
import { formatCents } from '@/utils/paycheckPlan'
import { formatRetirementRate, RETIREMENT_GOAL_PERCENT } from '@/utils/retirementMath'
import styles from './SectionDashboards.module.css'

function Card({ id, icon: Icon, value, label, progress, note, onOpen }) {
  return (
    <article data-section={id} className={styles.card}>
      <h3>
        <button type="button" aria-haspopup="dialog" onClick={() => onOpen(id)} className="dashboard-link" data-section={id}>
          <span className={styles.icon}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
          {TOPIC_LABELS[id]}
          <ChevronRight size={18} aria-hidden="true" className="ml-auto" />
        </button>
      </h3>
      <div className={styles.body}>
        <p className={styles.metric}><strong>{value}</strong>{label}</p>
        {progress != null && <div className={styles.track} aria-hidden="true">
          <span style={{ width: Math.min(100, progress * 100) + '%' }} />
        </div>}
        <p className="text-sm">{note}</p>
      </div>
    </article>
  )
}

const progress = (saved, target) => saved != null && target > 0 ? saved / target : null
const savedLabel = cents => cents == null ? 'Add balance' : formatCents(cents)

export default function SectionDashboards({ data, metrics, planned, onOpen }) {
  const { emergency, retirement, goal } = metrics
  const name = data.investingGoals?.[0]?.name
  const coverage = emergency.covered == null ? null : Math.floor(emergency.covered * 10) / 10
  return (
    <section aria-label="Savings and investment summaries" className={styles.grid}>
      <Card id="emergencyFund" icon={ShieldCheck} onOpen={onOpen}
        value={savedLabel(emergency.balance)}
        label={emergency.target ? 'of ' + formatCents(emergency.target) + ' goal' : 'Emergency savings'}
        progress={progress(emergency.balance, emergency.target)}
        note={coverage == null ? 'View savings details' : (coverage === 0 && emergency.covered > 0 ? '<0.1' : coverage) +
          (coverage === 1 ? ' month' : ' months') + ' covered'} />
      <Card id="retirement" icon={PiggyBank} onOpen={onOpen}
        value={retirement ? formatRetirementRate(retirement.currentRate) : savedLabel(data.retirementBalanceCents)}
        label={retirement ? 'Current savings rate' : 'Retirement savings'}
        progress={retirement && retirement.currentRate / RETIREMENT_GOAL_PERCENT}
        note={(planned && retirement ? 'Planned ' + formatRetirementRate(retirement.plannedRate) + ' · ' : '') +
          'Goal ' + formatRetirementRate(RETIREMENT_GOAL_PERCENT)} />
      <Card id="investing" icon={ChartNoAxesCombined} onOpen={onOpen}
        value={name ? savedLabel(goal.saved) : 'Add a goal'} label={name || 'What are you saving for?'}
        progress={progress(goal.saved, goal.target)}
        note={goal.target ? 'Goal ' + formatCents(goal.target) : 'Set a target and timeline'} />
    </section>
  )
}
