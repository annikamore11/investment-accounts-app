'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronRight } from 'lucide-react'
import { SectionProgress } from './GuidedHome'
import { PlanUpdateContext } from './PlanUpdateActions'
import PaycheckPlan, { PaycheckTransferSchedule } from './PaycheckPlan'
import FidelitySetup from './FidelitySetup'
import InvestmentJourney from './InvestmentJourney'
import PlanStatus, { PlanStatusLink } from './PlanStatus'
import ScheduleGuide from './ScheduleGuide'

export function ActionChecklist({ plan, onOpen, recent }) {
  return (
    <section className="action-checklist mb-7" aria-labelledby="action-heading">
      <div className="setup-count"><span>Your action plan</span><span>{plan.steps.filter(s => s.done).length} of 4 complete</span></div>
      <h1 id="action-heading">{plan.completed ? 'Completed steps' : 'Let’s put your plan into action.'}</h1>
      {plan.steps.some(s => s.changed) && <p className="mb-3 text-canvas-muted" role="status">Your plan changed. Review the highlighted steps and update any affected transfers at your provider.</p>}
      <ol className="setup-list" aria-label="Action plan steps">
        {plan.steps.map((step, i) => {
          const active = i === plan.current
          const Row = active || step.done ? 'button' : 'div'
          return (
            <li key={step.id}>
              <Row className="setup-row" data-done={step.done} aria-current={active ? 'step' : undefined}
                {...(Row === 'button' ? { type: 'button', onClick: () => onOpen(step.id) } : {})}>
                <SectionProgress item={step} number={i + 1} recent={recent === step.id} />
                <span className="setup-label">
                  {step.label}
                  {step.done && <span className="sr-only"> complete. Review</span>}
                  {active && <span className="setup-description">{step.detail}</span>}
                </span>
                {active && <span className="setup-start">{step.changed ? 'Review' : step.progress ? 'Continue' : 'Start'} <ArrowRight className="size-4" aria-hidden="true" /></span>}
                {step.done && <ChevronRight aria-hidden="true" className="size-4" />}
              </Row>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

// Keep the selected account stable while its answers update. A fresh visit
// resumes at the first unfinished account, including any that changed.
function AccountSteps({ items, children, onFinish }) {
  const [selected, setSelected] = useState(() => (items.find(i => !i.done) ?? items[0])?.id)
  const current = items.find(i => i.id === selected) ?? items[0]
  const heading = useRef(null)
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'nearest' })
  }, [current?.id])
  if (!current) return null
  const index = items.indexOf(current)
  const next = items.slice(index + 1).find(item => !item.done)
    ?? items.slice(0, index).find(item => !item.done)
    ?? (items.every(item => item.done) ? items[index + 1] : null)
  return <>
    <nav className="guide-steps account-steps" aria-label="Accounts in this step" ref={heading} tabIndex={-1}>
      <ol>
        {items.map(item => (
          <li key={item.id} data-status={item === current ? 'current' : item.done ? 'complete' : 'upcoming'}>
            <button type="button" aria-current={item === current ? 'step' : undefined}
              disabled={item === current} onClick={() => setSelected(item.id)}>
              {item.done && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--navy)] text-white">
                <Check className="size-3.5" aria-label="Reviewed" />
              </span>}
              <span className="wrap-anywhere">{item.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
    <div key={current.id} className="space-y-4">
      {children(current, () => next ? setSelected(next.id) : onFinish(), !!next)}
    </div>
  </>
}

export default function ActionPlan({ plan, report, step, journeyData, cashflow, retirementKnown, confirmedPlan, budget, onUpdate, onOpen, onExit, onFinish, onTopic, onEdit }) {
  const index = plan.steps.findIndex(s => s.id === step)
  const item = plan.steps[index]
  const helpFirst = cashflow.status !== 'surplus' || !cashflow.hasDebtInfo
  if (step === 'implementation' && !helpFirst) {
    return <PlanStatus report={report} data={journeyData} {...{ cashflow, onUpdate, onExit }} />
  }
  if (!item) return (
    <div className="action-plan action-overview plan-type space-y-5">
      <button type="button" className="guide-link" onClick={onExit}><ArrowLeft className="size-4" /> Back to dashboard</button>
      {helpFirst && <p>Your monthly budget comes first. You can still review the steps you’ve already set up.</p>}
      {helpFirst ? <details className="plan-surface">
        <summary className="cursor-pointer font-semibold text-plan-action">Your savings and investment steps</summary>
        <p className="my-4 text-sm text-canvas-muted">Come back to these when you’re ready. Existing transfers and payroll contributions continue.</p>
        <ActionChecklist plan={plan} onOpen={onOpen} />
      </details> : <ActionChecklist plan={plan} onOpen={onOpen} />}
      {plan.completed && !helpFirst && <PlanStatusLink report={report} onOpen={onOpen} />}
      <button type="button" className="guide-link" onClick={() => onTopic('answers')}>Update my financial snapshot <ArrowRight className="size-4" /></button>
    </div>
  )
  const shared = { journeyData, confirmedPlan, onUpdate, onTopic }
  return (
    <div className="action-plan plan-type mx-auto max-w-3xl space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="guide-link" onClick={() => onOpen(null)}><ArrowLeft className="size-4" /> Action plan</button>
        <span className="text-sm text-canvas-muted">Step {index + 1} of 4</span>
      </div>
      <header className="action-title">
        <h1 className="font-display">{item.label}</h1>
        <p className="text-canvas-muted">{item.detail}</p>
      </header>
      {step === 'paycheck' && <PlanUpdateContext.Provider value={{ state: budget, onEdit: i => onEdit('budget', i) }}>
        <PaycheckPlan {...{ journeyData, cashflow, retirementKnown, onUpdate, onFinish }} onOpenRetirement={() => onTopic('retirement')} />
      </PlanUpdateContext.Provider>}
      {step === 'accounts' && (item.done
        ? <button type="button" className="plan-action" onClick={onFinish}>Back to dashboard <ArrowRight className="size-4" /></button>
        : <FidelitySetup embedded journeyData={journeyData} onUpdate={onUpdate} onDone={onExit} />)}
      {step === 'investments' && !plan.accounts.length && <p>There are no accounts to review yet. You can add one in your financial snapshot.</p>}
      {step === 'automation' && !plan.schedules.length && <p>Your plan has no recurring contributions to schedule. Revisit your paycheck plan when you’re ready to set money aside.</p>}
      {step === 'investments' && plan.accounts.length > 0 && (
        <AccountSteps items={plan.accounts} onFinish={onFinish}>
          {(account, next, more) => <InvestmentJourney {...shared} {...{ account, next, more, onExit }} />}
        </AccountSteps>
      )}
      {step === 'automation' && plan.schedules.length > 0 && (
        <details className="rounded-xl border border-chrome-border px-4 py-2">
          <summary className="cursor-pointer py-2 font-medium text-plan-action">See my full paycheck schedule</summary>
          <PaycheckTransferSchedule cashflow={cashflow} allocations={confirmedPlan.allocations} firstShare={confirmedPlan.firstShare}
            frequency={journeyData.payFrequency} goalName={journeyData.investingGoals?.[0]?.name} />
        </details>
      )}
      {step === 'automation' && <AccountSteps items={plan.schedules} onFinish={onFinish}>
        {(task, next, more) => <ScheduleGuide {...shared} {...{ task, next, more, cashflow }} />}
      </AccountSteps>}
      {step !== 'accounts' && <button type="button" className="guide-link" onClick={onExit}>Back to dashboard</button>}
    </div>
  )
}
