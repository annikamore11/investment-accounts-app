'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Award, Check, LockOpen } from 'lucide-react'

// The moment the keystone section lands: section done, first ranking, and
// the three sections it was holding shut swing open at once.
//
// It explains the gate at the same time as removing it — each row says
// what the section couldn't have asked before. A lock that tells you why
// it was locked reads as earned; one that doesn't reads as arbitrary.
const RANK_STYLES = {
  Bronze: 'border-orange-300 bg-orange-50 text-orange-700',
  Silver: 'border-slate-300 bg-slate-100 text-slate-600',
  Gold: 'border-amber-300 bg-amber-50 text-amber-700',
  Platinum: 'border-sky-300 bg-sky-50 text-sky-700',
}

const FIRST_ROW_MS = 500
const ROW_STAGGER_MS = 420

const SectionUnlockReveal = ({ sectionLabel, rank, opened, onDone }) => {
  const [shown, setShown] = useState(0)
  const count = opened.length

  useEffect(() => {
    const timers = Array.from({ length: count }, (_, i) =>
      setTimeout(() => setShown(i + 1), FIRST_ROW_MS + i * ROW_STAGGER_MS)
    )
    return () => timers.forEach(clearTimeout)
  }, [count])

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col justify-center py-10">
      <div className="text-center">
        <span className="tier-unlock-pop mx-auto grid h-20 w-20 place-items-center rounded-full bg-accent-green-500 text-white">
          <Check className="h-10 w-10" strokeWidth={3.5} aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-canvas-heading md:text-4xl">
          {sectionLabel} done
        </h1>
        <p className="mx-auto mt-3 max-w-md text-base text-canvas-muted md:text-[17px]">
          That&apos;s the foundation. Everything else on your path is built from those answers.
        </p>
      </div>

      <div className={`mt-8 flex items-center gap-4 rounded-2xl border-2 p-5 ${RANK_STYLES[rank] || RANK_STYLES.Bronze}`}>
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-current bg-white">
          <Award className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wider">Your flight status</div>
          <div className="text-xl font-bold leading-tight text-primary-900 md:text-[22px]">{rank} Tier</div>
        </div>
        <span className="shrink-0 text-right text-sm font-semibold">
          Your first
          <br />
          ranking
        </span>
      </div>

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
            Do them in whatever order you like &mdash; or do none of them today. Your path already knows what comes
            first.
          </p>
        </>
      )}

      <button
        type="button"
        onClick={onDone}
        className="mt-7 inline-flex items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-6 py-4 text-[17px] font-bold text-primary-900 transition-colors hover:bg-amber-500"
      >
        See my Financial Flight Path
        <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2.5} aria-hidden="true" />
      </button>
    </div>
  )
}

export default SectionUnlockReveal
