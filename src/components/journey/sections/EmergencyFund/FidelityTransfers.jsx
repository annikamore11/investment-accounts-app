'use client'

import { useState } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { PlanUpdateButton } from '@/components/PlanUpdateActions'

const transfersUrl = 'https://www.fidelity.com/customer-service/money-movement'
const timingUrl = 'https://www.fidelity.com/customer-service/processing-and-hold-times'
const bank = 'Your linked bank'
const fund = 'Your Fidelity emergency fund'

export default function FidelityTransfers() {
  const [toBank, setToBank] = useState(false)

  return (
    <div className="space-y-5">
      <section className="plan-surface">
        <h2 className="text-lg font-semibold text-canvas-heading">Which way are you moving money?</h2>
        <div role="group" aria-label="Transfer direction" className="mt-4 grid max-w-xl grid-cols-2 gap-1 rounded-xl border border-chrome-border bg-chrome p-1">
          {['Add to my fund', 'Back to my bank'].map((label, index) => (
            <button
              type="button" key={label}
              aria-pressed={toBank === (index === 1)}
              onClick={() => setToBank(index === 1)}
              className="min-h-11 rounded-lg px-2 py-2 text-sm font-semibold text-canvas-muted hover:bg-chrome-hover aria-pressed:bg-plan-action aria-pressed:text-plan-action-text"
            >
              {label}
            </button>
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true" className="my-5 space-y-3">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl bg-plan-highlight-surface p-4 text-canvas-heading sm:gap-6 sm:p-5">
            <dl>
              <dt className="text-xs font-medium text-canvas-muted">From</dt>
              <dd className="mt-1 font-semibold leading-snug">{toBank ? fund : bank}</dd>
            </dl>
            <ArrowRight aria-hidden="true" className="size-5 text-plan-action" />
            <dl>
              <dt className="text-xs font-medium text-canvas-muted">To</dt>
              <dd className="mt-1 font-semibold leading-snug">{toBank ? bank : fund}</dd>
            </dl>
          </div>
          <p className="text-sm leading-relaxed text-canvas-text">
            {toBank
              ? 'Check “Cash available to withdraw” in Fidelity first. Recent deposits may still be on hold, and your bank may need time to process the transfer.'
              : 'Use the Fidelity account where you keep emergency cash. If your bank isn’t listed, choose “Link a bank” on the Transfers page and complete verification first.'}
          </p>
        </div>
        <ol className="list-decimal space-y-2 pl-5 text-canvas-text marker:font-semibold">
          <li>On Fidelity’s Transfers page, choose <strong>Transfer to or from my bank</strong> and sign in.</li>
          <li>Choose the accounts shown above, then enter the amount for a one-time transfer.</li>
          <li>Check both accounts, the amount and the estimated delivery date before submitting.</li>
        </ol>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <a href={transfersUrl} target="_blank" rel="noopener noreferrer" className="plan-action w-full sm:w-fit">
            Open Fidelity transfers <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
          <a href={timingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-plan-action hover:underline">
            Transfer times and holds <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-sm text-canvas-muted">Once the money arrives, update your balance in FundJoi.</p>
        <PlanUpdateButton step="Your goal" />
      </div>
    </div>
  )
}
