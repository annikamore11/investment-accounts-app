'use client'

import { createContext, useContext } from 'react'
import { Pencil } from 'lucide-react'

export const PlanUpdateContext = createContext(null)

export function PlanUpdateButton({ step, followUp = false }) {
  const context = useContext(PlanUpdateContext)
  const index = context?.state?.steps.findIndex(({ name }) => name === step)
  if (index === undefined || index < 0 || !context.onEdit) return null

  const pending = context.state.reviewSteps.find((item) => item.index === index)

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {!followUp && pending && (
        <span className="rounded-full bg-plan-highlight-surface px-2 py-0.5 text-xs font-semibold text-canvas-heading">
          {pending.needsUpdate ? 'Needs updating' : 'Skipped during setup'}
        </span>
      )}
      <button
        type="button"
        data-plan-update={followUp ? undefined : step}
        onClick={() => context.onEdit(index)}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-plan-action hover:bg-chrome-hover"
      >
        <Pencil className="size-3.5 shrink-0" aria-hidden="true" />
        {context.state.steps[index].updateLabel}
      </button>
    </span>
  )
}

// Kept for the two panels that build their own heading row; everything else
// gets this through <Panel title step> in TopicPanels.jsx.
export function PlanCardHeading({ title, step }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 className="font-medium text-canvas-heading">{title}</h2>
      <PlanUpdateButton step={step} />
    </div>
  )
}
