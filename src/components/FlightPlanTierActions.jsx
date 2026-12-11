'use client'

import { useState } from 'react'
import TaskCheckbox from '@/components/ui/TaskCheckbox'
import { FIDELITY } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { getContributionSummary, getSetupOptions } from '@/utils/retirementMath'
import { HIGH_INTEREST_APR, rothIraNeedsFidelityMove } from '@/utils/flightPlan'

// Milestone check-ins: a tier's `actions` text is generated for display,
// but checking one off has to edit the real field that action describes —
// never a separate "done" flag — so the tier's own completion (computed
// from that field everywhere else) stays the single source of truth and
// can never disagree with what's checked off here. A tier with no clean
// single field behind its action (boost-to-15's advice text, "open a
// brokerage account" with nowhere yet to record it) gets no control here
// and falls back to plain text in FlightPlanDashboard.

const QuickButton = ({ children, onClick }) => (
  <button
    onClick={onClick}
    className="text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-full transition-colors"
  >
    {children}
  </button>
)

// Distinct from QuickButton (which checks an action off) — this opens the
// real step-by-step walkthrough instead, for the tiers that have one.
const GuideLink = ({ onClick, children }) => (
  <button
    onClick={onClick}
    className="text-xs font-semibold text-accent-green-700 hover:text-accent-green-800 underline"
  >
    {children}
  </button>
)

const AmountField = ({ label, value, onSave }) => {
  const [draft, setDraft] = useState(String(value || ''))
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm text-primary-600">{label}</label>
      <input
        type="number"
        inputMode="decimal"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="w-28 border border-primary-300 rounded-md px-2 py-1 text-sm"
      />
      <QuickButton onClick={() => onSave(Number(draft) || 0)}>Save</QuickButton>
    </div>
  )
}

// Only the balance. Opening the account (and the walkthrough for it) is
// the one big action at the top of EmergencyFundTopicPage — the page these
// tier cards render on — so repeating it down here as pills gave the same
// job two different-looking buttons on one screen.
const EmergencyFundActions = ({ journeyData, onUpdate }) => (
  <AmountField
    label="Current balance"
    value={journeyData.emergencyFundCurrentAmount}
    onSave={(value) => onUpdate('emergencyFundCurrentAmount', value)}
  />
)

const Capture401kMatchActions = ({ journeyData, onUpdate, onOpenGuide }) => {
  const { company } = getContributionSummary(journeyData)
  const { showRoth401kSetup } = getSetupOptions(journeyData)
  return (
    <div className="flex flex-col items-start gap-3">
      {/* Phrased as something the person did, because that's all this
          records — it can't reach into a 401(k) and change anything. */}
      <TaskCheckbox
        onChange={() => onUpdate('userContribution', company)}
        label={`I raised my contribution to ${company}%`}
      />
      {showRoth401kSetup && (
        <GuideLink onClick={() => onOpenGuide?.('roth-401k-setup')}>View step-by-step guide →</GuideLink>
      )}
    </div>
  )
}

const DebtPayoffActions = ({ journeyData, onUpdate }) => {
  const debts = journeyData.debts || []
  const highInterestDebts = debts.filter((d) => Number(d.apr) > HIGH_INTEREST_APR)

  const markPaidOff = (paidOff) => {
    onUpdate('debts', debts.filter((d) => d !== paidOff))
  }

  return (
    <div className="flex flex-col gap-2">
      {highInterestDebts.map((debt) => (
        <div key={`${debt.name}-${debt.apr}`} className="flex items-center gap-2.5">
          <span className="text-sm text-primary-700">{debt.name || 'This debt'} ({debt.apr}% APR)</span>
          <QuickButton onClick={() => markPaidOff(debt)}>Mark as paid off</QuickButton>
        </div>
      ))}
    </div>
  )
}

const MaxRothIraActions = ({ journeyData, onUpdate, onOpenGuide }) => {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const needsMove = rothIraNeedsFidelityMove(journeyData)

  if (!hasRoth) {
    // One write — two calls would drop the first (see Home.jsx).
    const openAtFidelity = () => onUpdate({
      contributesToOtherRetirementAccount: true,
      rothIraInstitution: FIDELITY,
    })
    return (
      <div className="flex flex-col items-start gap-3">
        <TaskCheckbox onChange={openAtFidelity} label="I opened a Roth IRA at Fidelity" />
        <GuideLink onClick={() => onOpenGuide?.('roth-ira-transfer')}>View step-by-step guide →</GuideLink>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {journeyData.willMaxRothIRA !== true && (
        <TaskCheckbox
          onChange={() => onUpdate('willMaxRothIRA', true)}
          label="I'm maxing it out this year"
        />
      )}
      {needsMove && (
        <>
          <TaskCheckbox
            onChange={() => onUpdate('rothIraInstitution', FIDELITY)}
            label="I moved it to Fidelity"
          />
          <GuideLink onClick={() => onOpenGuide?.('roth-ira-transfer')}>View step-by-step guide →</GuideLink>
        </>
      )}
    </div>
  )
}

// Two mutually exclusive answers, so radios — a checkbox here would imply
// both could be true at once, and a pill gives no hint that picking one
// rules the other out.
const INVESTMENT_METHODS = [
  { value: 'managed', label: 'Fidelity Go (managed)', hint: 'Fidelity picks and rebalances the investments for you.' },
  { value: 'self-directed', label: 'Self-directed', hint: 'You choose the funds yourself.' },
]

const InvestBeyondRetirementActions = ({ journeyData, onUpdate }) => {
  if (journeyData.investmentMethod) return null
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-primary-700 mb-2">How do you want to invest?</legend>
      <div className="flex flex-col gap-2">
        {INVESTMENT_METHODS.map((method) => (
          <label
            key={method.value}
            className="flex w-full cursor-pointer items-start gap-3.5 rounded-xl border-2 border-primary-300 bg-white px-4 py-3.5 transition-colors hover:border-accent-green-500 hover:bg-accent-green-50/50"
          >
            <input
              type="radio"
              name="investmentMethod"
              value={method.value}
              onChange={() => onUpdate('investmentMethod', method.value)}
              className="peer sr-only"
            />
            {/* The selected state is a thick border rather than a nested
                dot: peer-checked only reaches siblings of the input, so a
                dot inside this span could never be styled from it. */}
            <span
              aria-hidden="true"
              className="mt-0.5 h-6 w-6 shrink-0 rounded-full border-2 border-primary-400 bg-white transition-all peer-checked:border-[7px] peer-checked:border-accent-green-600 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-green-600 peer-focus-visible:ring-offset-2"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-primary-900">{method.label}</span>
              <span className="mt-0.5 block text-xs text-primary-600">{method.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const TIER_ACTION_COMPONENTS = {
  'starter-cushion': EmergencyFundActions,
  'fully-fund-emergency-savings': EmergencyFundActions,
  'capture-401k-match': Capture401kMatchActions,
  'pay-down-high-interest-debt': DebtPayoffActions,
  'max-roth-ira': MaxRothIraActions,
  'invest-beyond-retirement': InvestBeyondRetirementActions,
}

// Returns null when a tier has no clean single field to check off (e.g.
// boost-to-15's action is advisory text, not a discrete task) — the caller
// falls back to plain text for those.
const TierQuickActions = ({ tier, journeyData, onUpdate, onOpenGuide }) => {
  const ActionsComponent = TIER_ACTION_COMPONENTS[tier.id]
  if (!ActionsComponent) return null
  return <ActionsComponent journeyData={journeyData} onUpdate={onUpdate} onOpenGuide={onOpenGuide} />
}

export default TierQuickActions
