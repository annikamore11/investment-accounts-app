'use client'

import { useRef } from 'react'
import { ArrowRight, Check, ChevronDown, ChevronRight, X } from 'lucide-react'
import { getDashboardValues } from '@/utils/dashboardMetrics'
import { TIER_TOPIC_IDS, TOPIC_LABELS } from '@/utils/flightPlan'
import { getFinancialProgress } from '@/utils/financialProgress'
import { formatCents } from '@/utils/paycheckPlan'
import { getGoalAccountType } from '@/utils/accountSetup'
import { FOUNDATION_SECTIONS, getPlanFocus } from '@/utils/planFocus'
import { hasFidelityEmergencyFund } from './journey/sections/EmergencyFund/accountTypes'
import FinancialScore, { DashboardMetrics } from './FinancialScore'
import HeroBackdrop from './HeroBackdrop'
import SectionDashboards from './SectionDashboards'
import PlanCheckIn from './PlanCheckIn'
import PlanFocusCard from './PlanFocusCard'

const actions = {
  paycheck: 'Plan my paycheck',
  accounts: 'Set up accounts',
  investments: 'Review investments',
  automation: 'Plan transfers',
}

const reviews = {
  paycheck: ['Review your paycheck plan', 'Your numbers changed. Check how much to set aside for each goal.'],
  investments: ['Review your investments', 'Your plan changed. Check what you want to hold in each account.'],
  automation: ['Review your transfers', 'Your plan changed. Check that scheduled transfers and purchases still match your plan.'],
}

function NextStep({ plan, onAction, recent }) {
  const step = plan.steps[plan.current]
  const finished = plan.steps[plan.current - 1]?.id === recent && plan.current > 0
  const accountsReady = !plan.pending.length && (step.id === 'investments' || (step.id === 'automation' && recent === 'paycheck'))
  const [title, detail] = step.changed ? reviews[step.id] : [step.label, step.detail]
  return (
    <section aria-labelledby="next-step-title" className="action-plan relative isolate overflow-hidden rounded-[18px] p-6 text-white @xl:p-11">
      <HeroBackdrop fullHeight section />
      <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] font-semibold text-[#d2dfff]">
        <span>Action plan · Step {plan.current + 1} of {plan.steps.length}</span>
        {(accountsReady || finished) && <span className="inline-flex items-center gap-1.5" role="status">
          <Check className="size-4" aria-hidden="true" /> {accountsReady ? 'Accounts · You’re all set' : `Step ${plan.current} reviewed`}
        </span>}
      </div>
      <h1 id="next-step-title" className="font-display mt-6 max-w-[13em] text-[clamp(1.9rem,8.15cqw,3rem)] leading-[1.16] font-normal tracking-normal text-balance">
        {title}.
      </h1>
      <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-white/90 @xl:text-[17px]">{detail}</p>
      <button type="button" className="mt-6 inline-flex min-h-12 items-center gap-5 rounded-full bg-white px-5 text-[15px] font-semibold text-[color:var(--navy)] hover:bg-[#eaf0ff] focus-visible:outline-white!"
        onClick={() => onAction(step.id)}>
        {step.changed ? 'Review changes' : actions[step.id]} <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </section>
  )
}

const needsTopicSetup = (tier, sectionComplete) => sectionComplete?.[TIER_TOPIC_IDS[tier.id]] === false

const PriorityCards = ({ tiers, sectionComplete, onGoToTopic }) => (
  <ul className="grid gap-3 sm:grid-cols-2">
    {tiers.map((tier) => {
      const topic = TIER_TOPIC_IDS[tier.id]
      const needsSetup = needsTopicSetup(tier, sectionComplete)
      return (
        <li key={tier.id}>
          <button
            type="button"
            onClick={() => onGoToTopic(topic)}
            className="flex h-full w-full items-start gap-3 rounded-xl border border-chrome-border bg-chrome p-4 text-left transition-colors hover:bg-chrome-hover"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold leading-snug text-canvas-heading">{tier.title}</span>
              <span className="mt-1 block text-sm text-canvas-muted">
                {needsSetup && topic !== 'emergencyFund' ? `Set up ${TOPIC_LABELS[topic]}` : tier.subtitle}
              </span>
            </span>
            <ChevronRight className="mt-1 size-4 shrink-0 text-canvas-muted" aria-hidden="true" />
          </button>
        </li>
      )
    })}
  </ul>
)

const MORE_ROW = 'flex min-h-14 w-full items-center justify-between gap-3 rounded-md px-2 text-left text-sm font-medium text-canvas-text transition-colors hover:bg-chrome-hover'

const MoreDisclosure = ({ label, children }) => (
  <li>
    <details className="group/more">
      <summary className={`${MORE_ROW} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {label}
        <ChevronDown className="size-4 shrink-0 text-canvas-subtle transition-transform group-open/more:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <div className="px-2 pb-4">{children}</div>
    </details>
  </li>
)

const PlanMore = ({ isGuest, onReviewAll, onGoToTopic, onSelectCheckIn, otherPriorities, showFidelityTransfers }) => (
  <section aria-labelledby="plan-more-title" className="mt-8">
    <div className="flex flex-wrap items-center justify-between gap-x-3 px-2 pb-2">
      <h2 id="plan-more-title" className="text-base font-semibold text-canvas-heading">More on your plan</h2>
      {onReviewAll && (
        <button type="button" className="min-h-11 rounded-md px-1 text-sm font-medium text-plan-action hover:underline" onClick={onReviewAll}>
          Review financial snapshot
        </button>
      )}
    </div>
    <ul className="divide-y divide-chrome-border border-y border-chrome-border">
      {onSelectCheckIn && (
        <li>
          <button type="button" onClick={() => onGoToTopic('budget', 'pay')} className={MORE_ROW}>
            Where your pay goes
            <ChevronRight className="size-4 text-canvas-subtle" aria-hidden="true" />
          </button>
        </li>
      )}
      {showFidelityTransfers && (
        <li>
          <button type="button" onClick={() => onGoToTopic('emergencyFund', 'transfers')} className={MORE_ROW}>
            Fidelity emergency fund transfers
            <ChevronRight className="size-4 shrink-0 text-canvas-subtle" aria-hidden="true" />
          </button>
        </li>
      )}
      <MoreDisclosure label="When to update your plan">
        <PlanCheckIn bare onSelect={onSelectCheckIn} />
      </MoreDisclosure>
      {otherPriorities && <MoreDisclosure label="Other priorities">{otherPriorities}</MoreDisclosure>}
    </ul>
    {!isGuest && (
      <button type="button" onClick={() => onGoToTopic('glossary')} className="mt-4 min-h-11 px-2 text-xs font-medium text-plan-action hover:underline md:hidden">
        Financial glossary
      </button>
    )}
  </section>
)

function SavingsOverview({ data, onOpenPlan, onEdit }) {
  const emergency = data.emergencyFundCurrentAmount
  const balances = [
    ['Retirement', data.retirementBalanceCents, 'retirement', 'Retirement savings'],
    ['Emergency fund', emergency == null || emergency === '' ? null : Math.round(Number(emergency) * 100), 'emergencyFund', 'Your goal'],
    ...(data.investingGoals ?? []).filter(goal => goal.name).map(goal => [goal.name, goal.savedCents, goal === data.investingGoals[0] ? 'investing' : null, 'Your goal']),
  ]
  return (
    <section aria-labelledby="savings-overview" className="plan-surface mb-5 grid items-center gap-3 border border-chrome-border sm:grid-cols-[1fr_auto]">
      <h2 id="savings-overview" className="text-lg font-semibold text-canvas-heading">What you’ve saved</h2>
      <dl className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
        {balances.map(([label, cents, section, step], i) => (
          <div key={i} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 sm:block">
            <dt className="wrap-anywhere text-sm text-canvas-muted">{label}</dt>
            <dd className="shrink-0 font-semibold tabular-nums text-canvas-heading sm:text-xl">
              {Number.isSafeInteger(cents) ? formatCents(cents) : 'Not entered'}
              {section && onEdit && <button type="button" aria-label={'Update ' + label + ' balance'}
                className="ml-3 min-h-11 text-[14px] font-medium text-plan-action hover:underline sm:ml-0 sm:block"
                onClick={() => onEdit(section, step)}>Update</button>}
            </dd>
          </div>
        ))}
      </dl>
      {onOpenPlan && <button type="button" className="min-h-11 justify-self-start text-sm font-semibold text-plan-action hover:underline sm:col-start-2 sm:row-start-1" onClick={onOpenPlan}>
        {data.paycheckPlan ? 'Review my paycheck plan' : 'Build my paycheck plan'} <ChevronRight className="inline size-4" aria-hidden="true" />
      </button>}
    </section>
  )
}

const FlightPlanDashboard = ({
  isGuest, plan, journeyData, sectionStates, actionPlan, confirmedPlan, onAction, recent, incomeNotice,
  onReviewStep, onGoToTopic, sectionComplete, budgetReady, onSaveFocus, onOpenFocusAction, cashflow, retirementKnown,
}) => {
  const budget = sectionStates?.find((section) => section.id === 'budget')
  const recommendation = budgetReady ? getPlanFocus({ journeyData, plan, budget, sectionComplete, cashflow, retirementKnown }) : null
  const goal = journeyData.investingGoals?.[0]
  const savingInCash = getGoalAccountType(goal, journeyData.goalAccountSetup) === 'cash'
  const remaining = plan.tiers.filter((tier) => !tier.complete && tier.id !== recommendation?.tierId
    && !(tier.id === 'max-roth-ira' && journeyData.hasEmployer401k === true && journeyData.contributesToOtherRetirementAccount !== true)
    && !(savingInCash && tier.id === 'invest-beyond-retirement'))
  const nearTerm = remaining.filter((tier) => !tier.ongoing)
  const ongoing = remaining.filter((tier) => tier.ongoing)
  const cushionFunded = plan.tiers.some((tier) => tier.id === 'fully-fund-emergency-savings' && tier.complete)
  const alongside = recommendation?.assessment || recommendation?.topic === 'budget' || !recommendation ? [] : [
    recommendation.topic !== 'emergencyFund' && (cushionFunded ? 'keep your emergency savings available' : 'keep building your emergency savings'),
    recommendation.topic !== 'retirement' && 'keep retirement savings in your budget',
  ].filter(Boolean)

  const showOtherPriorities = Boolean(recommendation) && !recommendation.assessment
    && cashflow.status === 'surplus' && (remaining.length > 0 || alongside.length > 0)

  const openBudgetQuestion = (stepName) => {
    const index = budget.steps.findIndex((step) => step.name === stepName)
    if (index >= 0) onReviewStep(budget.id, index)
  }

  const savings = useRef(null)
  const openSavings = () => savings.current.showModal()
  const progress = getFinancialProgress(journeyData, plan, sectionStates, { cashflow, retirementKnown })
  const values = getDashboardValues(journeyData, cashflow, sectionStates.find(({ id }) => id === 'retirement'))
  const complete = actionPlan.completed
  const Heading = complete ? 'h1' : 'h2'
  const editBalance = (section, name) => {
    const index = sectionStates.find(item => item.id === section)?.steps.findIndex(step => step.name === name)
    if (index >= 0) onReviewStep(section, index, { returnHome: true })
  }

  return (
    <div className="plan-type @container mx-auto mt-4 mb-10 max-w-[51rem] text-canvas-heading sm:mt-8">
      {!complete && <NextStep plan={actionPlan} onAction={onAction} recent={recent} />}
      <FinancialScore compact={!complete} progress={progress} key={complete ? 'snapshot' : 'next'} />
      <header className={`flex flex-wrap items-center justify-between gap-x-4 pb-4 ${complete ? 'pt-4 @xl:pt-6' : 'border-t border-chrome-border pt-2'}`}>
        <Heading className="mr-auto text-xl font-semibold tracking-tight @xl:text-2xl">Your finances</Heading>
        <button type="button" aria-haspopup="dialog" onClick={openSavings} className="guide-link">
          {complete ? 'Monthly check-in' : 'My savings'} <ChevronRight className="size-4" aria-hidden="true" />
        </button>
        {!complete && <button type="button" onClick={() => onAction(null)} className="guide-link max-md:hidden!">
          Full action plan <ChevronRight className="size-4" aria-hidden="true" />
        </button>}
        {complete && <p className="w-full text-[14px] text-canvas-muted">{recent === 'automation' ? 'All four steps reviewed. ' : ''}Based on your saved balances and paycheck plan.</p>}
      </header>
      <SectionDashboards data={journeyData} {...{ cashflow, retirementKnown, confirmedPlan, incomeNotice }}
        schedules={complete ? actionPlan.schedules : null} onOpen={onGoToTopic} />

      <dialog ref={savings} aria-labelledby="savings-title"
        className="m-auto max-h-[88dvh] w-[min(94vw,46rem)] overflow-y-auto overscroll-contain rounded-2xl bg-[var(--plan-ground)] px-5 pb-6 text-canvas-text backdrop:bg-black/40 sm:px-7">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[var(--plan-ground)] py-3">
          <h2 id="savings-title" className="text-xl font-semibold text-canvas-heading">{complete ? 'Monthly check-in' : 'My savings'}</h2>
          <button type="button" onClick={() => savings.current.close()} aria-label="Close savings" className="grid size-11 place-items-center rounded-full hover:bg-chrome-hover">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {complete && <p className="mb-4 text-[15px] text-canvas-muted">Check your latest balances against your accounts and update anything that changed.</p>}
        <SavingsOverview onEdit={complete ? editBalance : null} data={journeyData} onOpenPlan={() => onAction('paycheck')} />
        {!complete && <DashboardMetrics values={values} />}
        {actionPlan.completed && <PlanFocusCard
          canChooseFocus={FOUNDATION_SECTIONS.every((id) => sectionComplete[id])}
          data={journeyData} {...{ cashflow, retirementKnown }}
          recommendation={recommendation}
          onSave={fields => { onSaveFocus(fields); savings.current.close() }}
          onOpen={onOpenFocusAction}
        />}

        <PlanMore
          onReviewAll={() => onGoToTopic('answers')}
          showFidelityTransfers={hasFidelityEmergencyFund(journeyData)}
          isGuest={isGuest}
          onGoToTopic={onGoToTopic}
          onSelectCheckIn={budget?.started && onReviewStep ? openBudgetQuestion : undefined}
          otherPriorities={showOtherPriorities ? (
            <>
              {alongside.length > 0 && <p className="mb-4 text-sm text-canvas-muted">As your budget allows, {alongside.join(' and ')}.</p>}
              {nearTerm.length > 0 && <PriorityCards tiers={nearTerm} sectionComplete={sectionComplete} onGoToTopic={onGoToTopic} />}
              {ongoing.length > 0 && (
                <div className={nearTerm.length > 0 ? 'mt-5' : undefined}>
                  <h3 className="font-semibold text-canvas-heading">Build over time</h3>
                  <p className="mb-3 mt-1 text-sm text-canvas-muted">
                    Grow your emergency fund toward 3–6 months of expenses while you work on other goals.
                  </p>
                  <PriorityCards tiers={ongoing} sectionComplete={sectionComplete} onGoToTopic={onGoToTopic} />
                </div>
              )}
            </>
          ) : null}
        />
      </dialog>
    </div>
  )
}

export default FlightPlanDashboard
