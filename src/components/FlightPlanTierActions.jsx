'use client'

import { useState } from 'react'
import { FIDELITY } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { getContributionSummary } from '@/utils/retirementMath'
import { HIGH_INTEREST_APR, emergencyFundNeedsFidelityMove, rothIraNeedsFidelityMove } from '@/utils/flightPlan'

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
    className="text-xs font-semibold text-accent-purple-700 bg-accent-purple-100 hover:bg-accent-purple-200 px-3 py-1.5 rounded-full transition-colors"
  >
    {children}
  </button>
)

const AmountField = ({ label, value, onSave }) => {
  const [draft, setDraft] = useState(String(value || ''))
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm text-gray-600">{label}</label>
      <input
        type="number"
        inputMode="decimal"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="w-28 border border-gray-300 rounded-md px-2 py-1 text-sm"
      />
      <QuickButton onClick={() => onSave(Number(draft) || 0)}>Save</QuickButton>
    </div>
  )
}

const EmergencyFundActions = ({ journeyData, onUpdate }) => {
  const needsMove = emergencyFundNeedsFidelityMove(journeyData)

  const markMoved = () => {
    if (journeyData.hasEmergencyFund === true) {
      onUpdate('existingEmergencyFundInstitution', FIDELITY)
    } else {
      onUpdate('emergencyFundInstitution', FIDELITY)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <AmountField
        label="Current balance"
        value={journeyData.emergencyFundCurrentAmount}
        onSave={(value) => onUpdate('emergencyFundCurrentAmount', value)}
      />
      {needsMove && <QuickButton onClick={markMoved}>I moved it to Fidelity</QuickButton>}
    </div>
  )
}

const Capture401kMatchActions = ({ journeyData, onUpdate }) => {
  const { company } = getContributionSummary(journeyData)
  return <QuickButton onClick={() => onUpdate('userContribution', company)}>Raise it to {company}%</QuickButton>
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
          <span className="text-sm text-gray-700">{debt.name || 'This debt'} ({debt.apr}% APR)</span>
          <QuickButton onClick={() => markPaidOff(debt)}>Mark as paid off</QuickButton>
        </div>
      ))}
    </div>
  )
}

const MaxRothIraActions = ({ journeyData, onUpdate }) => {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const needsMove = rothIraNeedsFidelityMove(journeyData)

  if (!hasRoth) {
    const openAtFidelity = () => {
      onUpdate('contributesToOtherRetirementAccount', true)
      onUpdate('rothIraInstitution', FIDELITY)
    }
    return <QuickButton onClick={openAtFidelity}>I opened one at Fidelity</QuickButton>
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {journeyData.willMaxRothIRA !== true && (
        <QuickButton onClick={() => onUpdate('willMaxRothIRA', true)}>I&apos;m maxing it out this year</QuickButton>
      )}
      {needsMove && (
        <QuickButton onClick={() => onUpdate('rothIraInstitution', FIDELITY)}>I moved it to Fidelity</QuickButton>
      )}
    </div>
  )
}

const InvestBeyondRetirementActions = ({ journeyData, onUpdate }) => {
  if (journeyData.investmentMethod) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <QuickButton onClick={() => onUpdate('investmentMethod', 'managed')}>Fidelity Go (managed)</QuickButton>
      <QuickButton onClick={() => onUpdate('investmentMethod', 'self-directed')}>Self-directed</QuickButton>
    </div>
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
const TierQuickActions = ({ tier, journeyData, onUpdate }) => {
  const ActionsComponent = TIER_ACTION_COMPONENTS[tier.id]
  if (!ActionsComponent) return null
  return <ActionsComponent journeyData={journeyData} onUpdate={onUpdate} />
}

export default TierQuickActions
