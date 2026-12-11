'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { StepChromeProvider } from './ui/StepChromeContext'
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
const SectionFlow = ({ sectionId, journeyData, onUpdate, onExit, onFinish, startStep }) => {
  const meta = SECTION_META[sectionId]
  const state = getSectionState(sectionId, journeyData)
  const [stepIndex, setStepIndex] = useState(() => {
    const requested = startStep ?? state?.resumeStep ?? 0
    return Math.min(Math.max(0, requested), Math.max(0, (state?.total || 1) - 1))
  })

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
    const nextSteps = getSectionSteps(state.section, merged)
    if (index >= nextSteps.length - 1) {
      onFinish(sectionId)
    } else {
      setStepIndex(index + 1)
    }
  }, [onFinish, onUpdate, sectionId, state])

  const chrome = {
    onBack: () => setStepIndex((i) => Math.max(0, i - 1)),
    canGoBack: stepIndex > 0,
    // Only questions that need something looked up offer a skip — a pay
    // stub, an APR, a plan document. The ones you can answer off the top
    // of your head don't, because an escape hatch there is just a way to
    // end up with an empty plan.
    onSkip: step?.skippable ? () => settle(stepIndex, { skipped: true }) : undefined,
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
    <div className="mb-14">
      <button
        type="button"
        onClick={onExit}
        className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-canvas-muted transition-colors hover:text-canvas-heading"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Save and come back later
      </button>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-bold tracking-tight text-canvas-heading md:text-[34px]">{meta.label}</h1>
        <span className="text-sm font-semibold text-canvas-subtle">
          Question {stepIndex + 1} of {total}
        </span>
      </div>

      <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-chrome-border/60">
        <div
          className="h-full rounded-full bg-amber-400 transition-all duration-300 motion-reduce:transition-none"
          style={{ width: `${total > 0 ? ((stepIndex + 1) / total) * 100 : 0}%` }}
        />
      </div>

      <div className="mt-8">
        <StepChromeProvider value={chrome}>
          <div key={`${sectionId}-${stepIndex}`} className="fadeInCard">
            <StepComponent
              journeyData={journeyData}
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

      {answeredCount > 0 && answeredCount < total && (
        <p className="mt-5 text-sm text-canvas-subtle">
          {answeredCount} of {total} answered. Everything you&apos;ve given is already saved.
        </p>
      )}
    </div>
  )
}

export default SectionFlow
