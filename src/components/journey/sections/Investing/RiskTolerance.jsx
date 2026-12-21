import React, { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'

const RiskTolerance = ({ journeyData, updateJourneyData, nextStep }) => {
  const { isExiting, direction, transitionTo } = useStepTransition()
  const goal = journeyData.investingGoals?.[0]
  const [riskLevel, setRiskLevel] = useState(journeyData.riskTolerance || 5)

  const handleNext = () => {
    updateJourneyData('riskTolerance', riskLevel)
    transitionTo(nextStep, 'forward')
  }

  const getRiskLabel = () => {
    if (riskLevel === 1) return 'Very Conservative'
    if (riskLevel <= 3) return 'Conservative'
    if (riskLevel <= 6) return 'Moderate'
    if (riskLevel <= 8) return 'Aggressive'
    return 'Very Aggressive'
  }

  return (
    <StepContainer
      title="How comfortable are you with investment ups and downs?"
      subtitle={goal?.approach === 'cash'
        ? 'You chose savings for this goal. Think about how you’d feel if you invested for a future goal and the value dropped.'
        : 'Imagine your investments dropped in value just before you needed the money. How would that affect your plans?'}
      isExiting={isExiting}
      direction={direction}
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
          <div className="mt-3 space-y-4">
            <p className="text-primary-700 leading-relaxed">
              Investment risk tolerance measures how comfortable you are with the possibility of your investments losing value in the short term for the potential of higher returns over time.
            </p>

            <div className="bg-primary-50 rounded-lg p-5 border border-primary-200 space-y-3">
              <div>
                <span className="font-semibold text-primary-900">Level 1:</span>
                <span className="text-primary-700 ml-2">You prioritize protecting your money above all else and cannot tolerate seeing it decrease, even temporarily.</span>
              </div>
              <div>
                <span className="font-semibold text-primary-900">Levels 2-6:</span>
                <span className="text-primary-700 ml-2">You can handle some market fluctuations and are willing to accept moderate ups and downs for better long-term growth potential.</span>
              </div>
              <div>
                <span className="font-semibold text-primary-900">Levels 7-10:</span>
                <span className="text-primary-700 ml-2">You're comfortable with significant market volatility and are willing to accept large swings in your account balance to maximize long-term growth.</span>
              </div>
            </div>

            <p className="text-sm text-primary-600 italic">
              There's no right or wrong answer—everyone has different comfort levels with risk.
            </p>
          </div>

        </details>
      </div>

      <StepNavigation
        onNext={handleNext}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default RiskTolerance
