'use client'

import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import InfoBox from '@/components/ui/InfoBox'
import useStepTransition from '@/hooks/useStepTransition'
import {
  RETIREMENT_GOAL_PERCENT,
  getContributionSummary,
  getCombinedSavingsRate,
  getMonthlyDollarsForPercent,
} from '@/utils/retirementMath'

const EMPLOYMENT_LABELS = {
  'self-employed': 'self employed',
  'employed-company': 'employed at a company',
  'unemployed': 'not employed',
}

// Purely a readout of what was just entered — no highlighting of gaps, no
// "what to do next." Once the full journey is done, the Flight Plan
// dashboard turns these same numbers into an ordered, prioritized plan
// (see flightPlan.js) — that's the one place "what to do" should live, not
// here and the dashboard both.
const StatCard = ({ label, value, dollarCaption }) => (
  <div className="p-4 rounded-xl border-2 bg-primary-50 border-primary-300">
    <p className="text-sm text-primary-600">{label}</p>
    <p className="text-2xl font-bold text-primary-900">{value}%</p>
    {dollarCaption && <p className="text-xs text-primary-500 mt-0.5">{dollarCaption}</p>}
  </div>
)

// Tailwind needs the full class name literally in source to generate it —
// can't interpolate `md:grid-cols-${n}`.
const STAT_GRID_COLS = { 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4' }

const RetirementPlan = ({ journeyData, nextStep, prevStep }) => {
  const { isExiting, transitionTo } = useStepTransition()
  const hasEmployer401k = journeyData.hasEmployer401k === true
  const { user, company } = getContributionSummary(journeyData)
  const { total401k, otherPercent, combinedTotal } = getCombinedSavingsRate(journeyData)
  const pct = (n) => `${(Math.min(n, RETIREMENT_GOAL_PERCENT) / RETIREMENT_GOAL_PERCENT) * 100}%`

  // Dollar figures alongside each percent — see getMonthlyDollarsForPercent
  // for why these are approximated against take-home pay, not gross salary.
  const dollarsFor = (percent) => `$${getMonthlyDollarsForPercent(journeyData, percent).toLocaleString()}/mo`

  const statCards = hasEmployer401k
    ? [
        { label: 'Your Contribution', value: user, dollarCaption: dollarsFor(user) },
        { label: 'Employer Match', value: company, dollarCaption: dollarsFor(company) },
        ...(otherPercent > 0 ? [{ label: 'Outside Accounts', value: otherPercent, dollarCaption: dollarsFor(otherPercent) }] : []),
        { label: 'Combined Total', value: combinedTotal, dollarCaption: dollarsFor(combinedTotal) },
      ]
    : [
        // No 401(k) in the picture — the only retirement savings to show
        // are whatever's going into an outside account (e.g. a Roth IRA),
        // so "Combined Total" is really just that same number restated
        // against the 15% goal.
        { label: 'Roth IRA / Outside Savings', value: otherPercent, dollarCaption: dollarsFor(otherPercent) },
        { label: 'Combined Total', value: combinedTotal, dollarCaption: dollarsFor(combinedTotal) },
      ]

  return (
    <StepContainer
      title="Your Retirement Accounts"
      subtitle="Here's a recap of what you told us"
      isExiting={isExiting}
    >
      {!hasEmployer401k && (
        <InfoBox
          type="info"
          message={`You indicated that you're ${EMPLOYMENT_LABELS[journeyData.employment] || journeyData.employment} and don't have a 401(k) — that's okay, here's where you stand instead.`}
        />
      )}

      <InfoBox
        type="why"
        message="Once you finish your full journey, your Financial Flight Path on Home turns these numbers into an exact, ordered set of steps — what to do first, and why."
        className="mb-6"
      />

      {/* Shown either way — someone without a 401(k) still has a real
          savings rate (e.g. a Roth IRA) worth seeing against the 15% goal,
          not just a text recommendation with no picture of where they
          actually stand. */}
      <div className={`grid grid-cols-1 ${STAT_GRID_COLS[statCards.length]} gap-4 text-center mb-2`}>
        {statCards.map((card) => <StatCard key={card.label} {...card} />)}
      </div>
      <p className="text-xs text-primary-500 text-center mb-6">
        Dollar amounts are estimated from your take-home pay, not gross salary.
      </p>

      <div className="space-y-1 mb-8">
        <div className="flex justify-between text-sm font-semibold text-primary-600">
          <span>Progress Toward {RETIREMENT_GOAL_PERCENT}% Goal</span>
          <span>{combinedTotal}% / {RETIREMENT_GOAL_PERCENT}%</span>
        </div>
        <div className="relative h-3 w-full bg-primary-300 rounded-full overflow-hidden">
          {hasEmployer401k ? (
            <>
              <div className="absolute top-0 left-0 h-full bg-accent-green-300 opacity-70" style={{ width: pct(combinedTotal) }} />
              <div className="absolute top-0 left-0 h-full bg-accent-green-500" style={{ width: pct(total401k) }} />
              <div className="absolute top-0 left-0 h-full bg-accent-green-800" style={{ width: pct(user) }} />
            </>
          ) : (
            <div className="absolute top-0 left-0 h-full bg-accent-green-500" style={{ width: pct(combinedTotal) }} />
          )}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-primary-600 leading-tight">
          {hasEmployer401k ? (
            <>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-accent-green-800 rounded-sm" />
                <span>Your 401(k)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-accent-green-500 rounded-sm" />
                <span>Employer Match</span>
              </div>
              {otherPercent > 0 && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-accent-green-300 rounded-sm opacity-70" />
                  <span>Outside Accounts</span>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-accent-green-500 rounded-sm" />
              <span>Roth IRA / Outside Savings</span>
            </div>
          )}
        </div>
      </div>

      <StepNavigation
        onBack={prevStep}
        onNext={() => transitionTo(nextStep)}
        isExiting={isExiting}
        nextLabel="Continue →"
      />
    </StepContainer>
  )
}

export default RetirementPlan
