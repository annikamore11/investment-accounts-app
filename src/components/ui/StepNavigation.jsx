'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useStepChrome } from './StepChromeContext'

/**
 * The footer of every onboarding step: a way out on the left, the one
 * thing to do on the right.
 *
 * The skip and the back link come from SectionFlow through
 * StepChromeContext rather than from the step itself — a step has no
 * opinion about whether it can be skipped, the section does. Skip only
 * appears on questions that need something looked up (a pay stub, an APR,
 * a plan document); those are the ones that used to end the session.
 */
export default function StepNavigation({
  onNext,
  canGoNext = true,
  nextLabel = 'Continue',
  isExiting = false,
  className = '',
}) {
  const { onSkip, skipNote, onBack, canGoBack } = useStepChrome()

  return (
    <div className={`mt-8 border-t border-primary-100 pt-6 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex items-center gap-1">
          {canGoBack && (
            <button
              type="button"
              onClick={onBack}
              disabled={isExiting}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-primary-600 transition-colors hover:text-primary-900"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          )}
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              disabled={isExiting}
              className="rounded-lg px-2 py-2 text-left text-sm font-semibold text-primary-600 underline decoration-primary-300 underline-offset-4 transition-colors hover:text-primary-900 hover:decoration-primary-600"
            >
              I don&rsquo;t know yet &mdash; skip this one
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={!canGoNext || isExiting}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-7 py-3.5 text-base font-bold transition-colors ${
            canGoNext && !isExiting
              ? 'bg-accent-green-600 text-white hover:bg-accent-green-700'
              : 'cursor-not-allowed bg-primary-200 text-primary-400'
          }`}
        >
          {nextLabel}
          <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>

      {onSkip && skipNote && (
        <p className="mt-3 max-w-xl text-sm text-primary-500">{skipNote}</p>
      )}
    </div>
  )
}
