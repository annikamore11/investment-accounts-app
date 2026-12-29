'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, Wallet } from 'lucide-react'
import { formatCents, getTakeHomeBreakdown, parseBalanceCents } from '@/utils/paycheckPlan'
import { checkInDraft, currentSpendingCheck, localDay, needsCashFlowHelp, paydayWindow, refillMonths, spendingSummary } from '@/utils/paydayCashFlow'
import PaydayCheck, { Amount } from './PaydayCheck'

const situations = [
  ['unexpected', 'I had a big one-time expense'],
  ['usual', 'Most months feel tight'],
  ['unsure', 'I’m not sure where it goes'],
]

const paymentSources = [
  ['card', 'Credit card'],
  ['savings', 'Savings'],
  ['both', 'Card and savings'],
  ['checking', 'Checking'],
]

const dateLabel = date => new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

function nextStep(draft, flow, result) {
  if (draft.situation === 'unexpected') {
    if (draft.source === 'card') return ['Check the charge in Cards', 'If the purchase is still unpaid, include it in your current card balance. It only belongs in the remaining statement amount if it’s already on that bill. Leave it off Bills and Essentials so it’s counted once.']
    if (draft.source === 'checking') return ['Check your available balance', 'If the cost has already come out of checking, you’re done. If it hasn’t, include the upcoming withdrawal in Bills.']
    const months = refillMonths(draft.refill, draft.monthly)
    if (months) return ['Rebuild your savings', 'At ' + formatCents(parseBalanceCents(draft.monthly)) + ' a month, replacing ' +
      formatCents(parseBalanceCents(draft.refill)) + ' would take about ' + months.toLocaleString('en-US') + (months === 1 ? ' month.' : ' months.') +
      ' This assumes steady deposits after your bills and card payments.']
    if (!draft.source) return ['Review the one-time expense', 'Check how you paid for it so you can account for the cost once.']
    return ['Rebuild your savings', 'Enter both amounts for a rough timeline, or leave both blank to skip this estimate.']
  }
  if (draft.situation === 'unsure') return ['Check again on payday', 'Compare the bills that actually cleared with this list. Update checking and unpaid card purchases together so you can see what changed.']
  if (flow.status === 'shortfall') return ['Start with your monthly gap', 'Your snapshot shows a gap of ' + formatCents(-flow.availableCents) +
    ' a month. Review your biggest recurring costs and scheduled transfers before adding a new savings goal.']
  if (draft.situation === 'usual' || flow.status === 'balanced') return ['Build a little breathing room', 'Try a small cushion, even $10. Enter it above to see if it fits. If bills bunch up before payday, ask whether you can move a due date.']
  if (result?.remaining <= 0) return ['Review the next few bills', 'Check which bills need to clear before payday. If a payment won’t fit, contact the provider early to discuss options.']
  return ['Check again on payday', 'Update your balances when your next deposit arrives.']
}

export function SpendingPrompt({ data, onOpen }) {
  const result = currentSpendingCheck(data.paydayCheck)
  const detail = result ? formatCents(Math.abs(result.remaining)) + (result.remaining < 0 ? ' gap' : ' left to spend') + ' until ' + dateLabel(data.paydayCheck.payday)
    : 'A one-time estimate before payday. Skip it without changing your plan.'
  return <button type="button" onClick={onOpen}
    className="action-plan flex min-h-14 w-full items-center gap-3 border-t border-chrome-border py-4 text-left text-plan-action">
    <Wallet className="size-5 shrink-0" aria-hidden="true" />
    <span className="flex-1 text-sm font-semibold">How much can I still spend? <span className="font-normal text-canvas-muted">(optional)</span>
      <span className="mt-1 block text-[13px] font-normal text-canvas-muted">{detail}</span>
    </span>
    <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
  </button>
}

function Recovery({ draft, update, flow, result, needsHelp, confirmed, reviewCards }) {
  const [expanded, setExpanded] = useState(!!draft.situation)
  const [title, detail] = nextStep(draft, flow, result)
  const source = draft.source || (draft.refill || draft.monthly ? 'savings' : '')
  const monthlyRoom = confirmed ? getTakeHomeBreakdown(flow, confirmed.allocations).bufferCents : flow.availableCents
  if (!expanded && !needsHelp && !result.carrying) return (
    <button type="button" className="guide-link" onClick={() => setExpanded(true)}>
      Had a big expense or feeling stretched? <ChevronRight className="size-4" aria-hidden="true" />
    </button>
  )
  return <section className="space-y-4 rounded-xl border border-chrome-border bg-chrome-panel p-5 text-sm text-canvas-text">
    <fieldset className="space-y-2">
      <legend className="mb-2 text-base font-semibold text-canvas-heading">How does this month feel? <span className="text-sm font-normal text-canvas-muted">(optional)</span></legend>
      {situations.map(([value, label]) => <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-chrome-border px-3 has-checked:border-plan-action has-checked:bg-plan-highlight-surface">
        <input type="radio" className="size-4 accent-plan-action" name="situation" checked={draft.situation === value}
          onChange={() => update({ situation: value, source: '', refill: '', monthly: '' })} />
        {label}
      </label>)}
      {draft.situation && <button type="button" className="guide-link" onClick={() => update({ situation: '', source: '', refill: '', monthly: '' })}>Clear answer</button>}
    </fieldset>
    {draft.situation === 'unexpected' && <>
      <fieldset>
        <legend className="mb-2 font-semibold text-canvas-heading">How did you cover the expense?</legend>
        <div className="grid grid-cols-2 gap-2">
          {paymentSources.map(([key, label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-chrome-border px-3 has-checked:border-plan-action has-checked:bg-plan-highlight-surface">
            <input type="radio" name="source" className="size-4 shrink-0 accent-plan-action" checked={source === key}
              onChange={() => update({ source: key, refill: '', monthly: '' })} />
            {label}
          </label>)}
        </div>
      </fieldset>
      {(source === 'savings' || source === 'both') && <>
        {source === 'both' && <p>Include the unpaid card portion in Cards. Only the money you took from savings goes here.</p>}
        <Amount label="Savings to replace" value={draft.refill} onChange={refill => update({ refill })}
          hint="Enter what you took out of savings for this expense." />
        <Amount label="Cash you can put back each month" value={draft.monthly} onChange={monthly => update({ monthly })}
          hint="Use take-home pay left after bills, card payments and other commitments. Available credit is borrowed money." />
        {flow.status !== 'unknown' && (monthlyRoom > 0 ? <p className="leading-relaxed text-canvas-muted">
          Your {confirmed ? 'paycheck plan' : 'monthly budget'} shows {formatCents(monthlyRoom)} left per month. Allow for any card payments or other expenses missing from that plan.
        </p> : <p className="text-canvas-muted">Your monthly plan has no extra cash right now. You can leave both fields blank.</p>)}
      </>}
    </>}
    {(draft.situation !== 'unexpected' || source) && <div>
      <h3 className="font-semibold text-plan-action">{title}</h3>
      <p className="mt-1 leading-relaxed">{detail}</p>
    </div>}
    {draft.situation === 'unexpected' && (source === 'card' || source === 'both') &&
      <button type="button" className="guide-link" onClick={reviewCards}><ArrowLeft className="size-4" /> Review card details</button>}
    {(result.carrying || (result.cardReserve > 0 && result.remaining + result.buffer < 0)) && <p className="leading-relaxed">If you may miss a minimum payment, contact the card issuer as soon as possible. <a className="font-medium text-plan-action underline underline-offset-2" href="https://www.consumerfinance.gov/ask-cfpb/what-should-i-do-if-i-cant-pay-my-credit-card-bills-en-1697/" target="_blank" rel="noreferrer">See CFPB guidance</a></p>}
  </section>
}

export default function SpendingCheck({ data, flow, confirmed, onUpdate, onBack, backLabel }) {
  const saved = data.paydayCheck
  const today = localDay()
  const [draft, setDraft] = useState(() => checkInDraft(saved, today))
  const update = fields => setDraft({ ...draft, ...fields })
  const period = draft && paydayWindow(today, draft.payday, data.expenseBreakdown)
  const result = period && spendingSummary(draft, today)
  const ready = result?.remaining != null
  const needsHelp = needsCashFlowHelp(flow, confirmed, result)
  const estimateIncomplete = (draft?.monthly || draft?.refill) && !refillMonths(draft.refill, draft.monthly)
  const saveButton = (
    <button type="button" className="plan-action disabled:opacity-50" disabled={!ready || !!estimateIncomplete}
      onClick={() => { onUpdate('paydayCheck', { ...draft, asOf: localDay() }); onBack() }}>Save check-in <ArrowRight className="size-4" /></button>
  )
  return <div className="spending-check action-plan plan-type mx-auto max-w-[60rem] scroll-mt-5 pb-10">
    <header className="guide-header flex flex-wrap items-center justify-between gap-x-4">
      <h1 className="text-base! font-semibold text-canvas-heading"><Wallet className="size-5 shrink-0" aria-hidden="true" /> How much can I still spend?</h1>
      <button type="button" className="guide-link" onClick={onBack}><ArrowLeft className="size-4" /> {backLabel}</button>
    </header>
    {saved && saved.asOf !== today && <p className="my-3 text-sm text-canvas-muted">Your last check was {dateLabel(saved.asOf)}. Refresh your balances, remove cleared payments and check your dates.</p>}
    <PaydayCheck key={saved ? 'saved' : 'new'} rentAmount={data.expenseBreakdown?.rent} {...{ draft, period, result, saveButton }} onChange={setDraft}>
      {reviewCards => <>
        <Recovery {...{ draft, update, flow, result, needsHelp, confirmed, reviewCards }} />
        {estimateIncomplete && <p role="alert" className="text-sm text-plan-warning">Enter two positive amounts for the estimate or leave both blank.</p>}
        <p className="text-sm text-canvas-muted">This estimate is separate from your plan. Saving it replaces your last estimate.</p>
      </>}
    </PaydayCheck>
    {saved && <button type="button" className="guide-link mt-4" onClick={() => { onUpdate('paydayCheck', null); setDraft(null) }}>Remove saved check-in</button>}
  </div>
}
