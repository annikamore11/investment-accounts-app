'use client'

import { useLayoutEffect, useRef } from 'react'
import { ArrowRight, Check, ChevronRight } from 'lucide-react'
import { getTotalExpenses } from '@/utils/budgetMath'
import { formatCents } from '@/utils/paycheckPlan'
import { getFocusLabel } from '@/utils/planFocus'

const dollars = amount => formatCents(Math.round(Number(amount) * 100))

const descriptions = {
  budget: 'Your spending, debt and take-home pay',
  emergencyFund: 'A cushion for unexpected costs',
  retirement: 'Your accounts and contributions',
  investing: 'A goal, a timeline and a way to save',
  priorities: 'Where you want to focus first',
}

export function SectionProgress({ item, number, recent }) {
  if (item.done) return (
    <span className={recent ? 'setup-number just-finished' : 'setup-number'} aria-hidden="true">
      <Check strokeWidth={3} />
    </span>
  )
  return (
    <span className="setup-number" role="progressbar" aria-label={item.label} aria-valuenow={item.progress}>
      <svg className="setup-ring" viewBox="0 0 40 40" fill="none" strokeWidth="3" aria-hidden="true">
        <circle cx="20" cy="20" r="18" stroke="currentColor" opacity=".28" />
        {item.progress > 0 && (
          <circle cx="20" cy="20" r="18" pathLength="100" stroke="var(--ring-fill)"
            strokeLinecap="round" strokeDasharray="100" strokeDashoffset={100 - item.progress} />
        )}
      </svg>
      {item.progress > 0 ? <span className="setup-percent">{item.progress}%</span> : number}
    </span>
  )
}

function recap(item, data) {
  if (item.revisit) return `${item.revisit} ${item.revisit === 1 ? 'answer' : 'answers'} to revisit`
  switch (item.id) {
    case 'budget': return `${dollars(getTotalExpenses(data))} in monthly expenses`
    case 'emergencyFund': return `${dollars(data.emergencyFundGoal)} savings goal`
    case 'retirement': return data.retirementBalanceCents == null ? 'Accounts reviewed' : `${formatCents(data.retirementBalanceCents)} saved`
    case 'investing': return data.investingGoals?.[0]?.name || 'No goal yet'
    case 'priorities': return getFocusLabel(data.planFocus, data.investingGoals?.[0]?.name)
  }
}

export default function GuidedHome({ items, data, completed, onOpen, onDashboard }) {
  const current = items.find(item => !item.done)
  const started = items.some(item => item.started || item.done)
  const title = !current ? 'Review your answers' : started ? 'Your snapshot is taking shape.' : 'Get your personalized financial plan.'
  const detail = !current ? 'Choose a section to update your answers. Your dashboard reflects any changes you make.' : started
    ? 'Your completed steps are saved. Finish the remaining questions to see your financial score and a plan built around your goals.'
    : 'Answer a few questions about your income, spending and goals. We’ll turn your answers into a financial score and a step-by-step plan you can come back to.'
  const heading = useRef(null)
  const recent = useRef(null)
  useLayoutEffect(() => {
    if (!completed) return
    heading.current?.focus({ preventScroll: true })
    recent.current?.scrollIntoView({ block: 'nearest' })
  }, [completed])

  return (
    <section className="setup-home plan-type" aria-labelledby="setup-title">
      <div className="setup-count">
        <span>Your financial snapshot</span>
        <span>{items.filter(item => item.done).length} of {items.length} sections complete</span>
      </div>
      <h1 id="setup-title" tabIndex={-1} ref={heading}>{title}</h1>
      <p className="setup-intro">{detail}</p>
      <ol className="setup-list" aria-label="Financial snapshot progress">
        {items.map((item, index) => {
          const active = item === current
          const recentCheck = completed === item.id && item.done
          const Row = item.done ? 'button' : 'div'
          return (
            <li key={item.id} data-section={item.id} ref={recentCheck ? recent : null}>
              <Row className="setup-row" data-done={item.done} aria-current={active ? 'step' : undefined}
                {...(Row === 'button' ? { type: 'button', onClick: () => onOpen(item.cursor) } : {})}>
                <SectionProgress item={item} number={index + 1} recent={recentCheck} />
                <span className="setup-label">
                  {item.id === 'budget' ? 'Budget & income' : item.label}
                  {item.done && <span className="sr-only"> complete. Review</span>}
                  {active && <span className="setup-description">{descriptions[item.id]}</span>}
                </span>
                {item.done && <>
                  <span className="setup-recap">{recap(item, data)}</span>
                  <ChevronRight className="size-4 text-canvas-subtle" aria-hidden="true" />
                </>}
                {active && <button type="button" className="setup-start" onClick={() => onOpen(item.cursor)}>
                  {item.started ? 'Continue' : item.id === 'budget' ? 'Get Started' : item.id === 'priorities' ? 'Choose my focus' : 'Start section'}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>}
              </Row>
            </li>
          )
        })}
      </ol>
      {!current && <div className="mt-5 flex justify-end">
        <button type="button" className="plan-action" onClick={onDashboard}>
          View my dashboard <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>}
    </section>
  )
}
