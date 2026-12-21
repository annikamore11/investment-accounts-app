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
 * Options share any extra space in the final row so each row fills the card.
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
  const columnClass = {
    2: 'sm:[--option-columns:2]',
    3: 'sm:[--option-columns:3]',
    4: '[--option-columns:2] sm:[--option-columns:4]',
  }[columns] || ''

  // Every grid gets its own radio name. Deriving it from the label looked
  // fine until two grids on one step both had no label (the Income step
  // asks about withholding and about bonuses) — they then shared one HTML
  // radio group, so answering the second question silently unchecked the
  // first, and the browser's one-per-name rule fought React's controlled
  // `checked` until neither would stay selected.
  const name = useId()

  return (
    <div
      role="radiogroup"
      aria-label={groupLabel}
      className={`flex w-full flex-wrap gap-(--option-gap) [--option-gap:--spacing(3)] ${columnClass} ${className}`}
    >
      {options.map((option) => (
        <label
          key={String(option.value)}
          className="flex min-h-14 min-w-0 grow basis-[calc((100%+var(--option-gap))/var(--option-columns,1)-var(--option-gap))] cursor-pointer items-center justify-center gap-3 rounded-lg border border-primary-300 bg-onboarding-field p-3 text-center transition-colors hover:border-accent-green-400 has-[:checked]:border-accent-green-600 has-[:checked]:bg-accent-green-50 sm:p-4"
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
            className="h-5 w-5 shrink-0 rounded-full border-2 border-primary-500 bg-onboarding-field transition-colors peer-checked:border-[6px] peer-checked:border-accent-green-600 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-green-600 peer-focus-visible:ring-offset-2"
          />
          <span className="min-w-0">
            {option.icon && <span className="mb-2 grid place-items-center text-primary-700">{option.icon}</span>}
            <span className="block text-base font-semibold leading-snug text-primary-900">{option.label}</span>
            {option.description && (
              <span className="mt-1 block text-sm leading-snug text-primary-600">{option.description}</span>
            )}
          </span>
        </label>
      ))}
    </div>
  )
}
