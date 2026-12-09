'use client'

import Link from 'next/link'
import { Shield, Percent, CreditCard, PiggyBank, Sprout, BarChart3, Rocket, Check } from 'lucide-react'
import { getCombinedSavingsRate } from '@/utils/retirementMath'
import TierQuickActions from './FlightPlanTierActions'

const TIER_ICONS = {
  'starter-cushion': Shield,
  'capture-401k-match': Percent,
  'pay-down-high-interest-debt': CreditCard,
  'fully-fund-emergency-savings': PiggyBank,
  'max-roth-ira': Sprout,
  'boost-retirement-to-15': BarChart3,
  'invest-beyond-retirement': Rocket,
}

const RING_CIRCUMFERENCE = 163.4 // 2 * PI * r, r = 26

const ProgressRing = ({ percent, color, track }) => {
  const clamped = Math.max(0, Math.min(100, percent))
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0 -rotate-90">
      <circle cx="32" cy="32" r="26" fill="none" stroke={track} strokeWidth="7" />
      <circle
        cx="32" cy="32" r="26" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"
        strokeDasharray={RING_CIRCUMFERENCE}
        strokeDashoffset={RING_CIRCUMFERENCE * (1 - clamped / 100)}
      />
    </svg>
  )
}

const StatTile = ({ label, value, sub, percent, color, track }) => (
  <div className="card flex items-center gap-3.5">
    <ProgressRing percent={percent} color={color} track={track} />
    <div className="min-w-0">
      <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</div>
      <div className="text-lg font-bold text-gray-900 mt-0.5">{value}</div>
      {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </div>
  </div>
)

const StatRow = ({ plan, journeyData }) => {
  const completedCount = plan.tiers.filter((t) => t.complete).length
  const totalCount = plan.tiers.length

  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0

  const { combinedTotal } = getCombinedSavingsRate(journeyData)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <StatTile
        label="Flight plan"
        value={plan.isFullyComplete ? 'All tiers done' : `Tier ${completedCount + 1} of ${totalCount}`}
        sub={`${completedCount}/${totalCount} tiers complete`}
        percent={totalCount > 0 ? (completedCount / totalCount) * 100 : 0}
        color="#9333ea"
        track="#f3e8ff"
      />
      <StatTile
        label="Emergency fund"
        value={goal > 0 ? `$${current.toLocaleString()} of $${goal.toLocaleString()}` : 'Not set'}
        percent={goal > 0 ? (current / goal) * 100 : 0}
        color="#16a34a"
        track="#dcfce7"
      />
      <StatTile
        label="Retirement savings rate"
        value={`${combinedTotal}% of 15%`}
        percent={(combinedTotal / 15) * 100}
        color="#F3B720"
        track="#FBEEC6"
      />
    </div>
  )
}

const CurrentTierCard = ({ tier, journeyData, onUpdate }) => {
  const Icon = TIER_ICONS[tier.id]
  return (
    <div className="rounded-xl border-[1.5px] border-accent-purple-200 p-5 shadow-[0_12px_24px_-8px_rgba(147,51,234,0.16)]">
      <div className="flex items-start gap-3.5">
        <span className="w-11 h-11 rounded-full bg-white border-[3px] border-accent-purple-600 flex items-center justify-center shrink-0">
          {Icon && <Icon className="w-5 h-5 text-accent-purple-600" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold text-gray-900">{tier.title}</div>
          <div className="text-sm text-gray-600 mt-0.5">{tier.subtitle}</div>
          {tier.actions.length > 0 && (
            <ul className="mt-3 space-y-2">
              {tier.actions.map((action) => (
                <li key={action} className="flex items-center gap-2.5 text-sm text-gray-700">
                  <span className="w-4 h-4 rounded border-2 border-accent-purple-600 shrink-0" />
                  {action}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3">
            <TierQuickActions tier={tier} journeyData={journeyData} onUpdate={onUpdate} />
          </div>
        </div>
      </div>
    </div>
  )
}

const TierRow = ({ tier }) => {
  const Icon = TIER_ICONS[tier.id]
  const isComplete = tier.state === 'complete'
  return (
    <div className="flex items-center gap-3 py-2.5 border-t border-gray-100">
      <span
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
          isComplete ? 'bg-accent-green-600 text-white' : 'border-2 border-dashed border-gray-300 text-gray-400'
        }`}
      >
        {isComplete ? <Check className="w-4 h-4" /> : Icon && <Icon className="w-3.5 h-3.5" />}
      </span>
      <span className={`text-sm flex-1 ${isComplete ? 'text-gray-500 line-through' : 'font-medium text-gray-700'}`}>
        {tier.title}
      </span>
      {isComplete && <span className="text-xs font-semibold text-accent-green-700">Done</span>}
    </div>
  )
}

const FlightPlanDashboard = ({ firstName, plan, journeyData, onUpdate }) => (
  <div className="mb-14">
    <div className="text-center mb-10">
      <h1 className="text-3xl md:text-5xl font-bold text-primary-50 mb-3">
        {firstName ? `Welcome back, ${firstName}` : 'Welcome back'}
      </h1>
      <p className="text-primary-300 text-base md:text-lg mb-6">
        Here&apos;s your Flight Plan &mdash; built from what you told us, one tier at a time.
      </p>
      <Link href="/journey" className="btn-border inline-flex items-center gap-2 text-sm font-semibold hover:no-underline">
        Update your info
      </Link>
    </div>

    <StatRow plan={plan} journeyData={journeyData} />

    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-gray-900">Your Flight Plan</h2>
        {!plan.isFullyComplete && (
          <span className="text-xs font-semibold text-accent-purple-700 bg-accent-purple-100 px-2.5 py-1 rounded-full">
            {plan.tiers.filter((t) => t.complete).length + 1} of {plan.tiers.length}
          </span>
        )}
      </div>

      {plan.isFullyComplete ? (
        <p className="text-sm text-gray-600">
          You&apos;ve completed every tier in your plan &mdash; nice work. Keep an eye here as your numbers change.
        </p>
      ) : (
        <CurrentTierCard tier={plan.currentTier} journeyData={journeyData} onUpdate={onUpdate} />
      )}

      <div className="mt-2">
        {plan.tiers
          .filter((t) => t.id !== plan.currentTier?.id)
          .map((tier) => <TierRow key={tier.id} tier={tier} />)}
      </div>
    </div>
  </div>
)

export default FlightPlanDashboard
