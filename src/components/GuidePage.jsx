'use client'

import { ArrowLeft } from 'lucide-react'
import FidelitySetupGuide from './journey/sections/EmergencyFund/FidelitySetupGuide'
import RothIraTransferGuide from './journey/sections/Retirement/RothIraTransferGuide'
import AccountSetupWalkthrough from './AccountSetupWalkthrough'
import { getGoalAccountType } from '@/utils/accountSetup'

function GoalSetupGuide({ journeyData, onUpdate, onDone }) {
  const setup = journeyData.goalAccountSetup
  const type = getGoalAccountType(journeyData.investingGoals?.[0], setup)
  return (
    <div className="plan-type space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight text-canvas-heading md:text-4xl">
        {type === 'cash' ? 'Goal savings walkthrough' : 'Investing walkthrough'}
      </h1>
      <AccountSetupWalkthrough
        type={type}
        journeyData={journeyData}
        startingCents={setup.startingCents}
        onComplete={(startingCents) => {
          onUpdate('goalAccountSetup', { ...setup, startingCents })
          onDone()
        }}
      />
    </div>
  )
}

const GUIDES = {
  'goal-setup': GoalSetupGuide,
  'fidelity-setup': FidelitySetupGuide,
  'roth-ira-transfer': RothIraTransferGuide,
}

const GuidePage = ({ guide, journeyData, onUpdate, backLabel, onBack }) => {
  const Guide = guide && GUIDES[guide]
  if (!Guide) return null

  return (
    <div className="plan-type mb-14">
      <button
        type="button"
        onClick={onBack}
        className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm text-canvas-muted hover:text-canvas-heading"
      >
        <ArrowLeft className="w-4 h-4" /> Back to {backLabel}
      </button>

      <Guide journeyData={journeyData} onUpdate={onUpdate} onDone={onBack} />
    </div>
  )
}

export default GuidePage
