'use client'

import { useEffect, useId, useRef } from 'react'
import { ArrowRight } from 'lucide-react'

export const walkthroughLink = 'inline-flex min-h-11 items-center font-medium text-plan-action underline-offset-4 hover:underline'
export const walkthroughButton = 'min-h-11 rounded-md px-2 font-medium text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading'

export default function WalkthroughStep({ step, total, title, children, onBack, onNext, nextLabel = 'Continue', disabled, secondaryActions }) {
  const heading = useRef(null)
  const headingId = useId()
  const previousStep = useRef(step)

  useEffect(() => {
    if (step !== previousStep.current) heading.current?.focus()
    previousStep.current = step
  }, [step])

  return (
    <section className="plan-surface plan-type space-y-4" aria-labelledby={headingId}>
      <header>
        <p className="mb-2 text-sm font-medium text-canvas-muted">Step {step + 1} of {total}</p>
        <div className="mb-4 h-1 overflow-hidden rounded-full bg-chrome-border" aria-hidden="true">
          <div className="h-full rounded-full bg-plan-action" style={{ width: `${(step + 1) / total * 100}%` }} />
        </div>
        <h2 ref={heading} tabIndex={-1} id={headingId} className="text-2xl font-semibold tracking-tight text-canvas-heading outline-none sm:text-3xl">{title}</h2>
      </header>
      <div className="space-y-4 text-base leading-relaxed text-canvas-text">{children}</div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-chrome-border pt-4">
        <button type="button" className="plan-action w-full disabled:opacity-50 sm:w-auto" disabled={disabled} onClick={onNext}>
          {nextLabel} <ArrowRight className="size-4" aria-hidden="true" />
        </button>
        {onBack && <button type="button" className={walkthroughButton} onClick={onBack}>Back</button>}
        {secondaryActions}
      </div>
    </section>
  )
}
