'use client'

import { ArrowRight, Award, Check, Gift, Lock, TriangleAlert, Wallet } from 'lucide-react'
import { getCombinedSavingsRate } from '@/utils/retirementMath'
import { TIER_TOPIC_IDS, TOPIC_LABELS } from '@/utils/flightPlan'
import { TIER_ICONS } from './TierCard'
import PlaneGlyph from './PlaneGlyph'

// The greeting is the page's title; the product name sits under it as the
// page's subject line, always with the same plane mark the journey and
// footer use. No explanatory sentence — the steps themselves explain.
const DashboardHeader = ({ greeting }) => (
  <div className="text-center mb-8">
    <h1 className="text-3xl md:text-5xl font-bold text-canvas-heading">{greeting}</h1>
    <div className="mt-2.5 flex items-center justify-center gap-2.5">
      <PlaneGlyph className="w-6 h-3.5 text-canvas-accent shrink-0" />
      <span className="text-lg md:text-xl font-semibold text-canvas-muted">Your Financial Flight Path</span>
    </div>
  </div>
)

// Flight status, in the same metal colors the end-of-Set-Up reveal uses
// for the same rank, so the status the person was given there is the one
// they keep seeing here.
const RANK_STYLES = {
  Bronze: 'border-orange-300 bg-orange-50 text-orange-700',
  Silver: 'border-slate-300 bg-slate-100 text-slate-600',
  Gold: 'border-amber-300 bg-amber-50 text-amber-700',
  Platinum: 'border-sky-300 bg-sky-50 text-sky-700',
}

// Same waypoint-marker grammar as the journey's own "Flight Path Waypoint
// System" — state shows as shape/fill, not color alone.
const WaypointMarker = ({ state, Icon }) => {
  const base = 'relative z-10 grid h-11 w-11 md:h-12 md:w-12 shrink-0 place-items-center rounded-full'

  if (state === 'complete') {
    return (
      <span className={`${base} bg-accent-green-500 text-white shadow-sm`}>
        {Icon && <Icon className="w-5 h-5" strokeWidth={2.25} />}
        <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-white ring-2 ring-accent-green-500">
          <Check className="w-2.5 h-2.5 text-accent-green-600" strokeWidth={3.5} />
        </span>
      </span>
    )
  }
  if (state === 'current') {
    return (
      <span className={`${base} bg-amber-400 text-primary-900 ring-4 ring-amber-200`}>
        {Icon && <Icon className="w-5 h-5" strokeWidth={2.25} />}
      </span>
    )
  }
  return (
    <span className={`${base} border-2 border-dashed border-primary-300 bg-white text-primary-400`}>
      {Icon && <Icon className="w-5 h-5" strokeWidth={2} />}
    </span>
  )
}

// The at-a-glance overview: flight status plus every waypoint on the path.
// Each waypoint takes an equal share of the row (flex-1), so the path
// stretches the full width of the page rather than huddling at the left;
// the min-width keeps labels readable on a narrow screen by letting the
// row scroll instead of crushing them.
const FlightPathStrip = ({ tiers, currentTier, rank, clearedCount }) => (
  <div className="card mb-6">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div className="flex items-center gap-3">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 ${RANK_STYLES[rank]}`}>
          <Award className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-primary-500">Your flight status</div>
          <div className="text-lg font-bold text-primary-900 leading-tight">{rank} Tier</div>
        </div>
      </div>
      <span className="text-sm font-semibold text-primary-600">
        {clearedCount} of {tiers.length} steps cleared
      </span>
    </div>

    {/* The markers draw outside their own box — a 4px ring on the current
        one, a check badge hanging off the corner of each completed one —
        and a scroll container clips on both axes, not just the one it
        scrolls. The padding gives those edges room; the negative margin
        takes the indent back so the path still spans the card. */}
    <div className="-mx-1.5 overflow-x-auto px-1.5 py-1.5">
      <ol className="flex items-start">
        {tiers.map((tier, index) => {
          const isComplete = tier.complete
          const isCurrent = currentTier?.id === tier.id
          const isLast = index === tiers.length - 1

          return (
            <li key={tier.id} className="flex flex-1 min-w-[96px] flex-col items-center">
              <div className="flex items-center w-full">
                <span className={`h-1 flex-1 rounded-full ${index === 0 ? 'opacity-0' : isComplete || isCurrent ? 'bg-accent-green-500' : 'bg-primary-200'}`} />
                <WaypointMarker state={isComplete ? 'complete' : isCurrent ? 'current' : 'ahead'} Icon={TIER_ICONS[tier.id]} />
                <span className={`h-1 flex-1 rounded-full ${isLast ? 'opacity-0' : isComplete ? 'bg-accent-green-500' : 'bg-primary-200'}`} />
              </div>
              <span className={`mt-2 px-1 text-[11px] text-center leading-tight ${isCurrent ? 'font-bold text-primary-900' : 'text-primary-500'}`}>
                {tier.title}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  </div>
)

// Day zero: the path exists, it's just waiting on numbers. Showing it
// locked rather than hiding it is the point — a person can see what the
// product is going to do for them before they've typed anything, and the
// one line underneath says why it's shut. An empty dashboard full of $0
// cards would be a worse first screen than the wizard ever was.
const LockedPathStrip = ({ tiers }) => (
  <div className="card mb-6">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-dashed border-primary-300 bg-primary-50">
          <Award className="h-5 w-5 text-primary-400" aria-hidden="true" />
        </span>
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-primary-500">Your flight status</div>
          <div className="text-lg font-bold text-primary-900 leading-tight">Not ranked yet</div>
        </div>
      </div>
      <span className="text-sm font-semibold text-primary-600">0 of {tiers.length} steps cleared</span>
    </div>

    <div className="-mx-1.5 overflow-x-auto px-1.5 py-1.5">
      <ol className="flex items-start">
        {tiers.map((tier, index) => (
          <li key={tier.id} className="flex flex-1 min-w-[96px] flex-col items-center">
            <div className="flex items-center w-full">
              <span className={`h-1 flex-1 rounded-full bg-primary-200 ${index === 0 ? 'opacity-0' : ''}`} />
              <span className="relative z-10 grid h-11 w-11 md:h-12 md:w-12 shrink-0 place-items-center rounded-full border-2 border-dashed border-primary-300 bg-white">
                <Lock className="w-4 h-4 text-primary-400" aria-hidden="true" />
              </span>
              <span className={`h-1 flex-1 rounded-full bg-primary-200 ${index === tiers.length - 1 ? 'opacity-0' : ''}`} />
            </div>
            <span className="mt-2 px-1 text-[11px] text-center leading-tight text-primary-400">{tier.title}</span>
          </li>
        ))}
      </ol>
    </div>

    <p className="mt-5 border-t border-primary-100 pt-[18px] text-sm text-primary-600">
      Your path is built from your own numbers, so it stays locked until there are some. Four questions is all it
      takes to open the first step.
    </p>
  </div>
)

// The same card shape as CurrentTierCard below, deliberately: the first
// thing anyone ever does here looks exactly like the hundredth.
const StartSectionCard = ({ section, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full text-left rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 md:p-7 flex items-start gap-5 transition-colors hover:border-amber-400 hover:bg-amber-100"
  >
    <span className="w-16 h-16 md:w-[72px] md:h-[72px] rounded-full bg-white border-4 border-amber-400 flex items-center justify-center shrink-0">
      <Wallet className="w-7 h-7 md:w-8 md:h-8 text-amber-700" aria-hidden="true" />
    </span>
    <div className="min-w-0 flex-1">
      <div className="text-xs font-bold uppercase tracking-wider text-amber-700">Start here</div>
      <div className="text-xl md:text-[26px] font-bold tracking-tight text-primary-900 mt-0.5">{section.label}</div>
      <p className="text-sm md:text-base text-primary-700 mt-2 leading-relaxed">
        {section.total} question{section.total === 1 ? '' : 's'} about what you earn and what you spend. About three
        minutes &mdash; and it&apos;s what every other step is built from.
      </p>
      <span className="mt-[18px] inline-flex items-center gap-2 rounded-[10px] bg-accent-green-600 px-[22px] py-3 text-[15px] font-bold text-white">
        Answer the first question
        <ArrowRight className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
      </span>
    </div>
  </button>
)

// What opens once the keystone is done, shown as a preview rather than as
// three more chores: they're explicitly locked, so they read as the shape
// of the thing rather than as a to-do list.
const ComingUpRow = ({ sections }) => (
  <>
    <p className="mt-7 mb-2.5 text-[13px] font-bold uppercase tracking-wider text-canvas-subtle">
      Then these {sections.length === 3 ? 'three' : sections.length} open, in any order
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {sections.map((section) => (
        <div key={section.id} className="rounded-xl border border-dashed border-chrome-border bg-canvas-heading/[0.03] p-[18px]">
          <Lock className="h-[18px] w-[18px] text-canvas-subtle" aria-hidden="true" />
          <div className="mt-2.5 text-[15px] font-bold text-canvas-muted">{section.label}</div>
          <div className="mt-0.5 text-[13px] text-canvas-subtle">
            {section.total} question{section.total === 1 ? '' : 's'}
          </div>
        </div>
      ))}
    </div>
  </>
)

// A labeled readout with a thin reference bar, not a ring — the number and
// label are the content; the bar is just a glance-able frame of reference
// against the goal.
const ReadoutStat = ({ label, valueLabel, percent, barColor, trackColor, caption }) => (
  <div className="card">
    <div className="text-xs font-semibold text-primary-500 uppercase tracking-wide">{label}</div>
    <div className="text-lg font-bold text-primary-900 mt-0.5">{valueLabel}</div>
    <div className="h-1.5 w-full rounded-full overflow-hidden mt-2" style={{ background: trackColor }}>
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: barColor }}
      />
    </div>
    {caption && <div className="text-xs font-semibold text-amber-700 mt-1.5">{caption}</div>}
  </div>
)

const ReadoutRow = ({ journeyData }) => {
  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0
  const { combinedTotal } = getCombinedSavingsRate(journeyData)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
      <ReadoutStat
        label="Emergency fund"
        valueLabel={goal > 0 ? `$${current.toLocaleString()} of $${goal.toLocaleString()}` : 'Not set'}
        percent={goal > 0 ? (current / goal) * 100 : 0}
        barColor="var(--color-accent-green-500)"
        trackColor="var(--color-accent-green-100)"
        // A dollar amount here can look fully handled while the actual
        // account still doesn't exist — see flightPlan.js's starter-cushion
        // tier for why that's tracked as a separate, real requirement.
        caption={journeyData.hasEmergencyFund !== true ? 'Account not opened yet' : undefined}
      />
      <ReadoutStat
        label="Retirement savings rate"
        valueLabel={`${combinedTotal}% of 15%`}
        percent={(combinedTotal / 15) * 100}
        barColor="var(--color-amber-500)"
        trackColor="var(--color-amber-100)"
      />
    </div>
  )
}

// Not "finish Set Up" — there is no Set Up to finish any more. It names
// the one section that still has questions in it and goes straight there.
const UnansweredBanner = ({ section, percent, onStartSection }) => (
  <div className="card flex flex-wrap items-center justify-between gap-3 mb-6 border-amber-300 bg-amber-50">
    <div className="flex items-start gap-3">
      <TriangleAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <p className="text-sm font-bold text-primary-900">
          {section.remaining} question{section.remaining === 1 ? '' : 's'} left in {section.label}
        </p>
        <p className="text-sm text-primary-800">
          You&apos;re {percent}% of the way through. Your path works from what&apos;s on file &mdash; these would sharpen it.
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={() => onStartSection(section.id)}
      className="btn-secondary px-4 py-2 text-sm font-semibold shrink-0"
    >
      Answer them
    </button>
  </div>
)

// A tier built from onboarding answers that were never actually given
// (e.g. an emergency fund goal defaulting to $0) would show fabricated
// progress instead of a real task — locked until that section of Set Up
// is done, rather than displaying numbers nobody entered.
const isTierLocked = (tier, sectionComplete) => {
  const topicId = TIER_TOPIC_IDS[tier.id]
  return !!topicId && sectionComplete && !sectionComplete[topicId]
}

// The single thing to do next, as one big obvious button instead of a card
// full of small pill actions (those still live on the topic page itself,
// via TierCard — see TopicPageShell.jsx) — a plain-language, personalized
// sentence (tier.callToAction, built in flightPlan.js from the person's
// own numbers) explains why, and the whole card is the click target into
// the one topic page where it's actually managed.
const CurrentTierCard = ({ tier, onClick }) => {
  const Icon = TIER_ICONS[tier.id]
  const topicId = TIER_TOPIC_IDS[tier.id]
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 md:p-7 flex items-start gap-5 transition-colors hover:border-amber-400 hover:bg-amber-100"
    >
      <span className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-white border-4 border-amber-400 flex items-center justify-center shrink-0">
        {Icon && <Icon className="w-8 h-8 md:w-9 md:h-9 text-amber-700" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold uppercase tracking-wider text-amber-700">Next up</div>
        <div className="text-xl md:text-2xl font-bold text-primary-900 mt-0.5">{tier.title}</div>
        <p className="text-sm md:text-base text-primary-700 mt-1.5">{tier.callToAction || tier.subtitle}</p>
        {topicId && (
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-green-700">
            Go to {TOPIC_LABELS[topicId]} <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </button>
  )
}

const LockedCurrentTier = ({ tier, onGoToSetupSection }) => {
  const topicId = TIER_TOPIC_IDS[tier.id]
  return (
    <div className="rounded-2xl border-2 border-dashed border-primary-300 bg-primary-50/60 p-6 md:p-7 flex items-start gap-5">
      <span className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-white border-4 border-dashed border-primary-300 flex items-center justify-center shrink-0">
        <Lock className="w-8 h-8 md:w-9 md:h-9 text-primary-400" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold uppercase tracking-wider text-primary-500">Next up</div>
        <div className="text-xl md:text-2xl font-bold text-primary-900 mt-0.5">{tier.title}</div>
        <div className="text-sm md:text-base text-primary-600 mt-1.5">
          Finish onboarding for {TOPIC_LABELS[topicId]} in Set Up to unlock this.
        </div>
        <button
          type="button"
          onClick={() => onGoToSetupSection?.(topicId)}
          className="mt-4 btn-secondary px-4 py-2 text-sm font-semibold"
        >
          Finish onboarding
        </button>
      </div>
    </div>
  )
}

const FlightPlanDashboard = ({ firstName, plan, journeyData, setupStarted, setupComplete, setupPercent, sectionStates, nextSection, onStartSection, onGoToTopic, sectionComplete }) => {
  const currentLocked = plan.currentTier && isTierLocked(plan.currentTier, sectionComplete)
  const clearedCount = plan.tiers.filter((tier) => tier.complete).length

  // Nothing answered yet — show one clear way forward instead of a path
  // built entirely out of defaults, which would look like a real plan
  // but isn't based on anything the person actually told us.
  if (!setupStarted && nextSection) {
    return (
      <div className="mb-14">
        <DashboardHeader greeting={firstName ? `Welcome, ${firstName}` : 'Welcome'} />
        <LockedPathStrip tiers={plan.tiers} />
        <StartSectionCard section={nextSection} onClick={() => onStartSection(nextSection.id)} />
        <ComingUpRow sections={(sectionStates || []).filter((s) => !s.unlocked)} />
      </div>
    )
  }

  return (
    <div className="mb-14">
      <DashboardHeader greeting={firstName ? `Welcome back, ${firstName}` : 'Welcome back'} />

      {!setupComplete && nextSection && (
        <UnansweredBanner section={nextSection} percent={setupPercent} onStartSection={onStartSection} />
      )}

      <FlightPathStrip
        tiers={plan.tiers}
        currentTier={plan.currentTier}
        rank={plan.rank}
        clearedCount={clearedCount}
      />

      <ReadoutRow journeyData={journeyData} />

      {plan.bonusRecommendation && (
        <div className="card flex items-start gap-3 mb-6 border-amber-300 bg-amber-50">
          <Gift className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-primary-800">
            You mentioned a <span className="font-bold">${plan.bonusRecommendation.amount.toLocaleString()}</span> annual
            bonus &mdash; when it lands, put it toward{' '}
            <span className="font-bold">{plan.bonusRecommendation.targetTierTitle}</span>.
          </p>
        </div>
      )}

      {/* No card wrapper — the path runs the full width of the page as one
          continuous sequence, so the steps read as the page's spine rather
          than as a list tucked inside a panel. */}
      <h2 className="text-lg font-bold text-canvas-heading mb-4">Your steps, in order</h2>

      {plan.isFullyComplete ? (
        <p className="card text-sm text-primary-600">
          You&apos;ve cleared every step on your path &mdash; nice work. Keep an eye here as your numbers change.
        </p>
      ) : currentLocked ? (
        <LockedCurrentTier tier={plan.currentTier} onGoToSetupSection={onStartSection} />
      ) : (
        <CurrentTierCard tier={plan.currentTier} onClick={() => onGoToTopic?.(TIER_TOPIC_IDS[plan.currentTier.id])} />
      )}

      <TierTimeline
        tiers={plan.tiers}
        currentTierId={plan.currentTier?.id}
        sectionComplete={sectionComplete}
        onGoToTopic={onGoToTopic}
        onGoToSetupSection={onStartSection}
      />
    </div>
  )
}

// The rest of the plan, below the one big "do this now" card — drawn as a
// connected vertical path instead of a list of equally-weighted buttons,
// so it reads as "this is the order things happen in" rather than "pick
// whichever of these you feel like." Only steps already behind you
// (complete, to revisit) or already unlocked-but-skipped-past are real
// buttons; anything still ahead renders as plain, inert text — nothing
// here invites jumping the queue.
const TierTimeline = ({ tiers, currentTierId, sectionComplete, onGoToTopic, onGoToSetupSection }) => {
  const others = tiers.filter((tier) => tier.id !== currentTierId)

  return (
    <ol className="mt-4">
      {others.map((tier, index) => {
        const isLast = index === others.length - 1
        const isComplete = tier.complete
        const locked = isTierLocked(tier, sectionComplete)
        const Icon = TIER_ICONS[tier.id]
        const topicId = TIER_TOPIC_IDS[tier.id]
        const clickable = isComplete || locked

        const row = (
          <div className="flex items-center gap-5">
            <div className="flex flex-col items-center self-stretch">
              <span
                className={`relative z-10 w-14 h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center shrink-0 ${
                  isComplete
                    ? 'bg-accent-green-600 text-white'
                    : 'border-2 border-dashed border-chrome-border bg-chrome/40 text-canvas-subtle'
                }`}
              >
                {isComplete ? (
                  <Check className="w-7 h-7" strokeWidth={2.5} />
                ) : locked ? (
                  <Lock className="w-6 h-6" />
                ) : (
                  Icon && <Icon className="w-6 h-6" />
                )}
              </span>
              {!isLast && (
                <span
                  className={`w-1 flex-1 min-h-6 mt-2 rounded-full ${
                    isComplete ? 'bg-accent-green-600/60' : 'bg-chrome-border'
                  }`}
                />
              )}
            </div>
            <div className="min-w-0 flex-1 py-4">
              <div
                className={`text-base md:text-lg font-semibold ${
                  isComplete ? 'text-canvas-subtle line-through' : 'text-canvas-text'
                }`}
              >
                {tier.title}
              </div>
              {isComplete && <span className="text-xs font-bold uppercase tracking-wide text-canvas-success">Done</span>}
              {locked && <span className="text-xs font-semibold text-canvas-subtle">Finish onboarding to unlock</span>}
            </div>
          </div>
        )

        if (clickable) {
          return (
            <li key={tier.id}>
              <button
                type="button"
                onClick={() => (locked ? onGoToSetupSection?.(topicId) : topicId && onGoToTopic?.(topicId))}
                className="w-full text-left -mx-3 px-3 rounded-xl hover:bg-chrome-hover transition-colors"
              >
                {row}
              </button>
            </li>
          )
        }

        // Not yet reached and not locked — a future step on the path, not
        // a click target, so nothing here suggests skipping ahead.
        return <li key={tier.id}>{row}</li>
      })}
    </ol>
  )
}

export default FlightPlanDashboard
