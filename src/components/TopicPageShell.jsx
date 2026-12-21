'use client'

import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Pencil } from 'lucide-react'
import TierCard from './TierCard'
import PlanActionCard from './PlanActionCard'
import { SectionIntro } from './GlossaryPage'
import { PlanUpdateContext } from './PlanUpdateActions'
import { FactRow, Panel } from './TopicPanels'
import { formatCents, getGoalPlanChange } from '@/utils/paycheckPlan'

const PlanPanel = ({ tiers, journeyData, onUpdate, onOpenGuide }) => (
  <Panel title="Flight Path milestones">
    <div className="mt-4 space-y-4">
      {tiers.map((tier) => (
        <TierCard key={tier.id} tier={tier} journeyData={journeyData} onUpdate={onUpdate} onOpenGuide={onOpenGuide} />
      ))}
    </div>
  </Panel>
)

// What a confirmed Paycheck Plan adds to this section each month, between
// what you have now and what to do next. Same block on every section, from
// one place (utils/sectionPlan.js) — before this, only Retirement showed any
// of it, and it did so by overwriting its own present-day figures.
const PlannedPanel = ({ plan, onOpenPaycheckPlan }) => (
  <Panel title={plan.heading} description={plan.summary}>
    {plan.detail && <p className="mt-1 max-w-prose text-sm leading-relaxed text-canvas-muted">{plan.detail}</p>}
    {plan.rows.length > 0 && (
      <div className="mt-4 border-t border-chrome-border">
        {plan.rows.map(({ label, cents }) => (
          <FactRow key={label} label={label} value={`${formatCents(cents)} a month`} />
        ))}
      </div>
    )}
    {onOpenPaycheckPlan && (
      <button
        type="button"
        onClick={onOpenPaycheckPlan}
        className="mt-3 min-h-11 rounded-md px-2 text-sm font-medium text-plan-action hover:bg-chrome-hover"
      >
        Edit Paycheck Plan
      </button>
    )}
  </Panel>
)

export const formatDollars = (value) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
}).format(value)

export const TopicSummary = ({ title, metrics }) => (
  <dl aria-label={`${title}: where you stand`} className="plan-surface grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-[1.4fr_1fr_1fr] sm:gap-x-6">
    {metrics.map(({ label, value, caption, warning }, index) => (
      <div key={label} className={`min-w-0 ${index === 0 ? 'col-span-2 border-b border-chrome-border pb-4 sm:col-span-1 sm:border-b-0 sm:pb-0' : 'sm:border-l sm:border-chrome-border sm:pl-5'}`}>
        <dt className={`text-sm ${index === 0 ? 'font-medium text-canvas-heading' : 'text-canvas-muted'}`}>{label}</dt>
        <dd className={`mt-1 break-words tabular-nums ${value == null ? 'text-sm text-canvas-muted' : `tracking-tight ${index === 0 ? 'text-4xl font-semibold md:text-5xl' : 'text-2xl font-medium'} ${warning ? 'text-plan-warning' : 'text-canvas-heading'}`}`}>
          {value ?? 'Not recorded'}
        </dd>
        {caption && <dd className="mt-1 break-words text-xs leading-relaxed text-canvas-muted">{caption}</dd>}
      </div>
    ))}
  </dl>
)

const TopicActions = ({ views, onChangeView }) => (
  <section aria-labelledby="topic-actions-heading">
    <h2 id="topic-actions-heading" className="mb-3 text-sm font-medium text-canvas-heading">Details and updates</h2>
    <ul className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
      {views.map(({ id, label, description, icon: Icon, quiet }) => (
        <li key={id} className={quiet ? 'sm:col-span-2' : undefined}>
          <button
            type="button"
            onClick={() => onChangeView(id)}
            className={`group flex items-center gap-3 rounded-xl text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plan-action ${
              quiet
                ? 'min-h-11 px-2 text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading'
                : 'h-full min-h-16 w-full border border-chrome-border/65 bg-chrome-panel/60 px-3 py-3 text-base text-canvas-heading hover:border-chrome-border hover:bg-chrome-hover sm:min-h-20 sm:px-4'
            }`}
          >
            <span className={`grid shrink-0 place-items-center text-canvas-muted ${quiet ? 'size-5' : 'size-8 rounded-lg bg-chrome-hover'}`}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              {label}
              {description && !quiet && <span className="mt-0.5 block text-sm font-normal text-canvas-muted">{description}</span>}
            </span>
            <ArrowRight className="size-4 shrink-0 text-canvas-muted group-hover:text-canvas-heading" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  </section>
)

const TopicPageShell = ({
  title,
  description,
  metrics,
  tiers,
  journeyData,
  onUpdate,
  onOpenGuide,
  sectionState,
  onStartSetup,
  onRedoSetup,
  onReviewStep,
  views,
  viewId,
  onChangeView,
  nextStep,
  primaryViewId,
  fundingNotice,
  onOpenGlossary,
  sectionPlan,
  onOpenPaycheckPlan,
}) => {
  const heading = useRef(null)
  const goalChange = getGoalPlanChange(journeyData)
  const view = views.find(({ id }) => id === viewId)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [viewId])

  // Nothing answered and nothing flagged for review: the section has never
  // been filled in. "Where you stand" still renders — see below.
  const beforeSetup = sectionState && !sectionState.started && sectionState.reviewSteps.length === 0
  const firstQuestion = sectionState?.steps.findIndex((_, index) => (
    !sectionState.settled.has(index) && !sectionState.stale.includes(index)
  )) ?? -1
  const review = sectionState?.reviewSteps.find(({ needsUpdate }) => needsUpdate)
    ?? (firstQuestion < 0 ? sectionState?.reviewSteps[0] : undefined)
  const tier = tiers.find(({ complete }) => !complete)
  const tierView = tier && views.find(({ tierIds }) => tierIds?.includes(tier.id))
  const viewTiers = view ? tiers.filter(({ id, complete }) => view.tierIds?.includes(id) && (!fundingNotice || complete)) : []
  const openNextStep = nextStep && { ...nextStep, onClick: nextStep.onClick ?? (() => onChangeView(nextStep.view)) }
  const goalReview = goalChange && {
    label: 'Review Paycheck Plan',
    description: goalChange.message,
    onClick: onOpenPaycheckPlan ?? (() => onChangeView('paycheck-plan')),
  }
  const task = nextStep?.accountSetup ? openNextStep : review ? {
    label: sectionState.steps[review.index].updateLabel || review.name,
    description: review.needsUpdate ? 'An earlier answer changed.' : 'You skipped this during setup.',
    onClick: () => onReviewStep(review.index),
  } : firstQuestion >= 0 ? {
    label: sectionState.exploreLabel
      ? (sectionState.started ? 'Continue questions' : sectionState.exploreLabel)
      : (sectionState.started ? 'Continue setup' : 'Start setup'),
    // Says what the questions are *for*. Without it the card is a bare
    // "Start setup" above a panel of blanks, and nothing connects the two —
    // which is how the page came to read as a form with a title rather than
    // as a dashboard waiting on its figures.
    description: sectionState.started
      ? `${sectionState.remaining} of ${sectionState.total} questions left to answer.`
      : (sectionState.exploreLabel && sectionState.unlockReason) || `Answer ${sectionState.total} questions to fill in the figures above.`,
    isSetup: true,
    onClick: () => onStartSetup(firstQuestion),
  } : fundingNotice ?? goalReview ?? openNextStep ?? (tierView ? {
    label: tier.title,
    description: tier.subtitle,
    onClick: () => onChangeView(tierView.id),
  } : null)
  const defaultView = views.find(({ id }) => id === primaryViewId) ?? views.find(({ quiet }) => !quiet)
  const primaryAction = task ?? (defaultView && {
    label: defaultView.primaryLabel || defaultView.label,
    description: defaultView.description,
    onClick: () => onChangeView(defaultView.id),
  })
  const shortcuts = views.filter(({ id }) => {
    if (task?.hideShortcut && id === task.view) return false
    if (goalReview && id === 'paycheck-plan') return false
    return task || id !== defaultView?.id
  })

  return (
    <PlanUpdateContext.Provider value={{ state: sectionState, onEdit: onReviewStep }}>
      <div className="plan-type mb-10">
        {view && (
          <button
            type="button"
            onClick={() => onChangeView(null)}
            className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm text-canvas-muted hover:text-canvas-heading"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to {title} dashboard
          </button>
        )}

        <header className="mb-6">
          {!view && <p className="mb-1 text-sm font-medium text-canvas-muted">Dashboard</p>}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold tracking-tight text-canvas-heading outline-none md:text-4xl">
              {view?.title || title}
            </h1>
            {!view && !beforeSetup && onRedoSetup && (
              <button type="button" onClick={onRedoSetup} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-chrome-border bg-chrome-panel px-3 text-sm font-medium text-plan-action hover:bg-chrome-hover">
                <Pencil className="size-4" aria-hidden="true" />
                Review answers
              </button>
            )}
          </div>
          {!view && <SectionIntro sectionId={sectionState?.id} onOpenGlossary={onOpenGlossary} sentence={description} className="mt-2" />}
        </header>

        {goalReview && ((!view && task !== goalReview) || view?.id === 'goal') && (
          <div className="mb-5"><PlanActionCard {...goalReview} /></div>
        )}

        {view ? (
          <div className="space-y-5">
            {view.content}
            {viewTiers.length > 0 && (
              <PlanPanel tiers={viewTiers} journeyData={journeyData} onUpdate={onUpdate} onOpenGuide={onOpenGuide} />
            )}
          </div>
        ) : (
          // Where you stand, then what the plan adds to it, then the one
          // thing to do about it — the same three beats on every section, in
          // that order. The action used to sit above the figures, which asked
          // people to act before they had seen their own position.
          <div className="space-y-7">
            {/* Shown even before a single question is answered: the labels
                are what this page will track, and the blanks under them are
                what the questions fill in. Hiding the whole panel until
                setup finished left a first-time visitor with a title and one
                button, so the page read as a questionnaire and nothing said
                a dashboard was what they were building. TopicSummary already
                renders "Not recorded" for a null value, and every topic page
                null-guards its metrics, so the empty state needs no special
                case here. */}
            {metrics?.length > 0 && (
              <section aria-labelledby="topic-state-heading">
                <h2 id="topic-state-heading" className="mb-3 text-sm font-medium text-canvas-heading">Where you stand</h2>
                <TopicSummary title={title} metrics={metrics} />
              </section>
            )}
            {!beforeSetup && sectionPlan && (
              <PlannedPanel plan={sectionPlan} onOpenPaycheckPlan={onOpenPaycheckPlan} />
            )}
            {primaryAction && (
              <section aria-labelledby="topic-next-heading">
                <h2 id="topic-next-heading" className="mb-3 text-sm font-medium text-canvas-heading">
                  {primaryAction.isSetup ? 'Start here' : 'Next step'}
                </h2>
                <PlanActionCard {...primaryAction} />
              </section>
            )}
            {!beforeSetup && shortcuts.length > 0 && <TopicActions views={shortcuts} onChangeView={onChangeView} />}
          </div>
        )}
      </div>
    </PlanUpdateContext.Provider>
  )
}

export default TopicPageShell
