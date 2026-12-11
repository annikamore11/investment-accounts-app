'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Award, Check } from 'lucide-react'
import PlaneGlyph from '@/components/PlaneGlyph'
import { TIER_ICONS } from '@/components/TierCard'
import { getFlightRank } from '@/utils/flightPlan'

// The banners land *while* the plane is still generating the path — the
// loading state and the celebration deliberately run at the same time, so
// the wait is spent showing the person what they've already got rather
// than making them watch a spinner and then read a list.
const FIRST_BANNER_MS = 900
const BANNER_STAGGER_MS = 650
const RANK_DELAY_MS = 800

// Colors only, matched to each rank's own metal — kept separate from the
// amber/green vocabulary the rest of the app uses for step state, since
// this badge is a one-time status reveal, not another progress cue.
const RANK_STYLES = {
  Bronze: 'text-orange-300 light:text-orange-800 border-orange-400/70 bg-orange-500/10',
  Silver: 'text-slate-300 light:text-slate-700 border-slate-400/70 bg-slate-400/10',
  Gold: 'text-amber-300 light:text-amber-800 border-amber-400/70 bg-amber-400/10',
  Platinum: 'text-sky-200 light:text-sky-800 border-sky-300/70 bg-sky-400/10',
}

// One already-finished step, as its own arriving banner.
const AchievementBanner = ({ tier }) => {
  const Icon = TIER_ICONS[tier.id]
  return (
    <li className="achievement-banner-in flex items-center gap-3 rounded-xl border-[1.5px] border-accent-green-300 bg-accent-green-50 px-4 py-3.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-green-600 text-white">
        {Icon ? <Icon className="h-5 w-5" /> : <Check className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-bold uppercase tracking-wider text-accent-green-700">
          Already cleared
        </div>
        <div className="truncate text-sm font-bold text-primary-900">{tier.title}</div>
      </div>
      <Check className="h-5 w-5 shrink-0 text-accent-green-600" strokeWidth={3} aria-hidden="true" />
    </li>
  )
}

// Shown once, right after the last Set Up step, before the person ever
// sees Home. It does NOT list the path itself — that's what Home is for.
// It only surfaces the steps they've already cleared, as banners, then the
// flight status those add up to.
const CompletionReveal = ({ tiers, onDone }) => {
  const cleared = tiers.filter((tier) => tier.complete)
  const clearedCount = cleared.length
  const [shownCount, setShownCount] = useState(0)
  const [showRank, setShowRank] = useState(false)
  const rank = getFlightRank(tiers)

  useEffect(() => {
    const timers = []
    for (let i = 0; i < clearedCount; i++) {
      timers.push(setTimeout(() => setShownCount(i + 1), FIRST_BANNER_MS + i * BANNER_STAGGER_MS))
    }
    const lastBannerAt = FIRST_BANNER_MS + Math.max(0, clearedCount - 1) * BANNER_STAGGER_MS
    timers.push(setTimeout(() => setShowRank(true), lastBannerAt + RANK_DELAY_MS))
    return () => timers.forEach(clearTimeout)
  }, [clearedCount])

  return (
    <div className="journey-theme journey-background fixed inset-0 z-50 overflow-y-auto px-4 py-10">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center gap-7">
        {/* Stays put the whole time — it's the "generating" state the
            banners land on top of, not a screen that gets replaced. */}
        <div className="flex flex-col items-center gap-4 text-center">
          <span className={showRank ? undefined : 'plane-ready-for-takeoff-wrap'}>
            <PlaneGlyph
              className={`h-9 w-16 text-canvas-muted ${showRank ? '' : 'plane-ready-for-takeoff'}`}
            />
          </span>
          <p className="text-base font-semibold text-canvas-heading">
            {showRank
              ? 'Your Financial Flight Path is ready'
              : 'Generating your Financial Flight Path…'}
          </p>
        </div>

        {cleared.length > 0 && (
          <ul className="w-full space-y-3">
            {cleared.slice(0, shownCount).map((tier) => (
              <AchievementBanner key={tier.id} tier={tier} />
            ))}
          </ul>
        )}

        {showRank && (
          <div className="tier-unlock-pop flex w-full flex-col items-center">
            <div className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-8 py-5 ${RANK_STYLES[rank]}`}>
              <Award className="h-8 w-8" aria-hidden="true" />
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                Your flight status
              </div>
              <div className="text-2xl font-bold">{rank} Tier</div>
            </div>

            <p className="mt-3 text-center text-sm text-canvas-muted">
              {cleared.length > 0
                ? `${cleared.length} of ${tiers.length} steps already cleared — here's what's next.`
                : "Nothing cleared yet — your first step is waiting on Home."}
            </p>

            <button
              type="button"
              onClick={onDone}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-base font-bold text-primary-900 transition-colors hover:bg-amber-400"
            >
              See My Financial Flight Path <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default CompletionReveal
