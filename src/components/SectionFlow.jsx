'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { StepChromeProvider } from './ui/StepChromeContext'
import { SectionIntro } from './GlossaryPage'
import { SECTION_META, getSectionState, settleStepFields } from '@/utils/sectionFlow'
import { getSectionSteps } from './journey/sections'

// A section's questions, run inside the app's own shell instead of a
// separate full-screen wizard at /journey. Same step components as
// before — they take the same props — but the chrome around them is this
// section's, not a 22-step journey's: which section you're in, which
// question of how many, and a way out that keeps what you've answered.
//
// Nothing here advances past the end of the section. Finishing the last
// question hands back to Home (onFinish), which decides whether that's an
// unlock moment or a trip to the section's own filled-in page.
const SectionFlow = ({ sectionId, journeyData, onUpdate, onExit, onFinish, onOpenGlossary, startStep, reviewSections, onJump, reviewing = false, returnHome = false, currentOnly = false }) => {
  const meta = SECTION_META[sectionId]
  const state = getSectionState(sectionId, journeyData)
  const [stepIndex, setStepIndex] = useState(() => {
    const requested = startStep ?? state?.resumeStep ?? 0
    return Math.min(Math.max(0, requested), Math.max(0, (state?.total || 1) - 1))
  })
  const [editingAnswer] = useState(() => reviewing && state?.answered.includes(stepIndex))

  // The scroll pane survives step changes, including long itemized budgets.
  const flowStart = useRef(null)
  useLayoutEffect(() => {
    flowStart.current?.scrollIntoView({ block: 'start' })
  }, [stepIndex])

  // Step components call updateJourneyData() and then nextStep() in the
  // same tick, so nextStep has to see the data as it will be, not as this
  // render saw it. Home's own updater is already safe for that (it
  // composes from the latest write), but the step *list* can change shape
  // from those same answers — so re-read it at the moment we move.
  const latest = useRef(journeyData)
  useEffect(() => { latest.current = journeyData })

  const steps = state?.steps || []
  const step = steps[stepIndex]
  const total = steps.length
  const sectionIndex = reviewSections?.findIndex(({ id }) => id === sectionId)
  const previousSection = reviewSections?.[sectionIndex - 1]
  const nextSection = reviewSections?.[sectionIndex + 1]

  const settle = useCallback((index, { skipped }) => {
    const data = latest.current
    const progress = settleStepFields(data, sectionId, index, { skipped })
    // The updater hands back everything written this tick, the step's own
    // answers included — `data` is this render's snapshot and predates
    // them. That matters because a step list can grow or shrink from the
    // answer just given (Retirement's 401(k) pages appear only for people
    // who have one), so "was that the last question" can't be decided
    // from the list this render was built with.
    const merged = onUpdate(progress) || { ...data, ...progress }
    // Older plans may already have investing preferences but no goal.
    // Resume at the next gap without repeating those answers during onboarding.
    const updatedSteps = getSectionSteps(state.section, merged)
    let next = index + 1
    if (sectionId === 'investing' && !reviewSections && !reviewing) {
      const { settled } = getSectionState(sectionId, merged)
      while (settled.has(next)) next++
    }
    const followUp = updatedSteps[next]
    const needsFollowUp = followUp?.requiresAnswer && !followUp.isAnswered(merged)
    if ((reviewing && (currentOnly || !needsFollowUp)) || next >= updatedSteps.length) onFinish(sectionId)
    else setStepIndex(next)
  }, [onFinish, onUpdate, reviewing, reviewSections, sectionId, state, currentOnly])

  const chrome = {
    onBack: () => stepIndex === 0 && previousSection
      ? onJump(previousSection.id, previousSection.total - 1)
      : setStepIndex((i) => Math.max(0, i - 1)),
    canGoBack: !reviewing && (stepIndex > 0 || !!previousSection),
    nextLabel: reviewing ? (editingAnswer ? 'Save changes' : 'Save answer')
      : reviewSections && stepIndex === total - 1 && !step?.mayAddStep ? (nextSection ? `Continue to ${nextSection.label}` : 'Finish review') : undefined,
    // Offer skip only for optional questions or details that need a lookup.
    onSkip: !reviewing && step?.skippable && !((reviewSections || step.optional) && state.answered.includes(stepIndex)) ? () => settle(stepIndex, { skipped: true }) : undefined,
    skipNote: step?.skipNote,
  }

  if (!step) {
    return (
      <div className="card">
        <p className="text-sm text-primary-600">There&apos;s nothing left to answer in this section.</p>
      </div>
    )
  }

  const StepComponent = step.Component
  const answeredCount = state.settled.size

  return (
    <div ref={flowStart} className="plan-type mx-auto mb-14 max-w-3xl scroll-mt-1">
      <button
        type="button"
        onClick={onExit}
        className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-canvas-muted transition-colors hover:text-canvas-heading"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {returnHome || reviewSections?.length > 1 ? 'Back to Home' : reviewing || reviewSections ? `Back to ${meta.label}` : 'Save and come back later'}
      </button>

      {reviewSections?.length > 1 && (
        <p className="mb-1 text-sm text-canvas-muted">Review all sections · {sectionIndex + 1} of {reviewSections.length}</p>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-canvas-heading">
          {editingAnswer ? step.updateLabel : meta.label}
        </h1>
        {!reviewing && (
          <span className="text-xs font-medium tabular-nums text-canvas-muted">
            Question {stepIndex + 1} of {total}
          </span>
        )}
      </div>

      {!reviewing && (
        <div role="progressbar" aria-label="Question progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={stepIndex + 1} className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-chrome-border/60">
          <div
            className="h-full rounded-full bg-plan-action transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${((stepIndex + 1) / total) * 100}%` }}
          />
        </div>
      )}

      {reviewSections && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <label className="font-medium text-canvas-heading" htmlFor="review-question">Jump to a question</label>
          <select
            id="review-question"
            className="min-h-11 min-w-0 max-w-full rounded-lg border border-chrome-border bg-chrome-panel px-3 text-canvas-heading"
            value={`${sectionId}:${stepIndex}`}
            onChange={(event) => {
              const [id, index] = event.target.value.split(':')
              if (id === sectionId) setStepIndex(Number(index))
              else onJump(id, Number(index))
            }}
          >
            {reviewSections.map(({ id, label, steps }) => (
              <optgroup key={id} label={label}>
                {steps.map(({ name }, index) => <option key={name} value={`${id}:${index}`}>{name}</option>)}
              </optgroup>
            ))}
          </select>
          <p className="w-full text-xs text-canvas-muted">Save changes with the button below each question before jumping ahead.</p>
        </div>
      )}

      <div className="mt-5">
        <StepChromeProvider value={chrome}>
          <div key={`${sectionId}-${stepIndex}`} className="fadeInCard">
            <StepComponent
              journeyData={journeyData}
              reviewing={reviewing}
              currentOnly={currentOnly}
              updateJourneyData={onUpdate}
              nextStep={() => settle(stepIndex, { skipped: false })}
              prevStep={chrome.onBack}
              getStepIndexInSection={(id, stepName) => {
                const list = id === sectionId ? steps : []
                return Math.max(0, list.findIndex((s) => s.name === stepName))
              }}
            />
          </div>
        </StepChromeProvider>
      </div>

      {!reviewing && (
        <details className="mt-5 border-t border-chrome-border">
          <summary className="cursor-pointer py-3 text-sm font-medium text-canvas-muted hover:text-canvas-heading">
            About {meta.label}
          </summary>
          <SectionIntro sectionId={sectionId} onOpenGlossary={onOpenGlossary} className="mt-1" />
        </details>
      )}

      {!reviewing && answeredCount > 0 && answeredCount < total && (
        <p className="mt-5 text-sm text-canvas-subtle">
          {answeredCount} of {total} answered. Everything you&apos;ve given is already saved.
        </p>
      )}
    </div>
  )
}

export default SectionFlow
