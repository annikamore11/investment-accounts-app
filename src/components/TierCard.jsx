'use client'

import { Check, Shield, Percent, CreditCard, PiggyBank, Sprout, BarChart3, Rocket } from 'lucide-react'
import TierQuickActions from './FlightPlanTierActions'

export const TIER_ICONS = {
  'starter-cushion': Shield,
  'capture-401k-match': Percent,
  'pay-down-high-interest-debt': CreditCard,
  'fully-fund-emergency-savings': PiggyBank,
  'max-roth-ira': Sprout,
  'boost-retirement-to-15': BarChart3,
  'invest-beyond-retirement': Rocket,
}

// The one tier-detail shape used anywhere a tier needs its full actions +
// quick-actions shown, not just a title — the dashboard's current tier,
// and every topic page's own relevant tiers. A complete tier shows as a
// quiet, checked-off summary instead of still listing actions to take.
const TierCard = ({ tier, journeyData, onUpdate, onOpenGuide }) => {
  const Icon = TIER_ICONS[tier.id]
  const isComplete = tier.complete

  return (
    <div
      className={`rounded-xl border-[1.5px] p-5 ${
        isComplete ? 'border-accent-green-200 bg-accent-green-50/40' : 'border-amber-200 bg-amber-50/40'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <span
          className={`w-11 h-11 rounded-full bg-white border-[3px] flex items-center justify-center shrink-0 ${
            isComplete ? 'border-accent-green-500' : 'border-amber-400'
          }`}
        >
          {isComplete ? (
            <Check className="w-5 h-5 text-accent-green-600" />
          ) : (
            Icon && <Icon className="w-5 h-5 text-amber-700" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold text-primary-900">{tier.title}</div>
          <div className="text-sm text-primary-600 mt-0.5">{tier.subtitle}</div>
          {/* Bullets, not checkbox squares. These lines are a description
              of what the step involves and nothing here is clickable —
              drawn as empty checkboxes they invited a click that did
              nothing, while the real checkboxes sit just below in
              TierQuickActions. */}
          {!isComplete && tier.actions.length > 0 && (
            <ul className="mt-3 space-y-2">
              {tier.actions.map((action) => (
                <li key={action} className="flex items-start gap-2.5 text-sm text-primary-700">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent-green-600 shrink-0" />
                  {action}
                </li>
              ))}
            </ul>
          )}
          {!isComplete && (
            <div className="mt-3">
              <TierQuickActions tier={tier} journeyData={journeyData} onUpdate={onUpdate} onOpenGuide={onOpenGuide} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default TierCard
