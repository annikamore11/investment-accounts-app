'use client'

import { useLayoutEffect, useRef } from 'react'
import { ArrowRight, ChevronRight, X } from 'lucide-react'
import { calendarMonth, monthAfter } from '@/utils/accountSetup'
import { TOPIC_LABELS } from '@/utils/flightPlan'
import { GOAL_LOCATIONS, goalMonthLabel, goalTimeLabel } from '@/utils/goalAccount'
import { formatCents } from '@/utils/paycheckPlan'
import { emergencyAccountLabel } from './journey/sections/EmergencyFund/accountTypes'
import IncomeChangeNotice from './IncomeChangeNotice'
import RetirementProgress from './RetirementProgress'

function Row({ label, value, onEdit }) {
  const Tag = onEdit ? 'button' : 'div'
  return <Tag {...(onEdit && { type: 'button', onClick: onEdit })}
    className="flex min-h-13 w-full items-center gap-2 border-b border-chrome-border py-3 text-left text-sm last:border-0 enabled:hover:text-plan-action">
    <span className="flex-1 text-canvas-muted">{label}</span>
    <span className="max-w-[60%] text-right font-medium wrap-anywhere">{value}</span>
    {onEdit && <ChevronRight className="size-4 shrink-0 text-plan-action" aria-hidden="true" />}
  </Tag>
}

function Update({ onClick, children = 'Update my progress' }) {
  return <button type="button" className="plan-action mt-5 w-full" onClick={onClick}>
    {children} <ArrowRight className="size-4" aria-hidden="true" />
  </button>
}

function Balance({ saved, target, children }) {
  return <div className="mb-2 rounded-2xl bg-plan-highlight-surface p-5 text-plan-action">
    <p className="flex flex-wrap items-baseline gap-x-2">
      <strong className="font-display text-3xl font-normal tracking-tight wrap-anywhere">
        {saved == null ? 'No balance yet' : formatCents(saved)}
      </strong>
      {target > 0 && <span className="text-sm">{saved == null ? 'Goal ' : 'of '}{formatCents(target)}</span>}
    </p>
    {saved != null && target > 0 && <div className="mt-3 h-2 overflow-hidden rounded-full bg-plan-action/15" aria-hidden="true">
      <div className="h-full rounded-full bg-plan-action" style={{ width: Math.min(100, saved / target * 100) + '%' }} />
    </div>}
    {children && <p className="mt-3 text-sm">{children}</p>}
  </div>
}

function Budget({ flow, budget, planned, edit, notice, onAcknowledge }) {
  const { takeHome, living, debt, savings, buffer } = budget
  return <>
    <IncomeChangeNotice notice={notice} onAcknowledge={onAcknowledge} />
    <div className="my-4">
      <p className="text-sm text-canvas-muted">{buffer == null ? 'Monthly budget' : buffer < 0 ? 'Monthly gap'
        : planned ? 'Left after planned savings' : 'Available each month'}</p>
      {buffer != null && <p className="mt-1 font-display text-4xl">{formatCents(Math.abs(buffer))}</p>}
    </div>
    <p className="mb-1 text-sm text-canvas-muted">Choose a monthly amount to update it.</p>
    <Row label={flow.taxesWithheld === false ? 'After tax set-aside' : 'Take-home pay'}
      value={takeHome == null ? 'Add income' : formatCents(takeHome - (budget.extraIncome ?? 0))} onEdit={() => edit('Income')} />
    {budget.extraIncome > 0 && <Row label="Other regular income" value={formatCents(budget.extraIncome)} onEdit={() => edit('Income')} />}
    {budget.occasional > 0 && <Row label="Occasional expenses" value={formatCents(budget.occasional)} onEdit={() => edit('Monthly spending')} />}
    <Row label="Regular expenses" value={living == null ? 'Add expenses' : formatCents(living)} onEdit={() => edit('Monthly spending')} />
    <Row label="Debt minimums" value={debt == null ? 'Add details' : formatCents(debt)} onEdit={() => edit('Debt')} />
    {budget.leave > 0 && <Row label="Unpaid time off" value={formatCents(budget.leave)} onEdit={() => edit('Income')} />}
    {savings > 0 && <Row label={planned ? 'Planned savings' : 'Roth IRA from checking'} value={formatCents(savings)} />}
    <button type="button" className="guide-link mt-3" onClick={() => edit('Work and age')}>Update job and pay <ChevronRight className="size-4" /></button>
  </>
}

function MonthlyPlan({ monthly, estimate }) {
  if (monthly == null) return null
  return <>
    <Row label="Monthly plan" value={formatCents(monthly)} />
    {estimate && <Row label="Estimated finish" value={estimate} />}
  </>
}

const months = n => n > 0 && n < 0.1 ? '<0.1' : Math.floor(n * 10) / 10

function Emergency({ data, fund, edit }) {
  const { balance, target, covered, goalMonths, monthly, monthsLeft } = fund
  const type = data.existingEmergencyFundType
  const institution = data.existingEmergencyFundInstitution
  const account = type === 'money-market' ? 'Fidelity · SPAXX'
    : [institution, emergencyAccountLabel(type)].filter(Boolean).join(' · ')
  return <>
    <Balance saved={balance} target={target}>
      {covered != null && goalMonths != null && months(covered) + ' of ' + months(goalMonths) + (months(goalMonths) === 1 ? ' month' : ' months') + ' covered'}
    </Balance>
    <MonthlyPlan monthly={monthly} estimate={monthsLeft > 0 && goalMonthLabel(monthAfter(calendarMonth(), monthsLeft))} />
    <Row label="Account" value={data.hasEmergencyFund ? account || 'Edit details' : 'Choose account'} onEdit={() => edit('What you have now')} />
    {monthsLeft > 0 && <p className="mt-3 text-sm text-canvas-muted">Assumes you make each planned deposit. Interest isn’t included.</p>}
    <Update onClick={() => edit('Your goal')} />
  </>
}

function Retirement({ data, plan, planned, edit }) {
  return <>
    {plan && <div className="rounded-2xl bg-plan-highlight-surface p-5 pb-1 text-plan-action [--accent:var(--plan-action)] [--mid:color-mix(in_srgb,var(--plan-action)_45%,transparent)] [--track:color-mix(in_srgb,var(--plan-action)_12%,transparent)]">
      <RetirementProgress plan={plan} planned={planned} />
    </div>}
    <Row label="Balance" value={data.retirementBalanceCents == null ? 'Not recorded' : formatCents(data.retirementBalanceCents)} />
    {planned && plan && <Row label="Monthly plan" value={formatCents(plan.ownMonthlyCents + plan.matchCents)} />}
    {data.hasEmployer401k && <Row label="401(k)" value={data.retirement401kInstitution || 'Edit contributions'} onEdit={() => edit('401(k) details')} />}
    <Row label="Roth IRA" value={data.contributesToOtherRetirementAccount ? data.rothIraInstitution || 'Edit contributions' : 'Add details'}
      onEdit={() => edit('Other retirement savings')} />
    <Update onClick={() => edit('Retirement savings')} />
  </>
}

function Goal({ data, projection, pace, edit }) {
  const goal = data.investingGoals?.[0]
  const setup = data.goalAccountSetup
  const location = GOAL_LOCATIONS.find(item => item.value === setup?.location)?.label
  const { saved, target, monthlyCents } = projection
  if (!goal?.name) return <>
    <p className="text-canvas-muted">Choose what you’re saving for, how much you need and when you’d like to get there.</p>
    <Update onClick={() => edit('Your goal')}>Add a goal</Update>
  </>
  const date = goalTimeLabel(goal)
  return <>
    <Balance saved={saved} target={target}>{date && 'Target · ' + date}</Balance>
    <MonthlyPlan monthly={monthlyCents} estimate={pace?.estimate} />
    <Row label="Account" value={setup?.status === 'ready' ? location || 'Edit details' : 'Edit account choice'} onEdit={() => edit('Goal account')} />
    {pace && <div className="mt-3 space-y-1 text-sm text-canvas-muted">
      <p className="font-semibold text-canvas-heading">{pace.target && 'With your plan · '}{pace.label}</p>
      {(pace.behind || !pace.target) && <p>{pace.detail}</p>}
      {pace.estimate && <p>Estimate excludes interest and investment returns.</p>}
      {pace.balanceNote && <p>{pace.balanceNote}</p>}
      {pace.marketNote && <p>{pace.marketNote}</p>}
    </div>}
    <Update onClick={() => edit('Your goal')} />
  </>
}

export default function SectionDetails({ id, data, metrics, planned, flow, pace, notice, onAcknowledge, onEdit, onClose }) {
  const dialog = useRef(null)
  useLayoutEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  const edit = step => onEdit(id, step)
  const title = id === 'investing' ? data.investingGoals?.[0]?.name || TOPIC_LABELS.investing : TOPIC_LABELS[id]
  return <dialog ref={dialog} aria-labelledby="detail-title" onCancel={onClose}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}
    className="action-plan plan-type m-auto max-h-[90dvh] w-[min(94vw,30rem)] overflow-y-auto overscroll-contain rounded-3xl bg-chrome-panel p-0 text-canvas-heading backdrop:bg-black/40">
    <div className="px-5 pb-6 tabular-nums sm:px-7">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-chrome-panel py-4">
        <h2 id="detail-title" className="font-display text-2xl wrap-anywhere sm:text-3xl">{title}</h2>
        <button type="button" aria-label="Close details" onClick={onClose} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-chrome-hover">
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      {id === 'budget' && <Budget budget={metrics.budget} {...{ flow, planned, edit, notice, onAcknowledge }} />}
      {id === 'emergencyFund' && <Emergency fund={metrics.emergency} {...{ data, edit }} />}
      {id === 'retirement' && <Retirement plan={metrics.retirement} {...{ data, planned, edit }} />}
      {id === 'investing' && <Goal projection={metrics.goal} {...{ data, pace, edit }} />}
    </div>
  </dialog>
}
