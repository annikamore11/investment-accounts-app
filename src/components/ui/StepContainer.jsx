'use client'

/**
 * One onboarding question, as a page of the app rather than a screen of a
 * wizard: a white card with the question at the top left, the answer
 * below it, and the footer's one green button.
 *
 * The section header above it (which section, which question of how many,
 * the progress bar) is drawn by SectionFlow, not here — a step shouldn't
 * have to know where it sits.
 */
export default function StepContainer({
  title,
  subtitle,
  children,
  isExiting = false,
  direction = 'forward',
  maxWidth = '',
}) {
  const transition = isExiting
    ? direction === 'forward'
      ? '-translate-x-6 opacity-0'
      : 'translate-x-6 opacity-0'
    : 'translate-x-0 opacity-100'

  return (
    <div className={`w-full ${maxWidth} transition-all duration-300 motion-reduce:transition-none ${transition}`}>
      <div className="card">
        {(title || subtitle) && (
          <div className="mb-7">
            {title && (
              <h2 className="text-2xl font-bold tracking-tight text-primary-900 md:text-[25px]">{title}</h2>
            )}
            {subtitle && (
              <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-primary-600">{subtitle}</p>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
