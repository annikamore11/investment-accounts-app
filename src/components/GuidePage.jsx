'use client'

import FidelitySetup from './FidelitySetup'
import { ArrowLeft } from 'lucide-react'
import FidelitySetupGuide from './journey/sections/EmergencyFund/FidelitySetupGuide'
import RothIraTransferGuide from './journey/sections/Retirement/RothIraTransferGuide'

const GUIDES = {
  'fidelity-plan': FidelitySetup,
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
