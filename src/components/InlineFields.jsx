'use client'

import { useState } from 'react'
import { Check, Pencil, X } from 'lucide-react'

const money = (amount) => `$${Math.round(Number(amount) || 0).toLocaleString()}`

// Shared with FlightPlanTierActions.jsx's quick-actions — the same
// click-to-edit-then-save shape, just used for the topic pages' own
// editable stats instead of a tier's one checkbox-shaped action.
const saveButtonClass = 'text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-full transition-colors shrink-0'

export const AmountField = ({ label, value, onSave, prefix = '$', suffix }) => {
  const [draft, setDraft] = useState(String(value || ''))
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm text-primary-600">{label}</label>
      <div className="flex items-center gap-1">
        {prefix && <span className="text-sm text-primary-500">{prefix}</span>}
        <input
          type="number"
          inputMode="decimal"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-28 border border-primary-300 rounded-md px-2 py-1 text-sm"
        />
        {suffix && <span className="text-sm text-primary-500">{suffix}</span>}
      </div>
      <button onClick={() => onSave(Number(draft) || 0)} className={saveButtonClass}>Save</button>
    </div>
  )
}

export const TextField = ({ label, value, onSave, placeholder, width = 'w-48' }) => {
  const [draft, setDraft] = useState(value || '')
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm text-primary-600">{label}</label>
      <input
        type="text"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        className={`${width} border border-primary-300 rounded-md px-2 py-1 text-sm`}
      />
      <button onClick={() => onSave(draft)} className={saveButtonClass}>Save</button>
    </div>
  )
}

// Editing where the number already is, rather than in a separate "update
// your info" screen: the figure itself is the control. At rest it's the
// value with a dashed underline and a pencil — clicked, it becomes an
// input in the same spot. Only ever used on figures that are a stored
// answer; derived totals stay plain text, so nothing offers an edit that
// can't actually be made.
const EditableNumber = ({ value, onSave, label, valueClassName = '', format, prefix, suffix }) => {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const open = () => {
    setDraft(value ? String(value) : '')
    setEditing(true)
  }
  const commit = () => {
    onSave(Number(draft) || 0)
    setEditing(false)
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={open}
        className="group inline-flex items-center gap-1.5 rounded border-b border-dashed border-primary-400 pb-px hover:border-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-green-600 focus-visible:ring-offset-2"
      >
        <span className={valueClassName}>{format(value)}</span>
        <Pencil
          className="h-3.5 w-3.5 shrink-0 text-primary-400 transition-colors group-hover:text-primary-700"
          aria-hidden="true"
        />
        <span className="sr-only">Edit {label}</span>
      </button>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="flex items-center gap-0.5">
        {prefix && <span className="text-sm font-normal text-primary-500">{prefix}</span>}
        <input
          autoFocus
          type="number"
          inputMode="decimal"
          aria-label={label}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') setEditing(false)
          }}
          className="w-24 rounded-md border border-primary-300 px-2 py-1 text-right text-sm font-normal tabular-nums"
        />
        {suffix && <span className="text-sm font-normal text-primary-500">{suffix}</span>}
      </span>
      <button
        type="button"
        onClick={commit}
        aria-label="Save"
        className="rounded-full bg-accent-green-600 p-1.5 text-white transition-colors hover:bg-accent-green-700"
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        aria-label="Cancel"
        className="rounded-full p-1.5 text-primary-500 transition-colors hover:bg-primary-100 hover:text-primary-800"
      >
        <X className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </button>
    </span>
  )
}

export const EditableMoney = (props) => <EditableNumber {...props} format={money} prefix="$" />

export const EditablePercent = (props) => (
  <EditableNumber {...props} format={(value) => `${Number(value) || 0}%`} suffix="%" />
)
