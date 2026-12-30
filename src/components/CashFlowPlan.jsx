'use client'

import CheckingCushion from './CheckingCushion'
import { useState } from 'react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { formatCents } from '@/utils/paycheckPlan'
import { budgetPatterns, getBudgetMilestone } from '@/utils/planMilestone'
import { monthlyBudget } from '@/utils/planAnalytics'
import FinancialOverview, { CurrentStepHero } from './FinancialOverview'
import OptionGrid from './ui/OptionGrid'
import HeroBackdrop from './HeroBackdrop'
import { MonthlyBudgetSummary } from './GuidedSummary'
import SectionDetails from './SectionDetails'
import IncomeChangeNotice from './IncomeChangeNotice'

const money = dollars => formatCents(Math.round(dollars * 100))

function reserveSummary(flow) {
  if (flow.status === 'unknown' || flow.availableCents > 0) return null
  if (flow.occasionalCents) {
    const reserves = flow.occasionalCents + (flow.leave?.monthlyCents ?? 0)
    const before = flow.availableCents + reserves
    const purpose = flow.leave ? 'occasional expenses and unpaid time off' : 'occasional expenses'
    const result = flow.availableCents < 0 ? 'a monthly gap of ' + formatCents(-flow.availableCents) : 'nothing left over'
    if (before < 0) return 'You have ' + result + ', including ' + formatCents(reserves) + ' set aside for ' + purpose + '.'
    return 'You have ' + formatCents(before) + ' left each month. Setting aside ' + formatCents(reserves) + ' for ' + purpose + ' leaves ' + result + '.'
  }
  if (!flow.leave) return null
  const before = flow.availableCents + flow.leave.monthlyCents
  const reserve = formatCents(flow.leave.monthlyCents)
  if (before < 0) return 'Your monthly gap of ' + formatCents(-flow.availableCents) + ' includes ' + reserve + ' planned for unpaid time off.'
  return 'You have ' + formatCents(before) + ' left each month before your ' + reserve + ' time off reserve. ' +
    (flow.availableCents < 0 ? 'That leaves a gap of ' + formatCents(-flow.availableCents) + '.' : 'The reserve uses the full amount.')
}

export function BudgetPatternQuestion({ flow, pattern, backButton, onSave, submitLabel = 'View my action plan' }) {
  const [answer, setAnswer] = useState(budgetPatterns.find(item => item.value === pattern)?.value)
  const question = 'Is this a typical month for you?'
  return <div className="guide-columns">
    <div className="space-y-5">
      <h2 className="guide-title">Let’s get you back on track.</h2>
      <p className="leading-relaxed text-canvas-muted">{reserveSummary(flow) ?? (flow.status === 'shortfall'
        ? 'Based on your answers, your monthly costs are ' + formatCents(-flow.availableCents) + ' higher than your take-home pay.'
        : 'Based on your answers, your monthly costs use all of your take-home pay.')}</p>
      <div>
        <p className="mb-3 font-semibold text-canvas-heading">{question}</p>
        <OptionGrid options={budgetPatterns} columns={1} groupLabel={question} selectedValue={answer} onChange={setAnswer}
          className="[&_label]:justify-start! [&_label]:text-left!" />
      </div>
      <div className="guide-actions">
        {backButton}
        <button type="button" className="plan-action disabled:opacity-45" disabled={!answer} onClick={() => onSave(answer)}>
          {submitLabel} <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div className="@max-[44rem]:hidden"><MonthlyBudgetSummary flow={flow} /></div>
  </div>
}

function BudgetReview({ flow, onEdit, onOpen, notice, onAcknowledge }) {
  const rows = [
    ['Income', 'Take-home pay', flow.hasIncome && money(flow.net)],
    ...(flow.extraIncomeCents ? [['Income', 'Other regular income', formatCents(flow.extraIncomeCents)]] : []),
    ...(flow.occasionalCents ? [['Monthly spending', 'Occasional expenses', formatCents(flow.occasionalCents)]] : []),
    ['Monthly spending', 'Regular expenses', flow.hasSpending && money(flow.expenses)],
    ['Debt', 'Debt minimums', flow.hasDebtInfo && money(flow.debtMinPayments)],
    ...(flow.leave ? [['Income', 'Unpaid time off', formatCents(flow.leave.monthlyCents)]] : []),
  ]
  const known = flow.status !== 'unknown' && flow.hasDebtInfo
  return <div className="guided-plan action-plan plan-type mx-auto max-w-[56rem] space-y-6 pb-10">
    <header className="guide-header">
      <h1 className="text-sm font-semibold text-plan-action">Your financial snapshot</h1>
    </header>
    <IncomeChangeNotice notice={notice} onAcknowledge={onAcknowledge} />
    <div className="guide-columns">
      <div className="space-y-5">
        <h2 className="guide-title">{known ? 'What’s changed?' : 'Fill in the missing numbers.'}</h2>
        <p className="leading-relaxed text-canvas-muted">{known
          ? 'Choose just the amount that changed. Use a typical month for spending and include ongoing debt payments separately.'
          : 'Use your regular take-home pay, everyday expenses and monthly debt payments. Choose a row to add or update an amount.'}</p>
        <div className="divide-y divide-chrome-border rounded-2xl border border-chrome-border bg-chrome-panel px-4">
          {rows.map(([step, label, amount]) => (
            <button key={label} type="button" className="flex min-h-14 w-full items-center gap-2 py-3 text-left text-sm hover:text-plan-action"
              onClick={() => onEdit('budget', step)}>
              <span className="flex-1">{label}</span>
              <span className="font-semibold text-plan-action tabular-nums">{amount || 'Add details'}</span>
              <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
        <button type="button" className="guide-link" onClick={() => onEdit('budget', 'Work and age')}>New job? Update work and pay <ChevronRight className="size-4" aria-hidden="true" /></button>
        {(flow.deductions > 0 || flow.iraMonthly > 0) && <details className="text-sm text-plan-action">
          <summary className="cursor-pointer font-semibold">Edit deductions already counted</summary>
          {flow.deductions > 0 && <button type="button" className="guide-link block" onClick={() => onEdit('retirement', '401(k) details')}>
            In take-home pay · 401(k) {money(flow.deductions)}
          </button>}
          {flow.iraMonthly > 0 && <button type="button" className="guide-link block" onClick={() => onEdit('retirement', 'Other retirement savings')}>
            From checking · Roth IRA {money(flow.iraMonthly)}
          </button>}
        </details>}
        {known && <div className="guide-actions">
          <button type="button" className="plan-action" onClick={() => onOpen('actions')}>View my action plan <ArrowRight className="size-4" /></button>
        </div>}
      </div>
      <MonthlyBudgetSummary flow={flow} />
    </div>
  </div>
}

function budgetStep(missing, pattern) {
  if (missing) return {
    title: 'Finish your monthly budget.',
    detail: 'Fill in the missing amounts to see how your take-home pay compares with your regular costs.',
  }
  if (!pattern) return {
    title: 'Was this a typical month?',
    detail: 'One quick question helps us tell whether a big purchase or your usual expenses put pressure on your budget.',
  }
  if (pattern.value === 'one-time') return {
    title: 'Check your usual monthly costs.',
    detail: 'A big purchase can make one month look expensive. See what your budget looks like without that extra cost.',
  }
  if (pattern.value === 'unsure') return {
    title: 'Find your regular expenses.',
    detail: 'Compare two months to see which costs you can expect again.',
  }
  return {
    title: pattern.milestone,
    detail: 'Start with one change to your regular expenses or take-home pay.',
  }
}

export default function CashFlowPlan({ data, flow, view, onOpen, onEdit, onUpdate, notice, onAcknowledge, onExisting, showBudget, onCloseBudget, children }) {
  const snapshot = view === 'answers'
  const pattern = getBudgetMilestone(flow, data.budgetPattern)
  const missing = flow.status === 'unknown' || !flow.hasDebtInfo
  if (!view) {
    const budget = monthlyBudget(flow)
    return <div className="plan-type @container mx-auto mt-4 mb-10 max-w-[51rem] text-canvas-heading sm:mt-8">
      <CurrentStepHero eyebrow="Your next step" {...budgetStep(missing, pattern)}
        action={missing ? 'Complete my snapshot' : pattern ? 'View my action plan' : 'Answer one question'}
        onStart={() => onOpen(missing ? 'answers' : 'actions')} />
      <FinancialOverview budget={budget} typical={pattern?.value === 'typical'}
        notice={notice} onOpen={onOpen} />
      {showBudget && <SectionDetails id="budget" metrics={{ budget }} {...{ flow, notice, onAcknowledge, onEdit }} onClose={onCloseBudget} />}
    </div>
  }
  if (snapshot) {
    return <>
      <BudgetReview {...{ flow, onEdit, onOpen, notice, onAcknowledge }} />
      <section className="plan-type mx-auto max-w-[56rem]">
        <h2 className="text-xl font-semibold text-canvas-heading">Other snapshot sections</h2>
        {children}
      </section>
    </>
  }
  if (missing) {
    return <section className="plan-type action-plan mx-auto max-w-[48rem] space-y-4">
      <p className="text-sm font-semibold text-plan-action">Your action plan</p>
      <h1 className="font-display text-3xl text-canvas-heading">Complete your monthly budget.</h1>
      <p className="text-canvas-muted">Add the missing amounts in your snapshot so we can compare your take-home pay with your regular costs.</p>
      <button type="button" className="plan-action" onClick={() => onOpen('answers')}>Complete my snapshot <ArrowRight className="size-4" /></button>
    </section>
  }
  if (!pattern || view === 'pattern') {
    return <div className="guided-plan action-plan plan-type mx-auto max-w-[56rem] pb-10">
      <header className="guide-header"><h1 className="text-sm font-semibold text-plan-action">Budget &amp; Income</h1></header>
      <BudgetPatternQuestion flow={flow} pattern={pattern?.value}
        backButton={pattern && <button type="button" className="guide-link" onClick={() => onOpen('actions')}>Cancel</button>}
        onSave={budgetPattern => {
          onUpdate({ budgetPattern, guidedPlan: null })
          onOpen('actions')
        }} />
    </div>
  }

  return <div className="plan-type action-plan mx-auto max-w-[48rem] space-y-6 pb-10">
    <section aria-labelledby="budget-plan">
      <p className="mb-3 text-sm font-semibold text-plan-action">Your action plan</p>
      <h1 id="budget-plan" className="font-display text-3xl font-normal text-balance text-canvas-heading sm:text-4xl">{pattern.title}</h1>
      {(flow.leave || flow.occasionalCents > 0) && <p className="mt-3 text-canvas-muted">{reserveSummary(flow)}</p>}
      <p className="mt-3 text-canvas-muted">{pattern.value === 'typical'
        ? flow.leave || flow.occasionalCents ? 'Review your monthly spending and the amounts you’re setting aside to see what can change.' : flow.availableCents < 0 ? 'You said most months look like this. Your regular costs exceed your take-home pay by ' + formatCents(-flow.availableCents) + '.' : 'Your regular costs use all your take-home pay most months.'
        : pattern.value === 'one-time' ? 'You mentioned an unusually large expense. Check how much of it will still affect next month’s bills.'
          : 'You’re unsure whether this month was typical. A look at last month’s purchases can help.'}</p>
      <ol className="mt-5 space-y-4">
        {pattern.steps.map((step, index) => <li key={step} className="flex items-start gap-3 text-[15px] leading-relaxed text-canvas-text">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-plan-highlight-surface text-sm font-semibold text-plan-action" aria-hidden="true">{index + 1}</span>
          {step}
        </li>)}
      </ol>
    </section>
    <CheckingCushion saved={data.checkingCushionCents} onSave={checkingCushionCents => onUpdate({ checkingCushionCents })} />
    <section className="relative isolate overflow-hidden rounded-[18px] p-6 text-white sm:p-8">
      <HeroBackdrop fullHeight section />
      <p className="text-sm font-semibold text-[#d2dfff]">Your next milestone</p>
      <h2 className="mt-3 font-display text-2xl font-normal text-balance sm:text-3xl">{pattern.milestone}</h2>
      <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-white/90">{pattern.detail}</p>
      <button type="button" className="mt-5 inline-flex min-h-12 items-center gap-3 rounded-full bg-white px-5 py-2 text-sm font-semibold text-[color:var(--navy)] sm:text-base" onClick={() => onOpen('answers')}>
        Update my financial snapshot <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
      </button>
    </section>
    {notice && <button type="button" className="flex w-full items-center justify-between rounded-xl bg-amber-100 p-4 text-sm font-semibold text-amber-950" onClick={() => onOpen('budget')}>
      Review budget changes <ChevronRight className="size-4" aria-hidden="true" />
    </button>}
    <div className="flex flex-wrap justify-between gap-3">
      <button type="button" className="guide-link" onClick={() => onOpen('actions', 'pattern')}>Change my answer</button>
      {onExisting && <button type="button" className="guide-link" onClick={onExisting}>Review my existing plan <ChevronRight className="size-4" /></button>}
    </div>
  </div>
}
