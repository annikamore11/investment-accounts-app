'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import { getDashboardValues } from '@/utils/dashboardMetrics'
import { TIER_TOPIC_IDS, TOPIC_LABELS } from '@/utils/flightPlan'
import { getFinancialProgress } from '@/utils/financialProgress'
import { getGoalAccountType } from '@/utils/accountSetup'
import { FOUNDATION_SECTIONS, getPlanFocus, needsInvestingApproach } from '@/utils/planFocus'
import { hasFidelityEmergencyFund } from './journey/sections/EmergencyFund/accountTypes'
import FinancialScore from './FinancialScore'
import FlightBackdrop from './FlightBackdrop'
import ScoreIntro from './ScoreIntro'
import PlanCheckIn from './PlanCheckIn'
import PlanFocusCard from './PlanFocusCard'

const DashboardHeader = ({ greeting }) => (
  <header className="mb-3">
    <h1 className="text-base font-medium text-canvas-muted">{greeting}</h1>
  </header>
)

const SetupHero = ({ section, onStart }) => (
  <section className="@container relative isolate mb-6 overflow-hidden rounded-2xl text-white">
    <FlightBackdrop />
    <div className="flex flex-col items-start justify-center px-6 pt-8 pb-[clamp(10rem,46cqw,14rem)] @2xl:min-h-[32cqw] @2xl:w-[56%] @2xl:px-9 @2xl:py-10">
      <h2 className="text-balance text-3xl font-semibold leading-tight tracking-tight @2xl:text-4xl">
        Get Your Financial Score
      </h2>
      <ScoreIntro onStart={onStart} started={section.started} />
    </div>
  </section>
)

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
          Review all sections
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

const FlightPlanDashboard = ({
  firstName, isGuest, plan, journeyData, setupStarted, sectionStates, nextSection,
  onStartSection, onReviewStep, onGoToTopic, sectionComplete, budgetReady, onSaveFocus, onOpenFocusAction, cashflow, retirementKnown,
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

  const greeting = setupStarted ? 'Welcome back' : 'Welcome'

  return (
    <div className="plan-type mb-10">
      {isGuest ? <h1 className="sr-only">Your financial plan</h1> : <DashboardHeader greeting={firstName ? `${greeting}, ${firstName}` : greeting} />}

      {budgetReady ? (
        <>
          <FinancialScore
            isGuest={isGuest}
            nextAction={recommendation?.assessment ? recommendation.action : undefined}
            progress={getFinancialProgress(journeyData, plan, sectionStates, { cashflow, retirementKnown })}
            values={getDashboardValues(journeyData, cashflow, sectionStates.find(({ id }) => id === 'retirement'))}
            previous={journeyData.previousMetrics}
          />
          <PlanFocusCard
            canChooseFocus={FOUNDATION_SECTIONS.every((id) => sectionComplete[id]) && !needsInvestingApproach(journeyData)}
            focus={journeyData.planFocus}
            retirementBalanceCents={journeyData.retirementBalanceCents}
            goalName={goal?.name}
            recommendation={recommendation}
            onSave={onSaveFocus}
            onOpen={onOpenFocusAction}
          />
        </>
      ) : nextSection && (
        <SetupHero section={nextSection} onStart={() => onStartSection(nextSection.id)} />
      )}

      {isGuest && !budgetReady && budget ? (
        <section aria-label="Budget questions" className="mt-8">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-canvas-heading">Budget &amp; Income</h2>
            <span className="text-xs text-canvas-subtle">{budget.settled.size} of {budget.total} complete</span>
          </div>
          <ol className="divide-y divide-chrome-border border-y border-chrome-border">
            {budget.steps.map(({ name }, index) => (
              <li key={name}>
                <button
                  type="button"
                  disabled={!budget.settled.has(index) && budget.resumeStep !== index}
                  className="flex min-h-14 w-full items-center gap-4 rounded-md px-2 text-left text-sm text-canvas-heading enabled:hover:bg-chrome-hover disabled:text-canvas-muted"
                  onClick={() => budget.settled.has(index) ? onReviewStep(budget.id, index) : onStartSection(budget.id, index)}
                >
                  <span aria-hidden="true" className="text-xs font-medium tabular-nums text-canvas-subtle">0{index + 1}</span>
                  <span className="flex-1 font-medium">{name}</span>
                  <span className="text-xs text-canvas-muted">
                    {budget.skipped.includes(index) ? 'Skipped' : budget.answered.includes(index) ? 'Answered' : ''}
                  </span>
                  {(budget.settled.has(index) || budget.resumeStep === index) && <ChevronRight aria-hidden="true" className="size-4 text-canvas-subtle" />}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <PlanMore
          onReviewAll={budgetReady ? () => onStartSection(budget.id, 0, { replay: 'all' }) : undefined}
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
      )}
    </div>
  )
}

export default FlightPlanDashboard
