'use client'

import { useEffect, useRef, useState } from 'react'
import { formatCents } from '@/utils/paycheckPlan'

function explanation(notice) {
  const reasons = []
  if (notice.cause === 'payroll') {
    reasons.push(notice.movedFigure === 'net'
      ? 'Your updated take-home estimate already includes your 401(k) deduction.'
      : 'Your take-home pay stayed the same. We used your 401(k) contribution to update our estimate of gross pay.')
  }
  if (notice.iraChanged) {
    reasons.push('We subtract your Roth IRA contribution from take-home pay to calculate what’s left.')
  }
  return reasons.join(' ')
}

export default function IncomeChangeNotice({ notice: pending, onAcknowledge }) {
  // Keep the comparison readable for this visit after the saved baseline moves.
  const [notice] = useState(pending)
  const comparison = useRef(null)
  useEffect(() => {
    if (!pending || !comparison.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      onAcknowledge()
    })
    observer.observe(comparison.current)
    return () => observer.disconnect()
  }, [pending, onAcknowledge])

  if (!notice) return null
  return (
    <section className="@container rounded-2xl border border-chrome-border bg-chrome-panel px-4 py-4 sm:px-6" aria-label="Monthly budget changes">
      <h2 className="text-lg font-semibold text-canvas-heading">What changed in your monthly budget</h2>
      <p className="mt-1 max-w-[84ch] text-[15px] text-canvas-muted">{explanation(notice)}</p>
      <div ref={comparison} className="mt-4 divide-y divide-chrome-border text-[14px] text-canvas-heading">
        <div aria-hidden="true" className="hidden grid-cols-[1.6fr_repeat(3,1fr)] pb-2 text-right text-canvas-subtle @lg:grid">
          <span className="text-left">Monthly amount</span><span>Before</span><span>Now</span><span>Change</span>
        </div>
        {notice.changes.map(({ label, before, now }) => {
          const previous = Math.round(before * 100)
          const current = Math.round(now * 100)
          const difference = current - previous
          return (
            <div key={label} className="grid grid-cols-3 gap-y-1 py-2 last:pb-0 @lg:grid-cols-[1.6fr_repeat(3,1fr)]">
              <h3 className="col-span-full font-medium @lg:col-span-1">{label}</h3>
              <dl className="contents wrap-anywhere tabular-nums @lg:text-right">
                <div className="text-canvas-muted"><dt className="text-[13px] @lg:sr-only">Before</dt><dd>{formatCents(previous)}</dd></div>
                <div><dt className="text-[13px] @lg:sr-only">Now</dt><dd className="font-semibold">{formatCents(current)}</dd></div>
                <div className="text-right"><dt className="text-[13px] @lg:sr-only">Change</dt><dd>{difference > 0 ? '+' : ''}{formatCents(difference)}</dd></div>
              </dl>
            </div>
          )
        })}
      </div>
    </section>
  )
}
