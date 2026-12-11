'use client'

import { Check } from 'lucide-react'

// Marking a task done is a checkbox — not a text link and not a pill.
// A real <input type="checkbox"> inside a full-row <label>, so the whole
// row is the hit target and keyboards and screen readers get native
// semantics for free; the visible box is drawn as a sibling (the input is
// sr-only) because a native checkbox can't be styled to this size and
// weight reliably across browsers. The row's own padding puts the target
// well past the 44px minimum even though the box itself is 24px.
const TaskCheckbox = ({ checked = false, onChange, label, hint, className = '' }) => (
  <label
    className={`flex w-full cursor-pointer items-center gap-3.5 rounded-xl border-2 px-4 py-3.5 transition-colors ${
      checked
        ? 'border-accent-green-500 bg-accent-green-50'
        : 'border-primary-300 bg-white hover:border-accent-green-500 hover:bg-accent-green-50/50'
    } ${className}`}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange?.(event.target.checked)}
      className="peer sr-only"
    />
    <span
      aria-hidden="true"
      className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent-green-600 peer-focus-visible:ring-offset-2 ${
        checked ? 'border-accent-green-600 bg-accent-green-600 text-white' : 'border-primary-400 bg-white'
      }`}
    >
      {checked && <Check className="h-4 w-4" strokeWidth={3} />}
    </span>
    <span className="min-w-0 flex-1">
      <span className={`block text-sm font-bold ${checked ? 'text-accent-green-900' : 'text-primary-900'}`}>
        {label}
      </span>
      {hint && <span className="mt-0.5 block text-xs text-primary-600">{hint}</span>}
    </span>
  </label>
)

export default TaskCheckbox
