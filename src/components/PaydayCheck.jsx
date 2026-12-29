'use client'

import { useState } from 'react'
import { ChevronDown, Plus, X } from 'lucide-react'
import { formatCents, parseBalanceCents } from '@/utils/paycheckPlan'
import { localDay, paymentTiming } from '@/utils/paydayCashFlow'

const field = 'min-w-0 rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-base text-canvas-heading'

function Amount({ label, value, onChange, hint }) {
  const invalid = value.trim() !== '' && parseBalanceCents(value) === null
  return (
    <div>
      <label className="flex items-center justify-between gap-3">
        {label}
        <span className="relative w-28 shrink-0 sm:w-36">
          <span aria-hidden="true" className="absolute left-3 top-2.5 text-canvas-muted">$</span>
          <input type="text" inputMode="decimal" autoComplete="off" value={value} aria-invalid={invalid}
            className={`${field} w-full pl-7 text-right tabular-nums`} onChange={event => onChange(event.target.value)} />
        </span>
      </label>
      {invalid ? <p className="mt-1 text-plan-warning">Enter a dollar amount of $0 or more, with up to two decimal places.</p>
        : hint && <p className="mt-1 text-[13px] text-canvas-muted">{hint}</p>}
    </div>
  )
}

const paymentLabels = { rent: 'Rent or mortgage', card: 'Credit card', other: 'Other bill or transfer' }

function Payment({ payment, label, payday, onEdit, onRemove }) {
  const timing = paymentTiming(payment, payday, localDay())
  const sameDay = payment.date === payday
  return (
    <fieldset className="min-w-0 space-y-2 rounded-lg border border-chrome-border p-3">
      <legend className="sr-only">{label}</legend>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-canvas-heading">{label}</span>
        <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className="-m-1 rounded-md p-2 hover:bg-chrome-hover">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap items-end gap-2 sm:gap-5">
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          Leaves checking
          <input type="date" value={payment.date} className={`${field} w-full`}
            onChange={event => onEdit({ date: event.target.value, payFirst: false })} />
        </label>
        <div className="w-full sm:w-auto">
          <Amount label="Amount" value={payment.amount} onChange={amount => onEdit({ amount })} />
        </div>
      </div>
      {timing === 'past' && <p className="text-plan-warning">Choose today or later. Remove this payment if it’s already deducted.</p>}
      {sameDay && (
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={!!payment.payFirst} className="mt-0.5 size-4 shrink-0 accent-plan-action"
            onChange={event => onEdit({ payFirst: event.target.checked })} />
          I know my paycheck will be available before this payment.
        </label>
      )}
      {timing === 'after' && <p className="text-canvas-muted">After your deposit · excluded from this total</p>}
      {sameDay && !payment.payFirst && <p className="text-plan-action">Included in case this payment goes through first.</p>}
    </fieldset>
  )
}

export default function PaydayCheck({ rentAmount, draft, period, result, onChange }) {
  const [open, setOpen] = useState(false)
  const { payday = '', payments = [], spending = '', balance = '', useEstimate = false } = draft ?? {}
  const update = changes => onChange({ ...draft, ...changes })
  const addPayment = type => {
    const amount = type === 'rent' && rentAmount > 0 ? String(rentAmount) : ''
    update({ payments: [...payments, { type, amount, date: '', id: crypto.randomUUID() }] })
  }
  const short = result?.remaining < 0
  const paydayLabel = period && new Date(payday + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

  return (
    <section className="rounded-xl border border-chrome-border bg-chrome-panel px-4 text-sm text-canvas-text">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 py-4 text-left font-semibold text-canvas-heading">
        <span className="flex-1">Needed before next payday
          {period && <span className="block text-[13px] font-normal text-canvas-muted">Until {paydayLabel} · {period.days} {period.days === 1 ? 'day' : 'days'}</span>}
        </span>
        <span aria-live="polite" className="max-w-1/2 text-plan-action tabular-nums wrap-anywhere">
          {result ? formatCents(result.needed) : open ? '' : draft ? 'Finish' : 'Calculate'}
        </span>
        <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-4 border-t border-chrome-border py-4">
          <label className="flex flex-wrap items-center justify-between gap-2">
            Next payday
            <input type="date" value={payday} className={`${field} max-w-full`} onChange={event => update({
              payday: event.target.value, payments: payments.map(payment => ({ ...payment, payFirst: false })),
              ...(useEstimate && { useEstimate: false, spending: '' }),
            })} />
          </label>
          {payday && !period && <p role="alert" className="text-plan-warning">Choose a payday after today.</p>}
          {period && <>
            <div className="space-y-2">
              <h3 className="font-semibold text-canvas-heading">What’s coming out of checking?</h3>
              <p className="text-canvas-muted">Add each bill or transfer by withdrawal date. We count rent and other payments on {paydayLabel} unless you know your pay will be available first.</p>
              <p className="text-canvas-muted">For each credit card, enter the payment you’ll make from checking. Skip individual card purchases.</p>
            </div>
            {payments.map((payment, index) => {
              const number = payments.slice(0, index + 1).filter(item => item.type === payment.type).length
              const label = paymentLabels[payment.type] + (payment.type === 'rent' ? '' : ` ${number}`)
              return <Payment key={payment.id} payment={payment} label={label} payday={payday}
                onEdit={changes => update({ payments: payments.map(item => item === payment ? { ...item, ...changes } : item) })}
                onRemove={() => update({ payments: payments.filter(item => item !== payment) })} />
            })}
            <div className="flex flex-wrap gap-2">
              {Object.entries(paymentLabels).map(([type, label]) => (
                type === 'rent' && payments.some(payment => payment.type === type) ? null :
                  <button key={type} type="button" onClick={() => addPayment(type)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-chrome-border px-2 font-medium text-plan-action hover:bg-chrome-hover">
                    <Plus className="size-4" aria-hidden="true" /> {label}
                  </button>
              ))}
            </div>
            <div className="border-t border-chrome-border pt-4">
              <Amount label="Everyday spending from checking" value={spending} onChange={spending => update({ spending, useEstimate: false })}
                hint={`Include debit purchases and cash withdrawals before your ${paydayLabel} deposit. Enter $0 if you’ll use only credit cards.`} />
              {period.estimate && spending === '' && <button type="button" className="mt-2 text-left text-[13px] font-medium text-plan-action"
                onClick={() => update({ spending: String(period.estimate), useEstimate: true })}>
                Use {formatCents(period.estimate * 100)} estimate for food and transportation
              </button>}
            </div>
            <Amount label="Checking balance (optional)" value={balance} onChange={balance => update({ balance })}
              hint="Use your available balance now. Skip payments already deducted." />
          </>}
          <div className="flex items-center justify-between gap-4">
            <a className="text-[13px] text-canvas-muted underline underline-offset-2" target="_blank" rel="noreferrer"
              href="https://files.consumerfinance.gov/f/documents/cfpb_your-money-your-goals_cash_flow_budget_tool_2018-11_ADA.pdf">CFPB cash flow worksheet</a>
            {draft && <button type="button" onClick={() => onChange(null)} className="font-medium text-plan-action">Clear</button>}
          </div>
        </div>
      )}
      {result && (open || result.remaining !== null) && (
        <p role="status" className={`pb-4 ${short ? 'text-plan-warning' : 'text-canvas-muted'}`}>
          {short ? `You’re ${formatCents(-result.remaining)} short. Review upcoming transfers and bills before payday.`
            : result.remaining === null ? `Keep ${formatCents(result.needed)} in checking until your ${paydayLabel} deposit.`
              : `${formatCents(result.remaining)} projected in checking just before your ${paydayLabel} deposit.`}
        </p>
      )}
      {draft && !result && <p role="status" className="pb-4 text-canvas-muted">Finish or clear this check before confirming your plan.</p>}
    </section>
  )
}
