'use client'

import { useId } from 'react'

/**
 * A choice between options, as a real radio group.
 *
 * Two per row by default, as every step that doesn't say otherwise was
 * written to expect — a yes/no question laid out as two stacked
 * full-width bars reads as a list of unrelated things rather than as one
 * either/or. Steps with longer option copy pass `columns={1}`; short
 * brackets pass 3 or 4.
 *
 * The selected state is carried by a filled radio dot and a border, never
 * by colour alone, and the whole row is the label — so the hit target is
 * the row, not a 20px circle.
 */
export default function OptionGrid({
  options = [],
  selectedValue,
  onChange,
  columns = 2,
  className = '',
  groupLabel,
}) {
  const gridClass = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-3',
    4: 'grid-cols-2 sm:grid-cols-4',
  }[columns] || 'grid-cols-1'

  // Every grid gets its own radio name. Deriving it from the label looked
  // fine until two grids on one step both had no label (the Income step
  // asks about withholding and about bonuses) — they then shared one HTML
  // radio group, so answering the second question silently unchecked the
  // first, and the browser's one-per-name rule fought React's controlled
  // `checked` until neither would stay selected.
  const name = useId()

  // max-w-3xl rather than filling the card: a row that runs the full
  // width of a desktop page puts the radio and a three-word label at
  // opposite ends of the screen, and makes a description line too long to
  // read comfortably.
  return (
    <div role="radiogroup" aria-label={groupLabel} className={`grid max-w-3xl gap-3 ${gridClass} ${className}`}>
      {options.map((option) => (
        <label
          key={String(option.value)}
          className="flex cursor-pointer items-start gap-3.5 rounded-xl border-2 border-primary-200 bg-white p-4 transition-colors hover:border-primary-300 has-[:checked]:border-accent-green-600 has-[:checked]:bg-accent-green-50"
        >
          <input
            type="radio"
            name={name}
            className="peer sr-only"
            checked={selectedValue === option.value}
            onChange={() => onChange(option.value)}
          />
          <span
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-primary-400 bg-white transition-all peer-checked:border-[7px] peer-checked:border-accent-green-600 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-green-600 peer-focus-visible:ring-offset-2"
          />
          <span className="min-w-0">
            {option.icon && <span className="mb-2 block text-primary-700">{option.icon}</span>}
            <span className="block text-[15px] font-bold leading-snug text-primary-900">{option.label}</span>
            {option.description && (
              <span className="mt-1 block text-sm leading-relaxed text-primary-600">{option.description}</span>
            )}
          </span>
        </label>
      ))}
    </div>
  )
}
