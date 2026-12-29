'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react'
import { formatCents, parseBalanceCents } from '@/utils/paycheckPlan'
import { formatRetirementRate } from '@/utils/retirementMath'
import { implementationFields } from '@/utils/planStatus'

const choices = [
  ['all', 'Yes, I’m following my plan'],
  ['some', 'Partially, I’m still making changes'],
  ['none', 'Not yet, I’m planning ahead'],
]
const labels = { all: 'Following my plan', some: 'Partially following my plan', none: 'Planning ahead' }

export function PlanStatusLink({ report, onOpen }) {
  if (!report.items.length) return null
  return <button type="button" onClick={() => onOpen('implementation')}
    className="action-plan flex w-full flex-wrap items-center justify-between gap-x-5 gap-y-1 rounded-2xl border border-chrome-border bg-chrome-panel px-5 py-4 text-left hover:bg-chrome-hover">
    <span>
      <span className="block text-sm text-canvas-muted">Paycheck plan</span>
      <span className="font-semibold text-canvas-heading">{labels[report.status] || 'Have you started following your plan?'}</span>
    </span>
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-plan-action">
      {report.status ? 'Update status' : 'Check in'} <ChevronRight className="size-4" aria-hidden="true" />
    </span>
  </button>
}

const dollars = cents => String(cents / 100)
export default function PlanStatus({ report, data, cashflow, onUpdate, onExit }) {
  const { items } = report
  const [choice, setChoice] = useState(report.status)
  const [entries, setEntries] = useState(() => Object.fromEntries(items.map(item =>
    [item.id, item.current !== item.baseline ? dollars(item.current) : null]
  )))
  const partial = choice === 'some'
  const amounts = Object.fromEntries(items.map(({ id, amount, baseline }) =>
    [id, choice === 'all' ? amount : partial && entries[id] != null ? parseBalanceCents(entries[id]) : baseline]
  ))
  const valid = choice && items.every(({ id }) => amounts[id] != null)
    && (!partial || (items.some(item => amounts[item.id] !== item.baseline)
      && items.some(item => amounts[item.id] !== item.amount)))
  const submit = event => {
    event.preventDefault()
    if (!valid) return
    onUpdate(implementationFields(data, items, amounts))
    onExit()
  }
  return <form onSubmit={submit} className="plan-type action-plan mx-auto max-w-[42rem] space-y-5 pb-10">
    <button type="button" className="guide-link" onClick={onExit}><ArrowLeft className="size-4" /> Back to dashboard</button>
    <header>
      <p className="mb-3 text-sm font-semibold text-plan-action">Paycheck plan check-in</p>
      <h1 className="font-display text-3xl text-balance text-canvas-heading sm:text-4xl">Have you started following your paycheck plan?</h1>
      <p className="mt-3 leading-relaxed text-canvas-muted">Tell us which changes you’ve made. We’ll use your answer for your progress and score. You can update it anytime.</p>
    </header>
    <details className="rounded-xl border border-chrome-border bg-chrome-panel px-4 text-sm">
      <summary className="cursor-pointer py-3 font-semibold text-plan-action">Compare monthly amounts</summary>
      <table className="mb-3 w-full text-right tabular-nums">
        <thead><tr><th className="text-left">Contribution</th><th>Current</th><th>Planned</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id} className="border-t border-chrome-border">
          <th scope="row" className="py-2 pr-2 text-left font-normal wrap-anywhere">{item.label}</th>
          <td className="px-1">{item.reported || item.id === 'roth' ? formatCents(item.current) : '—'}</td>
          <td>{formatCents(item.amount)}</td>
        </tr>)}</tbody>
      </table>
      {items.some(item => !item.reported && item.id !== 'roth') &&
        <p className="pb-3 text-canvas-muted">A dash means you haven’t reported a current amount yet.</p>}
    </details>
    <fieldset className="space-y-3">
      <legend className="sr-only">Paycheck plan status</legend>
      {choices.map(([value, label]) => <label key={value}
        className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-chrome-border bg-chrome-panel px-4 py-3 font-medium text-canvas-heading has-checked:border-plan-action has-checked:bg-plan-highlight-surface">
        <input type="radio" name="status" checked={choice === value} onChange={() => setChoice(value)}
          className="size-5 shrink-0 accent-plan-action" />
        {label}
      </label>)}
    </fieldset>
    {partial && <fieldset className="rounded-xl border border-chrome-border bg-chrome-panel px-4">
      <legend className="sr-only">Contributions you’ve started</legend>
      <p className="mt-4 font-semibold">Which changes have you made?</p>
      <p className="mt-1 mb-3 text-sm text-canvas-muted">Select each one you’ve started. Adjust the monthly amount if it differs from your plan.</p>
      {items.map(({ id, label, amount }) => <div key={id} className="border-t border-chrome-border py-3">
        <label className="flex cursor-pointer items-center gap-3">
          <input className="size-5 shrink-0 accent-plan-action" type="checkbox" checked={entries[id] != null}
            onChange={event => setEntries({ ...entries, [id]: event.target.checked ? dollars(amount) : null })} />
          <span className="flex-1 wrap-anywhere">{label}</span>
          <span className="text-sm text-canvas-muted">{formatCents(amount)} planned</span>
        </label>
        {entries[id] != null && <div className="mt-3 ml-8 flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor={'current-' + id}>Currently per month ($)</label>
          <input id={'current-' + id} inputMode="decimal" aria-label={label + ' currently per month in dollars'}
            className="w-32 rounded-lg border border-chrome-border bg-chrome p-2 text-base text-canvas-heading"
            value={entries[id]} onChange={event => setEntries({ ...entries, [id]: event.target.value })} />
          {id === 'tax' && amounts[id] != null && cashflow.gross > 0 && <span>{formatRetirementRate(amounts[id] / cashflow.gross)} of gross pay</span>}
          {amounts[id] == null && <span role="alert">Enter a dollar amount with up to two decimal places.</span>}
        </div>}
      </div>)}
      {!valid && <p className="mb-4 text-sm text-canvas-muted">If you’re following every amount, choose Yes. If none have changed, choose Not yet.</p>}
    </fieldset>}
    <p className="text-sm text-canvas-muted">We’ll keep counting contributions you previously reported. This check-in won’t move money or change your transfers.</p>
    <button type="submit" disabled={!valid} className="plan-action disabled:opacity-50">Save and go home <ArrowRight className="size-4" /></button>
  </form>
}
