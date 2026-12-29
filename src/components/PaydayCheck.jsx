'use client'

import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Plus, X } from 'lucide-react'
import { formatCents, parseBalanceCents } from '@/utils/paycheckPlan'
import { cardBreakdown, checkingCents, checkSteps, firstOpenCheckStep, localDay, paymentTiming } from '@/utils/paydayCashFlow'
import GuideSteps from './GuideSteps'

const field = 'min-w-0 rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-base text-canvas-heading'

export function Amount({ label, value, onChange, hint, checking = false }) {
  const description = useId()
  const invalid = value.trim() !== '' && (checking ? checkingCents(value) : parseBalanceCents(value)) === null
  return (
    <div>
      <label className="flex items-center justify-between gap-3">
        {label}
        <span className="relative w-28 shrink-0 sm:w-36">
          <span aria-hidden="true" className="absolute left-3 top-2.5 text-canvas-muted">$</span>
          <input type="text" inputMode={checking ? 'text' : 'decimal'} autoComplete="off" value={value} aria-invalid={invalid}
            aria-label={label} aria-describedby={invalid || hint ? description : undefined}
            onChange={event => onChange(event.target.value)} className={field + ' w-full pl-7 text-right tabular-nums'} />
        </span>
      </label>
      {invalid ? <p id={description} className="mt-1 text-plan-warning">Enter {checking ? 'a dollar amount' : '$0 or more'} with up to two decimal places.</p>
        : hint && <p id={description} className="mt-1 text-[13px] leading-relaxed text-canvas-muted">{hint}</p>}
    </div>
  )
}

const paymentLabels = { card: 'Credit card', rent: 'Rent or mortgage', other: 'Other bill or transfer' }

function PaymentDate({ payment, payday, onEdit }) {
  const timing = paymentTiming(payment, payday, localDay())
  const card = payment.type === 'card'
  return <>
    <label className="flex flex-wrap items-center justify-between gap-2">
      {card ? 'Payment due date' : 'Leaves checking'}
      <input type="date" value={payment.date ?? ''} className={field + ' max-w-full'} min={localDay()}
        onChange={event => onEdit({ date: event.target.value, payFirst: false })} />
    </label>
    {card && <p className="text-[13px] text-canvas-muted">Use the due date on your bill. If you’ve scheduled an earlier payment, enter the day it leaves checking instead.</p>}
    {timing === 'past' && <p className="text-plan-warning">Choose today or later. Remove payments already deducted.</p>}
    {payment.date === payday && <>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={!!payment.payFirst} className="mt-0.5 size-4 shrink-0 accent-plan-action"
          onChange={event => onEdit({ payFirst: event.target.checked })} />
        I know my paycheck will arrive before this payment.
      </label>
      {!payment.payFirst && <p className="text-plan-action">We count this payment in case it goes through first.</p>}
    </>}
  </>
}

function Withdrawal({ payment, payday, onEdit }) {
  return <>
    <PaymentDate {...{ payment, payday, onEdit }} />
    {paymentTiming(payment, payday, localDay()) === 'after'
      ? <p className="text-canvas-muted">Your deposit comes first, so we’ll leave this payment out.</p>
      : <Amount label="Amount" value={payment.amount ?? ''} onChange={amount => onEdit({ amount })}
        hint="Enter the amount that will leave checking on this date." />}
  </>
}

function CardFields({ payment, payday, onEdit }) {
  const current = parseBalanceCents(payment.current)
  const statement = parseBalanceCents(payment.statement)
  const mismatch = current !== null && statement > current
  const parts = cardBreakdown(payment, payday)
  return <>
    <Amount label="Current balance" value={payment.current} onChange={current => onEdit({ current })}
      hint="What you owe on the card today. Include pending purchases only if they’re missing from this total. Leave out available credit." />
    <Amount label="Remaining statement balance" value={payment.statement}
      onChange={statement => onEdit({ statement })}
      hint="Find your latest bill in the card app. Enter what’s still unpaid on that bill after any payments. Use $0 if it’s paid or you haven’t received a bill yet." />
    {mismatch ? <p role="alert" className="text-plan-warning">The unpaid part of your bill is higher than your total. Check for recent payments or credits and use the remaining amount, not the original bill.</p>
      : current !== null && statement !== null && <p className="rounded-lg bg-plan-highlight-surface p-3 leading-relaxed text-plan-action" role="status">
        Of the <strong>{formatCents(current)}</strong> you owe, <strong>{formatCents(statement)}</strong> is on this bill.
        {' '}{current > statement ? <>The other <strong>{formatCents(current - statement)}</strong> is newer activity that hasn’t been billed yet.</> : 'There’s no newer balance to cover.'}
      </p>}
    {statement > 0 && !mismatch && <>
      <PaymentDate {...{ payment, payday, onEdit }} />
      <fieldset className="space-y-2">
        <legend className="font-semibold text-canvas-heading">How much of this bill will you pay?</legend>
        <div className="grid grid-cols-2 gap-2">
          {['full', 'carry'].map(mode => <label key={mode} className="flex cursor-pointer items-center gap-2 rounded-lg border border-chrome-border p-3 has-checked:border-plan-action has-checked:bg-plan-highlight-surface">
            <input type="radio" name={payment.id} checked={payment.mode === mode} className="size-4 shrink-0 accent-plan-action"
              onChange={() => onEdit({ mode })} />
            {mode === 'full' ? 'All ' + formatCents(statement) : 'Part of it'}
          </label>)}
        </div>
      </fieldset>
      {payment.mode === 'carry' && <>
        <Amount label="Planned payment" value={payment.amount} onChange={amount => onEdit({ amount })}
          hint="Use what you’ll pay toward this bill. Check the minimum payment in your card app." />
        {parseBalanceCents(payment.amount ?? '') > statement && <p role="alert" className="text-plan-warning">Enter only the part going toward this bill. We already count newer purchases separately.</p>}
        {parts?.unpaid > 0 && <p className="text-plan-warning">{formatCents(parts.unpaid)} of this bill will still be unpaid. We haven’t set that amount aside. Interest may apply.</p>}
      </>}
    </>}
  </>
}

function Payments({ cardsOnly, draft, rentAmount, update }) {
  const { payments = [], payday } = draft
  const items = payments.filter(item => (item.type === 'card') === cardsOnly)
  const add = type => {
    const amount = type === 'rent' && rentAmount > 0 ? String(rentAmount) : ''
    const entry = { type, amount, date: '', id: crypto.randomUUID(), ...(type === 'card' && { mode: '', current: '', statement: '' }) }
    update({ payments: [...payments, entry], ...(type === 'card' && { noCards: false }) })
  }
  if (cardsOnly && !items.length) return <div className="space-y-3">
    <button type="button" className="plan-action" onClick={() => add('card')}><Plus className="size-4" /> Add a credit card</button>
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input type="checkbox" checked={!!(draft.noCards ?? draft.asOf)} className="size-4 accent-plan-action"
        onChange={event => update({ noCards: event.target.checked })} />
      No cards to include
    </label>
  </div>
  return <div className="space-y-4">
    {items.map((payment, i) => {
      const number = items.slice(0, i + 1).filter(item => item.type === payment.type).length
      const label = paymentLabels[payment.type] + (payment.type === 'rent' ? '' : ' ' + number)
      const onEdit = fields => update({ payments: payments.map(item => item === payment ? { ...item, ...fields } : item) })
      return <fieldset key={payment.id} className="min-w-0 space-y-4 rounded-xl border border-chrome-border bg-chrome-panel p-4 text-sm">
        <legend className="sr-only">{label}</legend>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-canvas-heading">{label}</span>
          <button type="button" aria-label={'Remove ' + label} onClick={() => update({ payments: payments.filter(item => item !== payment) })}
            className="-m-1 rounded-md p-2 hover:bg-chrome-hover"><X className="size-4" aria-hidden="true" /></button>
        </div>
        {cardsOnly ? <CardFields {...{ payment, payday, onEdit }} /> : <Withdrawal {...{ payment, payday, onEdit }} />}
      </fieldset>
    })}
    <div className="flex flex-wrap gap-2">
      {(cardsOnly ? ['card'] : ['rent', 'other']).map(type => type === 'rent' && items.some(item => item.type === type) ? null :
        <button key={type} type="button" onClick={() => add(type)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-chrome-border bg-chrome-panel px-3 text-sm font-semibold text-plan-action hover:bg-chrome-hover">
          <Plus className="size-4" aria-hidden="true" /> {cardsOnly ? 'Add another card' : paymentLabels[type]}
        </button>)}
    </div>
  </div>
}

function Gap({ result }) {
  const { remaining, buffer, cardReserve } = result
  if (remaining + buffer >= 0) return <p>The amounts you entered fit, but you’d have only {formatCents(remaining + buffer)} of your {formatCents(buffer)} cushion left.</p>
  if (remaining + buffer + cardReserve >= 0) return <p>This includes money reserved for card purchases that may be due later. Check your statement amount and due date before your next purchase.</p>
  return <p>Checking won’t cover the bills, payments and essentials you entered. Check bills due first and review any optional transfers.</p>
}

function Estimate({ result, days, paydayLabel }) {
  const { checking, bills, cardReserve, cardPayments, essentials, buffer, remaining, daily, carrying } = result
  const rows = [['Available checking', checking], ['Bills and transfers', -bills], ['Card payments before your deposit', -cardPayments],
    ['Set aside for later card payments', -cardReserve], ['Remaining essentials', -essentials], ['Checking cushion', -buffer]]
    .filter(([, amount], index) => index === 0 || amount !== 0)
  return <section className="rounded-xl bg-plan-highlight-surface p-4 text-plan-action sm:p-5">
    <div role="status">
      <h3 className="font-medium">{remaining < 0 ? 'Gap in your plan' : 'Estimated spending money'} until {paydayLabel}</h3>
      <p className="my-1 text-3xl font-semibold tracking-tight tabular-nums">{formatCents(Math.abs(remaining))}</p>
      {remaining > 0 ? days > 1 && <p>About {formatCents(daily)} a day over {days} days.</p>
        : remaining < 0 ? <Gap result={result} />
          : <p>Every dollar is set aside. There’s no extra spending room in this estimate.</p>}
    </div>
    <dl className="mt-4 space-y-1.5 border-t border-plan-action/20 pt-3 tabular-nums">
      {rows.map(([label, cents]) => <div key={label} className="flex justify-between gap-2">
        <dt>{label}</dt><dd className="font-medium">{formatCents(cents || 0)}</dd>
      </div>)}
    </dl>
    {cardReserve > 0 && <p className="mt-3 text-[13px]">{formatCents(cardReserve)} is for card purchases you’ve already made. We exclude it from spending money even though the payment comes later.</p>}
    {carrying && <p className="mt-3 text-[13px]">This estimate leaves out {formatCents(result.unpaid)} in unpaid statement balances and any future interest.</p>}
    <p className="mt-3 text-[13px]">Based on your entries. New purchases reduce what’s left, even if you pay by card. Update your balances as you spend.</p>
  </section>
}

function stepContent(step, days, date, draft) {
  const cards = draft?.payments?.filter(item => item.type === 'card') ?? []
  switch (step) {
    case 'Payday':
      return ['When is your next payday?', 'Choose the next day your pay will be available in checking. We’ll look at what you need between now and that deposit.',
        days ? 'Time until your deposit' : 'Which date should I use?', days ? days + (days === 1 ? ' day' : ' days') : 'Payday',
        [], 'If your paycheck already arrived today, use your next deposit date. If your income varies, use the next deposit you can count on.']
    case 'Checking':
      return ['What’s in checking today?', 'Open your bank app and find the available balance in the account you spend from. Leave out savings, overdraft credit and your next paycheck.',
        'Example bank account', '$2,500', [['Account balance', '$2,600'], ['Pending debit', '−$100'], ['Available balance', '$2,500']],
        'Enter $2,500. Your bank already subtracted that debit, so leave it off the bills step.']
    case 'Cards': {
      const title = 'What have you already spent on credit?'
      const intro = 'A card purchase doesn’t lower your checking balance right away. We count it now so you don’t spend the same money twice.'
      if (!cards.length && (draft.noCards ?? draft.asOf)) return [
        title, 'Choose Next to continue to bills and transfers.',
        'Set aside for cards', '$0', [], 'You can come back if you remember an unpaid purchase.']
      const parts = cards.map(card => cardBreakdown(card, draft.payday))
      if (!parts.length || parts.includes(null)) return [
        title, intro, 'Why ask for two balances?', 'One total',
        [['Current balance', 'Everything owed'], ['Remaining statement', 'This bill’s share']],
        'The remaining statement is part of your current balance. We never add them together. We use the payment date to tell you what leaves checking before payday and what to keep for later.']
      const before = parts.reduce((sum, item) => sum + item.payment, 0)
      const later = parts.reduce((sum, item) => sum + item.later, 0)
      if (!before && !later) return [title, intro, 'Total to set aside for cards', '$0', [],
        parts.some(item => item.unpaid) ? 'Your plan includes no payment. Check what’s due on your bill before relying on the spending estimate.' : 'You have no outstanding card spending to cover.']
      return [title, intro, 'Total to set aside for cards', formatCents(before + later),
        [['Before your deposit', formatCents(before)], ['Keep for later', formatCents(later)]],
        later ? 'Keep ' + formatCents(later) + ' in checking for card spending you’ll pay for after your deposit. It’s already spoken for, even though the cash is still there.'
          : 'Your planned card payments come out before your next deposit. Skip them on the Bills step.']
    }
    case 'Bills':
      return ['What else will leave checking?', 'Add bills and transfers through ' + date + ' that haven’t come out yet. Skip credit card payments and anything already deducted. If nothing is coming up, choose Next.',
        'Example before payday', '$1,100', [['Rent from checking', '$1,000'], ['Savings transfer', '+$100']],
        'Use the date the money leaves your account. Include rent on payday if it could go through before your deposit.']
    case 'Essentials':
      return ['What will you still need to buy?', 'Estimate food, transportation and other essentials between now and ' + date + ', whether you’ll use debit, credit or cash.',
        'Example for the days ahead', '$200', [['Groceries still needed', '$150'], ['Gas still needed', '+$50']],
        'Groceries you already bought on a card belong in Cards. Only include groceries you still need here.']
    case 'Cushion':
      return ['Want to leave a little extra?', 'Choose how much you’d like to keep untouched in checking for surprises. This is separate from your emergency savings.',
        'Example checking cushion', '$100', [['Left after planned costs', '$250'], ['Keep in checking', '−$100'], ['Left to spend', '$150']],
        'The cushion stays in your account. This check-in won’t transfer money.']
  }
}

function Example({ content }) {
  const [, , label, value, rows, hint] = content
  return <aside className="guide-numbers" aria-label={label}>
    <p>{label}</p>
    <div className="guide-figure">{value}</div>
    {!!rows.length && <dl>{rows.map(([key, amount]) => <div key={key}><dt>{key}</dt><dd>{amount}</dd></div>)}</dl>}
    <p>{hint}</p>
  </aside>
}

function CheckQuestion({ step, today, draft, period, paydayLabel, rentAmount, onChange }) {
  const { payday = '', payments = [], balance = '', spending = '', cushion = '', useEstimate = false } = draft ?? {}
  const update = fields => onChange({ ...draft, ...fields })
  const content = stepContent(step, period?.days, paydayLabel, draft)
  return <div className="guide-columns">
    <div className="space-y-5">
      <h2 className="guide-title">{content[0]}</h2>
      <p className="leading-relaxed text-canvas-muted">{content[1]}</p>
      {step === 'Payday' && <>
        <label className="block font-medium text-canvas-heading">Next payday
          <input type="date" value={payday} className={field + ' mt-2 block w-full max-w-sm'} min={today}
            onChange={event => update({
              payday: event.target.value, payments: payments.map(payment => ({ ...payment, payFirst: false })),
              ...(useEstimate && { useEstimate: false, spending: '' }),
            })} />
        </label>
        {payday && !period && <p role="alert" className="text-plan-warning">Choose a payday after today.</p>}
      </>}
      {step === 'Checking' && <Amount checking label="Available checking balance"
        value={balance} onChange={balance => update({ balance })}
          hint="If you’re overdrawn, enter a negative amount, like -25." />}
      {(step === 'Cards' || step === 'Bills') && <Payments cardsOnly={step === 'Cards'} {...{ draft, rentAmount, update }} />}
      {step === 'Essentials' && <>
        <Amount label="Remaining essentials" value={spending} onChange={spending => update({ spending, useEstimate: false })}
          hint="Enter $0 if you’ve already covered everything." />
        {!!period?.estimate && spending === '' && <button type="button" className="guide-link text-left"
          onClick={() => update({ spending: String(period.estimate), useEstimate: true })}>
          Use {formatCents(period.estimate * 100)} based on my monthly food and transportation budget
        </button>}
      </>}
      {step === 'Cushion' && <Amount label="Checking cushion (optional)" value={cushion} onChange={cushion => update({ cushion })}
        hint="Leave blank to set aside $0 extra." />}
    </div>
    <Example content={content} />
  </div>
}

export default function PaydayCheck({ rentAmount, draft, period, result, onChange, children, saveButton }) {
  const today = localDay()
  const last = checkSteps.length - 1
  const limit = checkSteps.indexOf(firstOpenCheckStep(draft, true, today))
  const start = draft?.asOf === today ? limit : 0
  const [position, setPosition] = useState(start)
  const [visited, setVisited] = useState(start)
  const guide = useRef(null)
  const previous = useRef(position)
  const index = Math.min(position, limit)
  const step = checkSteps[index]
  const review = index === last
  const paydayLabel = period && new Date(draft.payday + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const go = i => {
    setVisited(Math.max(i, visited))
    setPosition(i)
  }
  useLayoutEffect(() => {
    if (previous.current === index) return
    previous.current = index
    guide.current?.focus({ preventScroll: true })
    const target = guide.current?.closest('.spending-check')
    target?.scrollIntoView({ block: 'start' })
  }, [index])
  const slides = checkSteps.map((name, i) => ({
    name,
    status: i === index ? 'current' : i < Math.min(visited, limit) ? 'complete' : 'upcoming',
    enabled: i !== index && i <= Math.min(visited, limit),
  }))
  const handleEnter = event => {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT' || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (index < limit) go(index + 1)
  }
  return (
    <section ref={guide} tabIndex={-1} onKeyDown={handleEnter} className="guided-plan action-plan scroll-mt-4 outline-none">
      <header className="guide-header">
        <GuideSteps slides={slides} onSelect={go} ariaLabel="Spending check steps" />
      </header>
      <div key={step}>
        <p className="mb-2 text-sm font-semibold text-plan-action" aria-live="polite">Step {index + 1} of {checkSteps.length} · {step}</p>
        {review ? <div className="space-y-4">
          <Estimate result={result} days={period.days} paydayLabel={paydayLabel} />
          <p className="text-sm text-canvas-muted">Choose a step above to change an answer.</p>
          {children?.(() => go(checkSteps.indexOf('Cards')))}
        </div> : <CheckQuestion {...{ step, today, draft, period, paydayLabel, rentAmount, onChange }} />}
      </div>
      <div className="guide-actions mt-7 border-t border-chrome-border pt-4">
        {index > 0 && <button type="button" className="guide-link" onClick={() => go(index - 1)}><ArrowLeft className="size-4" /> Back</button>}
        {!review ? <button type="button" className="plan-action ml-auto disabled:opacity-45" disabled={index === limit} onClick={() => go(index + 1)}>
          Next <ArrowRight className="size-4" aria-hidden="true" />
        </button> : saveButton}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-[13px]">
        {review && <a className="text-canvas-muted underline underline-offset-2" target="_blank" rel="noreferrer"
          href="https://files.consumerfinance.gov/f/documents/cfpb_your-money-your-goals_cash_flow_budget_tool_2018-11_ADA.pdf">CFPB cash flow worksheet</a>}
        {draft && <button type="button" className="ml-auto font-medium text-plan-action" onClick={() => {
          setPosition(0)
          setVisited(0)
          onChange(null)
        }}>Clear fields</button>}
      </div>
    </section>
  )
}
