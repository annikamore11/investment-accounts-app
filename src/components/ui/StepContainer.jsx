'use client'

import { useStepChrome } from './StepChromeContext'

/**
 * The shared panel for a question, its inputs, and its navigation.
 *
 * The section header above it (which section, which question of how many,
 * the progress bar) is drawn by SectionFlow, not here — a step shouldn't
 * have to know where it sits.
 */
export default function StepContainer({
  title,
  subtitle,
  children,
  preview,
  isExiting = false,
  direction = 'forward',
  maxWidth = '',
}) {
  const { renderSummary } = useStepChrome()
  const transition = isExiting
    ? direction === 'forward'
      ? '-translate-x-6 opacity-0'
      : 'translate-x-6 opacity-0'
    : 'translate-x-0 opacity-100'

  return (
    <div className={`${renderSummary ? 'guide-columns' : ''} w-full ${maxWidth} transition-all duration-300 motion-reduce:transition-none ${transition}`}>
      <div className="onboarding-panel plan-type">
        {(title || subtitle) && (
          <div className="mb-6">
            {title && (
              <h2 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-primary-900 sm:text-[2rem]">{title}</h2>
            )}
            {subtitle && (
              <p className="mt-2 max-w-prose text-base leading-relaxed text-primary-600">{subtitle}</p>
            )}
          </div>
        )}
        {children}
      </div>
      {renderSummary?.(preview)}
    </div>
  )
}
