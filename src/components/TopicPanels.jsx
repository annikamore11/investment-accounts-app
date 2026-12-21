'use client'

import { PlanUpdateButton } from './PlanUpdateActions'

/**
 * The panel vocabulary every topic dashboard is built from.
 *
 * There used to be two of everything. Topic pages mixed `.card` (white,
 * `primary-*`, fixed hex, no dark mode) with `.plan-surface` (canvas tokens,
 * dark-mode aware) — and which one you got depended on which sub-view you
 * opened, so a single section looked like two different products. `FactRow`
 * and `PlanCardHeading` each carried an `onCanvas` boolean to switch between
 * the two systems; that prop was the discrepancy written down in code.
 *
 * One system wins here: canvas/chrome/plan tokens on `plan-surface`. The
 * white `.card` and the `primary-*` ramp stay where they belong — inside the
 * onboarding step interiors, which are a genuinely different context (a
 * question on paper) rather than an accident.
 */

export const Panel = ({ title, step, description, children, className = '' }) => (
  <section className={`plan-surface ${className}`}>
    {title && (
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="font-medium text-canvas-heading">{title}</h2>
        {step && <PlanUpdateButton step={step} />}
      </div>
    )}
    {description && <p className="mt-1 text-sm text-canvas-muted">{description}</p>}
    {children}
  </section>
)

// A labelled figure. `value` carries the number; `caption` the sentence that
// stops it being misread — the lesson from the emergency-fund guideline box,
// where a bare figure under a bare label was taken for something else.
export const FactRow = ({ label, value, caption }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-chrome-border py-3 last:border-0">
    <div className="min-w-0">
      <div className="text-sm font-medium text-canvas-text">{label}</div>
      {caption && <div className="text-xs leading-relaxed text-canvas-muted">{caption}</div>}
    </div>
    <div className="shrink-0 text-right text-base font-semibold tabular-nums text-canvas-heading">{value}</div>
  </div>
)

export const FactList = ({ children }) => (
  <div className="mt-4 border-t border-chrome-border">{children}</div>
)

// Nothing recorded yet. Says what the thing is rather than only that it is
// missing, so an empty panel still teaches someone who has never heard of it.
export const EmptyPanel = ({ title, step, children }) => (
  <Panel title={title} step={step}>
    <p className="mt-1 max-w-prose text-sm leading-relaxed text-canvas-muted">{children}</p>
  </Panel>
)

export const Meter = ({ percent, label }) => (
  <div className="mt-4">
    {label && <p className="mb-2 text-sm text-canvas-text">{label}</p>}
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-chrome-hover"
    >
      <div className="h-full rounded-full bg-plan-action transition-all" style={{ width: `${percent}%` }} />
    </div>
  </div>
)
