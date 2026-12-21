'use client'

import { useState } from 'react'
import { ArrowRight, Compass } from 'lucide-react'
import { RetirementSavingsAmount } from './ui/SavingsAmount'
import { parseBalanceCents } from '@/utils/paycheckPlan'
import OptionGrid from './ui/OptionGrid'
import { FOCUS_OPTIONS, FOUNDATION_SECTIONS, getFocusLabel } from '@/utils/planFocus'

function FocusChooser({ focus, retirementBalanceCents, goalName, onSave, onCancel }) {
  const [draft, setDraft] = useState(focus ?? {})
  const change = (field, value) => setDraft((current) => ({ ...current, [field]: value }))
  const [balance, setBalance] = useState(retirementBalanceCents == null ? '' : String(retirementBalanceCents / 100))
  const balanceCents = parseBalanceCents(balance)
  const balanceValid = draft.kind !== 'retirement' || balance === '' || balanceCents != null
  const age = draft.retirementAge || ''
  const ageIsValid = draft.kind !== 'retirement' || !age || (Number(age) >= 18 && Number(age) <= 120)
  const options = FOCUS_OPTIONS.map((option) => option.value === 'goal' && goalName
    ? { ...option, description: `Keep working toward ${goalName}.` }
    : option)

  return (
    <form
      className="rounded-xl bg-primary-50 p-4 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (getFocusLabel(draft) && ageIsValid && balanceValid) {
          onSave({ planFocus: draft, ...(draft.kind === 'retirement' ? { retirementBalanceCents: balanceCents } : {}) })
        }
      }}
      aria-labelledby="focus-question"
    >
      <h2 id="focus-question" className="text-xl font-semibold tracking-tight text-primary-900">What matters most to you right now?</h2>
      <p className="mt-1.5 text-sm text-primary-700">Choose one focus for your next step. You can change it any time.</p>
      <OptionGrid className="mt-4" options={options} selectedValue={draft.kind} onChange={(kind) => change('kind', kind)} groupLabel="Your focus" />

      {draft.kind === 'security' && (
        <label className="mt-4 block text-sm font-semibold text-primary-800">
          How much backup could you rely on if your income stopped? <span className="font-normal text-primary-600">(optional)</span>
          <select className="mt-2 block w-full max-w-md rounded-lg border border-primary-300 bg-white p-2.5" value={draft.backup || ''} onChange={(event) => change('backup', event.target.value)}>
            <option value="">Skip for now</option>
            <option value="limited">I’d mostly rely on my own savings</option>
            <option value="reliable">I have reliable backup outside my savings</option>
          </select>
        </label>
      )}

      {draft.kind === 'retirement' && (
        <div className="mt-4">
          <label className="block text-sm font-semibold text-primary-800">
            At what age would you like work to become optional? <span className="font-normal text-primary-600">(optional)</span>
            <input
              className="mt-2 block w-28 rounded-lg border border-primary-300 bg-white p-2.5"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 60"
              maxLength={3}
              value={age}
              aria-invalid={!ageIsValid}
              aria-describedby={!ageIsValid ? 'focus-age-hint' : undefined}
              onChange={(event) => change('retirementAge', event.target.value.replace(/\D/g, ''))}
            />
          </label>
          {!ageIsValid && <p id="focus-age-hint" className="mt-1 text-sm text-rust-700">Enter an age between 18 and 120.</p>}
          <div className="mt-4 max-w-xl">
            <RetirementSavingsAmount value={balance} onChange={setBalance} />
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className="plan-action bg-accent-green-700 text-white disabled:opacity-50" type="submit" disabled={!draft.kind || !ageIsValid || !balanceValid}>Save my focus</button>
        {onCancel && <button type="button" className="px-3 py-2.5 text-sm font-semibold text-primary-700" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}

export default function PlanFocusCard({ focus, retirementBalanceCents, goalName, canChooseFocus, recommendation, onSave, onOpen }) {
  const [editing, setEditing] = useState(false)
  const focusLabel = getFocusLabel(focus)
  if (canChooseFocus && (editing || (!focusLabel && !recommendation))) {
    return (
      <FocusChooser
        focus={focus}
        retirementBalanceCents={retirementBalanceCents}
        goalName={goalName}
        onSave={(fields) => { onSave(fields); setEditing(false) }}
        onCancel={focusLabel || recommendation ? () => setEditing(false) : undefined}
      />
    )
  }

  if (!recommendation) return null
  const startingPoint = recommendation.assessment && (
    <p className="text-balance text-xs text-canvas-muted">
      Check your starting point <span className="whitespace-nowrap">· {recommendation.assessment} of {FOUNDATION_SECTIONS.length}</span>
    </p>
  )

  return (
    <section aria-labelledby="home-focus-title" className="plan-surface @container border border-chrome-border">
      <div className="mb-2 flex items-center justify-between gap-x-3">
        {focusLabel ? (
          <div className="flex items-center gap-2 text-sm text-canvas-muted">
            <Compass className="size-4 shrink-0 text-plan-action" aria-hidden="true" />
            <span>{focus?.kind === 'auto' ? 'Your guided focus' : focusLabel}</span>
          </div>
        ) : startingPoint}
        {canChooseFocus && <button type="button" onClick={() => setEditing(true)} className="-my-2 -mr-2 ml-auto min-h-11 shrink-0 rounded-md px-2 text-xs text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading @xl:text-sm">
          {focusLabel ? 'Change focus' : 'Choose a focus'}
        </button>}
      </div>
      <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <div className="min-w-0">
          {focusLabel && startingPoint}
          <h2 id="home-focus-title" className="text-xl font-semibold tracking-tight text-canvas-heading">{recommendation.title}</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-canvas-muted">{recommendation.reason}</p>
        </div>
        <button type="button" onClick={() => onOpen(recommendation)} className="plan-action @2xl:max-w-[40%] @2xl:shrink-0">
          {recommendation.action} <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
