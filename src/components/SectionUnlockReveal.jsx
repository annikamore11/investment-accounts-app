'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Check, LockOpen } from 'lucide-react'

const FIRST_ROW_MS = 500
const ROW_STAGGER_MS = 420

const SectionUnlockReveal = ({ sectionLabel, opened, chooseFocus, onDone }) => {
  const [shown, setShown] = useState(0)
  const count = opened.length

  useEffect(() => {
    const timers = Array.from({ length: count }, (_, i) =>
      setTimeout(() => setShown(i + 1), FIRST_ROW_MS + i * ROW_STAGGER_MS)
    )
    return () => timers.forEach(clearTimeout)
  }, [count])

  return (
    <div className="plan-type mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col justify-center py-10">
      <div className="text-center">
        <span className="tier-unlock-pop mx-auto grid h-20 w-20 place-items-center rounded-full bg-accent-green-500 text-white">
          <Check className="h-10 w-10" strokeWidth={3.5} aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-canvas-heading md:text-4xl">
          {sectionLabel} done
        </h1>
        <p className="mx-auto mt-3 max-w-md text-base text-canvas-muted md:text-[17px]">
          See which milestones you’ve reached and what to work on next.
        </p>
      </div>

      <button
        type="button"
        onClick={onDone}
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-4 text-base font-bold text-primary-900 transition-colors hover:bg-amber-500 sm:px-6 sm:text-[17px]"
      >
        See my starting FundJoi Score
        <ArrowRight className="size-[18px] shrink-0" strokeWidth={2.5} aria-hidden="true" />
      </button>

      {count > 0 && (
        <>
          <p className="mt-8 mb-3 text-[13px] font-bold uppercase tracking-wider text-canvas-subtle">
            {count === 1 ? 'One section just opened' : `${count === 3 ? 'Three' : count} sections just opened`}
          </p>

          <ul className="space-y-2.5">
            {opened.map((section, index) => (
              <li
                key={section.id}
                className={`achievement-banner-in flex items-center gap-3.5 rounded-xl border border-chrome-border bg-chrome-panel p-4 ${
                  index < shown ? '' : 'invisible'
                }`}
                style={{ animationDelay: `${index * 40}ms` }}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-green-500/15">
                  <LockOpen className="h-4 w-4 text-canvas-success" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold text-canvas-heading">{section.label}</span>
                  <span className="block text-[13px] text-canvas-subtle">{section.unlockReason}</span>
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-4 text-sm leading-relaxed text-canvas-subtle">
            {chooseFocus
              ? 'Explore emergency savings, retirement and investing. Then choose what to focus on first.'
              : 'You can update any of these sections as your plans change.'}
          </p>
        </>
      )}
    </div>
  )
}

export default SectionUnlockReveal
