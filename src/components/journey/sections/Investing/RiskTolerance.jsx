import React, { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'

const RiskTolerance = ({ journeyData, onNext }) => {
  const [riskLevel, setRiskLevel] = useState(Number(journeyData.riskTolerance) || 5)

  const getRiskLabel = () => {
    if (riskLevel === 1) return 'Very Conservative'
    if (riskLevel <= 3) return 'Conservative'
    if (riskLevel <= 6) return 'Moderate'
    if (riskLevel <= 8) return 'Aggressive'
    return 'Very Aggressive'
  }

  return (
    <StepContainer
      title="How much risk feels right?"
      subtitle="Imagine your investments dropped just before you needed the money. How much would that affect your plans?"
    >
      <div className="space-y-6">
        {/* Risk Level Display */}
        <div className="flex flex-wrap items-baseline gap-x-3 rounded-lg border border-primary-300 bg-onboarding-field px-4 py-3">
          <div className="text-3xl font-semibold tabular-nums text-primary-900">
            {riskLevel}
          </div>
          <div className="text-base font-medium text-primary-700">
            {getRiskLabel()}
          </div>
        </div>

        {/* Slider */}
        <div>
          <label htmlFor="risk-tolerance-slider" className="sr-only">Risk tolerance level, 1 to 10</label>
          <input
            id="risk-tolerance-slider"
            type="range"
            min="1"
            max="10"
            value={riskLevel}
            onChange={(e) => setRiskLevel(parseInt(e.target.value))}
            aria-valuetext={`${riskLevel}, ${getRiskLabel()}`}
            className="w-full h-3 bg-primary-200 rounded-lg appearance-none cursor-pointer accent-accent-green-600"
          />
          <div className="mt-2 flex justify-between gap-3 text-sm text-primary-600" aria-hidden="true">
            <span>1 · Prefer stability</span>
            <span className="text-right">10 · Comfortable with big swings</span>
          </div>
        </div>
        <details className="border-t border-primary-300 pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-accent-green-700">What the risk levels mean</summary>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-primary-700">
            <p><strong>1–3</strong> · Even a small drop would make me rethink my plans.</p>
            <p><strong>4–6</strong> · I can handle some ups and downs while I save.</p>
            <p><strong>7–10</strong> · I’m comfortable with bigger swings and could wait if the market fell.</p>
          </div>
        </details>
      </div>

      <StepNavigation onNext={() => onNext(riskLevel)} />
    </StepContainer>
  )
}

export default RiskTolerance
