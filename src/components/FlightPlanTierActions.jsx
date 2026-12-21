'use client'

import TaskCheckbox from '@/components/ui/TaskCheckbox'
import { FIDELITY } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { getSetupOptions } from '@/utils/retirementMath'
import { rothIraNeedsFidelityMove } from '@/utils/flightPlan'

const GuideLink = ({ onClick, children }) => (
  <button
    onClick={onClick}
    className="text-xs font-semibold text-accent-green-700 hover:text-accent-green-800 underline"
  >
    {children}
  </button>
)

const Capture401kMatchActions = ({ journeyData, onOpenGuide }) => {
  const { showRoth401kSetup } = getSetupOptions(journeyData)
  return showRoth401kSetup
    ? <GuideLink onClick={() => onOpenGuide?.('roth-401k-setup')}>View step-by-step guide →</GuideLink>
    : null
}

const MaxRothIraActions = ({ journeyData, onUpdate, onOpenGuide }) => {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const needsMove = rothIraNeedsFidelityMove(journeyData)

  if (!hasRoth) {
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

  if (!needsMove) return null
  return (
    <div className="flex flex-col items-start gap-3">
      <TaskCheckbox
        onChange={() => onUpdate('rothIraInstitution', FIDELITY)}
        label="I moved it to Fidelity"
      />
      <GuideLink onClick={() => onOpenGuide?.('roth-ira-transfer')}>View step-by-step guide →</GuideLink>
    </div>
  )
}

const TIER_ACTION_COMPONENTS = {
  'capture-401k-match': Capture401kMatchActions,
  'max-roth-ira': MaxRothIraActions,
}

const TierQuickActions = ({ tier, journeyData, onUpdate, onOpenGuide }) => {
  const ActionsComponent = TIER_ACTION_COMPONENTS[tier.id]
  if (!ActionsComponent) return null
  return <ActionsComponent journeyData={journeyData} onUpdate={onUpdate} onOpenGuide={onOpenGuide} />
}

export default TierQuickActions
