'use client'

import { useState } from 'react'
import { paydayCheck } from '@/utils/budgetExtras'
import { formatCents, parseBalanceCents } from '@/utils/paycheckPlan'

function Amount({ label, value, setValue, children }) {
  return <div>
    <label className="flex h-full flex-col">
      <span className="font-semibold text-canvas-heading">{label}</span>
      <span className="my-1 block grow text-canvas-muted">{children}</span>
      <span className="mt-2 flex items-center gap-2 rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-base focus-within:ring-2 focus-within:ring-plan-action">
        <span aria-hidden="true">$</span>
        <input type="text" inputMode="decimal" aria-label={label} placeholder="0" value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }}
          className="min-w-0 grow bg-transparent tabular-nums text-canvas-heading outline-none" />
      </span>
    </label>
    {value && parseBalanceCents(value) == null && <p className="mt-1 text-plan-warning">Enter zero or a positive amount, like 125.50.</p>}
  </div>
}

export default function CheckingCushion({ saved = 0, onSave }) {
  const [bills, setBills] = useState('')
  const [cushion, setCushion] = useState(saved ? String(saved / 100) : '')
  const [balance, setBalance] = useState('')
  const spending = parseBalanceCents(bills)
  const minimum = cushion ? parseBalanceCents(cushion) : 0
  const available = parseBalanceCents(balance)
  const result = spending != null && minimum != null ? paydayCheck(minimum, spending, available) : null

  return <section className="space-y-4 rounded-xl border border-chrome-border bg-chrome-panel p-4 text-sm leading-relaxed text-canvas-text sm:p-5">
    <div>
      <h2 className="text-lg font-semibold text-canvas-heading">How much should I keep in checking until payday?</h2>
      <p className="mt-1 text-canvas-muted">Use an estimate to check before moving money. You can skip this if you already know what to leave in checking.</p>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Amount label="What still needs to come out before your next paycheck?" value={bills} setValue={setBills}>
        Include bills, groceries and scheduled transfers. Count rent if it could clear before your pay arrives, even on payday.
      </Amount>
      <Amount label="How much would you like left after that?" value={cushion} setValue={setCushion}>
        A cushion covers surprises. It stays in checking without reducing your monthly budget. Leave blank for $0.
      </Amount>
    </div>
    <p className="text-canvas-muted"><strong className="font-semibold text-canvas-heading">Paying a credit card?</strong> Count only the payment leaving checking before payday. If you pay your statement in full, use the statement balance.</p>
    <div className="space-y-4">
      {saved > 0 && <p className="font-medium text-plan-action" role="status">Saved cushion · {formatCents(saved)}</p>}
      {minimum != null && minimum !== saved && <button type="button" className="guide-link"
        onClick={() => onSave(minimum)}>{minimum ? 'Save ' + formatCents(minimum) + ' cushion' : 'Remove saved cushion'}</button>}
      {result && <>
        <div className="rounded-lg bg-plan-highlight-surface p-4 text-canvas-heading" aria-live="polite">
          <p className="text-lg font-semibold">Keep {formatCents(result.keep)} in checking</p>
          <p>{formatCents(spending)} for upcoming spending + {formatCents(minimum)} cushion</p>
        </div>
        <Amount label="How much is available in checking now? (optional)" value={balance} setValue={setBalance}>
          Use money that’s already arrived. Exclude money reserved for later, like annual bills. Count pending payments only once.
        </Amount>
        {result.remaining != null && <p role="status" className="font-semibold text-canvas-heading">
          {available < spending ? 'You’re ' + formatCents(spending - available) + ' short of upcoming spending, even before the cushion. Review bills before moving money.'
            : result.remaining < 0 ? 'Spending is covered, but you’ll be ' + formatCents(-result.remaining) + ' below your cushion. Hold off on new transfers.'
              : formatCents(result.remaining) + ' left above your spending and cushion. Keep any new transfers within this amount.'}
        </p>}
      </>}
      {result && <p className="text-canvas-muted">Only a cushion you choose to save carries over. We don’t save your balance or upcoming spending.</p>}
    </div>
  </section>
}
