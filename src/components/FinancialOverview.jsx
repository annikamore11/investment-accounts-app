import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, Wallet } from 'lucide-react'
import { formatRetirementRate } from '@/utils/retirementMath'
import { formatCents } from '@/utils/paycheckPlan'
import HeroBackdrop from './HeroBackdrop'

const money = cents => cents == null ? 'Not entered' : formatCents(cents)

export function CurrentStepHero({ eyebrow, status, title, detail, action, onStart, onViewPlan, completed = false, navigation, children }) {
  return (
    <section aria-labelledby="next-step-title" className="action-plan relative isolate mb-8 overflow-hidden rounded-[18px] p-6 text-white @xl:p-11">
      <HeroBackdrop fullHeight section={!completed} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-white/85">
        <span>{eyebrow}</span>
        {navigation}
        {status && <span className="inline-flex items-center gap-1.5" role="status">
          <Check className="size-4" aria-hidden="true" /> {status}
        </span>}
      </div>
      <div aria-live={navigation ? 'polite' : undefined} aria-atomic={navigation ? true : undefined}>
        <div key={navigation ? title : undefined} className={navigation ? 'motion-safe:animate-[fadeIn_200ms_ease-out]' : undefined}>
          <h1 id="next-step-title" className="mt-6 max-w-[13em] font-display text-[clamp(1.9rem,8.15cqw,3rem)] leading-[1.16] font-normal text-balance wrap-anywhere">{title}</h1>
          {children}
          <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-white/90 @xl:text-[17px]">{detail}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="inline-flex min-h-12 items-center gap-4 rounded-full bg-white px-5 py-2 text-[15px] font-semibold text-[color:var(--navy)] hover:bg-[#eaf0ff] focus-visible:outline-white!" onClick={onStart}>
          {action} <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </button>
        {onViewPlan && <button type="button" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline focus-visible:outline-white!" onClick={onViewPlan}>
          Full action plan <ChevronRight className="size-4" aria-hidden="true" />
        </button>}
      </div>
    </section>
  )
}

export default function FinancialOverview({ budget, planned, typical, report, cashflow, notice, onOpen, onShowUpdates }) {
  const { takeHome, living, debt, savings, buffer } = budget
  const tax = report?.items.find(item => item.id === 'tax')
  const taxAmount = cents => money(cents) + (cashflow.gross > 0 ? ' (' + formatRetirementRate(cents / cashflow.gross) + ')' : '')
  const incomplete = buffer == null
  const label = incomplete ? 'Monthly budget'
    : buffer < 0 ? typical ? 'Monthly gap' : 'Gap this month'
      : planned ? 'Left after planned savings' : buffer === 0 ? 'Left this month' : 'Available each month'
  const costs = [
    ['Regular expenses', living, '#489a79'],
    ['Debt minimums', debt, '#bf8753'],
    ...(budget.occasional ? [['Occasional expenses', budget.occasional, '#bd824d']] : []),
    ...(budget.leave ? [['Unpaid time off', budget.leave, '#9076af']] : []),
    ...(savings ? [[planned ? 'Planned savings' : 'Roth IRA from checking', savings, '#5789bf']] : []),
  ]
  const track = !incomplete && buffer >= 0 && takeHome > 0
  return <>
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-4">
      <h2 className="font-display text-2xl font-normal text-canvas-heading @xl:text-3xl">Your finances</h2>
      {onShowUpdates
        ? <button type="button" className="guide-link" onClick={onShowUpdates}>
            What’s changed? <ChevronDown className="size-4" aria-hidden="true" />
          </button>
        : <button type="button" className="guide-link" onClick={() => onOpen('answers')}>
            Update my snapshot <ChevronRight className="size-4" aria-hidden="true" />
          </button>}
    </header>
    <article data-section="budget" aria-label="Monthly overview" className="relative isolate overflow-hidden rounded-[18px] border border-chrome-border bg-chrome-panel p-5 @xl:p-7">
      <div className="grid items-center gap-5 @xl:grid-cols-2 @xl:gap-10">
        <div className="min-w-0">
          <h3>
            <button type="button" aria-haspopup="dialog" className="dashboard-link flex items-center gap-2 text-sm font-semibold text-canvas-heading after:absolute after:inset-0 hover:underline" onClick={() => onOpen('budget', notice ? 'pay' : undefined)}>
              <Wallet size={17} aria-hidden="true" /> Budget &amp; Income <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </h3>
          <p className="mt-4 font-display text-[clamp(2.1rem,5.5cqw,2.8rem)] leading-none tracking-tight wrap-anywhere">{incomplete ? 'Incomplete' : money(Math.abs(buffer))}</p>
          <p className="mt-2 text-[15px] text-canvas-muted">{label}</p>
          {track && <div className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {[...costs, ['Left over', buffer, 'var(--chrome-border)']].map(([name, amount, color]) =>
              amount > 0 && <span key={name} style={{ flex: amount, background: color }} />)}
          </div>}
        </div>
        <dl className="min-w-0 space-y-3 text-sm tabular-nums @xl:text-[15px]">
          <div className="flex flex-wrap justify-between gap-x-2 border-b border-chrome-border pb-3 font-semibold">
            <dt>{tax ? 'After planned tax set-aside' : 'Monthly take-home'}</dt><dd>{money(takeHome == null ? null : takeHome - (budget.extraIncome ?? 0))}</dd>
          </div>
          {budget.extraIncome > 0 && <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
            <dt>Other regular income</dt><dd>{money(budget.extraIncome)}</dd>
          </div>}
          {costs.map(([name, amount, color]) => <div key={name} className="flex flex-wrap justify-between gap-x-2">
            <dt className="flex items-center gap-2 text-canvas-muted">
              {track && <span className="size-2.5 rounded-sm" style={{ background: color }} />}{name}
            </dt>
            <dd className="font-medium">{money(amount > 0 ? -amount : amount)}</dd>
          </div>)}
        </dl>
      </div>
      {tax && <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-chrome-border pt-4 text-sm">
        <strong>Monthly tax set-aside</strong>
        <span>Current · {report.taxReported ? taxAmount(tax.current) : 'Not reported'}</span>
        <span>Planned · {taxAmount(tax.amount)}</span>
      </div>}
      {notice && <button type="button" aria-haspopup="dialog" onClick={() => onOpen('budget', 'pay')} className="relative mt-5 flex w-full items-center justify-between rounded-lg bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-950">
        Review budget changes <ChevronRight className="size-4" aria-hidden="true" />
      </button>}
    </article>
  </>
}
