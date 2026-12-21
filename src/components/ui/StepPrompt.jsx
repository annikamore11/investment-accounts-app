'use client'

import { useId, useState } from 'react'
import { Info } from 'lucide-react'

// Keep help in the flow so it never covers an answer or gets clipped by the scroll pane.
export default function StepPrompt({ label, htmlFor, children }) {
  const [open, setOpen] = useState(false)
  const helpId = useId()
  const Label = htmlFor ? 'label' : 'h3'

  return (
    <div className="mb-3">
      <div className="flex items-center gap-1">
        <Label htmlFor={htmlFor} className="text-base font-semibold text-primary-900">{label}</Label>
        {children && (
          <button
            type="button"
            aria-label={`Help with ${label}`}
            aria-expanded={open}
            aria-controls={helpId}
            onClick={() => setOpen(!open)}
            onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}
            className="grid size-8 shrink-0 place-items-center rounded-full text-primary-600 hover:bg-primary-100 aria-expanded:bg-primary-100 aria-expanded:text-primary-900"
          >
            <Info className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {children && (
        <p id={helpId} hidden={!open} className="mt-1 max-w-prose border-l-2 border-primary-300 pl-3 text-sm leading-relaxed text-primary-600">
          {children}
        </p>
      )}
    </div>
  )
}
