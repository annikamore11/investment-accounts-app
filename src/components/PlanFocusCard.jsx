'use client'

import { useState } from 'react'
import { ArrowRight, Compass } from 'lucide-react'
import OptionGrid from './ui/OptionGrid'
import { getFocusOptions, FOUNDATION_SECTIONS, getFocusLabel } from '@/utils/planFocus'

export function FocusChooser({ data, cashflow, retirementKnown, onSave, onCancel, guided = false }) {
  const focus = data.planFocus
  const tight = ['balanced', 'shortfall'].includes(cashflow.status)
  const options = getFocusOptions(data, cashflow, retirementKnown)
  const [draft, setDraft] = useState(() => options.some(option => option.value === focus?.kind) ? focus : { ...focus, kind: null })
  const change = (field, value) => setDraft((current) => ({ ...current, [field]: value }))

  return (
    <form
      className={guided ? 'guided-focus' : 'rounded-xl bg-primary-50 p-4 sm:p-6'}
      onSubmit={(event) => {
        event.preventDefault()
        if (draft.kind) onSave({ planFocus: draft })
      }}
      aria-labelledby="focus-question"
    >
      <h2 id="focus-question" className="text-xl font-semibold tracking-tight text-primary-900">What should come first?</h2>
      <p className="mt-2 text-sm text-primary-700">
        {tight ? 'We’ll start with your bills and everyday spending. You can decide on a savings goal later.'
          : data.paycheckPlan ? 'Choose a focus, then review your saved amounts in your paycheck plan.'
          : 'Pick where more of your paycheck should go. You can adjust the suggested amounts before you confirm.'}
      </p>
      <OptionGrid columns={1} className="mt-5 [&_label]:justify-start! [&_label]:text-left! [&_label>span]:wrap-anywhere"
        options={options} selectedValue={draft.kind} onChange={(kind) => change('kind', kind)} groupLabel="Your focus" />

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

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className="plan-action bg-accent-green-700 text-white disabled:opacity-50" type="submit" disabled={!draft.kind}>{guided ? 'Finish priorities' : 'Save my focus'}</button>
        {onCancel && <button type="button" className="px-3 py-2.5 text-sm font-semibold text-primary-700" onClick={onCancel}>{guided ? 'Back' : 'Cancel'}</button>}
      </div>
    </form>
  )
}

export default function PlanFocusCard({ data, cashflow, retirementKnown, canChooseFocus, recommendation, onSave, onOpen }) {
  const [editing, setEditing] = useState(false)
  const focus = data.planFocus
  const focusLabel = getFocusLabel(focus, data.investingGoals?.[0]?.name)
  if (canChooseFocus && (editing || (!focusLabel && !recommendation))) {
    return (
      <FocusChooser
        {...{ data, cashflow, retirementKnown }}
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
