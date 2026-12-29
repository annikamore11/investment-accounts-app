'use client'

import { useId, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export default function GuideSteps({ slides, onSelect, ariaLabel = 'Steps in this chapter' }) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  const index = slides.findIndex(step => step.status === 'current')
  return (
    <nav aria-label={ariaLabel} className="guide-steps">
      <button type="button" className="guide-disclosure" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
        <span className="guide-track" aria-hidden="true">
          {slides.map(({ name, status }) => <span key={name} data-status={status} />)}
        </span>
        Steps
        <span className="sr-only">Current step {index + 1} of {slides.length}, {slides[index].name}</span>
        <ChevronDown className="size-4" aria-hidden="true" />
      </button>
      <ol id={id} data-expanded={expanded}>
        {slides.map(({ name, label, status, enabled, skipped }, i) => (
          <li key={name} data-status={status}>
            <button type="button" aria-current={status === 'current' ? 'step' : undefined}
              disabled={!enabled} onClick={() => { setExpanded(false); onSelect(i) }}>
              <span>{label || name}{skipped && ' (skipped)'}</span>
              {status === 'complete' && <Check className="size-4 shrink-0" strokeWidth={2.5} aria-label="Complete" />}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
