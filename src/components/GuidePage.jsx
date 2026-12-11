'use client'

import { ArrowLeft } from 'lucide-react'
import FidelitySetupGuide from './journey/sections/EmergencyFund/FidelitySetupGuide'
import RothIraTransferGuide from './journey/sections/Retirement/RothIraTransferGuide'
import RothIn401kSetupGuide from './journey/sections/Retirement/RothIn401kSetupGuide'

const GUIDES = {
  'fidelity-setup': FidelitySetupGuide,
  'roth-ira-transfer': RothIraTransferGuide,
  'roth-401k-setup': RothIn401kSetupGuide,
}

// These three were built as journey steps, and used to open from the
// dashboard as a full-screen overlay that covered the sidebar and still
// ended in the wizard's "Continue to Next Section" button — pointing at a
// next section that doesn't exist out here. Opened from Home they now
// render as an ordinary page of the topic the person came from: same
// sidebar, same scroll container, one "Back to …" link out. Passing no
// nextStep/prevStep is what drops the journey footer (see
// StepNavigation.jsx); each guide's own Previous/Next arrows still move
// between its sub-steps.
const GuidePage = ({ guide, journeyData, backLabel, onBack }) => {
  const Guide = guide && GUIDES[guide]
  if (!Guide) return null

  return (
    <div className="mb-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-canvas-muted hover:text-canvas-heading"
      >
        <ArrowLeft className="w-4 h-4" /> Back to {backLabel}
      </button>

      <Guide journeyData={journeyData} />
    </div>
  )
}

export default GuidePage
