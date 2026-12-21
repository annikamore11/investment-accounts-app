import React, { useState } from 'react'
import FundResearch from '@/components/FundResearch'
import OptionGrid from '@/components/ui/OptionGrid'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'

const METHODS = [
  {
    value: 'self-directed',
    label: 'Choose my own investments',
    description: 'I’ll compare funds and review my mix over time.',
  },
  {
    value: 'managed',
    label: 'Have my investments managed',
    description: 'A service picks and adjusts my mix, usually for a fee.',
  },
]

const InvestmentMethodSelection = ({ journeyData, updateJourneyData, nextStep }) => {
  const { isExiting, direction, transitionTo } = useStepTransition()
  const [selectedMethod, setSelectedMethod] = useState(journeyData.investmentMethod || null)

  const handleNext = () => {
    updateJourneyData('investmentMethod', selectedMethod)
    transitionTo(nextStep, 'forward')
  }

  return (
    <StepContainer
      title="Choose your investment strategy"
      subtitle={journeyData.investingGoals?.[0]?.approach === 'cash'
        ? 'You chose cash for this goal. For future investing, think about who should choose your mix of stocks and bonds.'
        : 'Your strategy guides how you divide money among stocks, bonds and cash. That mix affects how much you could gain or lose.'}
      isExiting={isExiting}
      direction={direction}
    >
      <p className="mb-4 text-sm leading-relaxed text-primary-700">
        One fund can hold hundreds of companies. Spreading money across companies and industries is called <strong>diversification</strong>. It can soften the impact of one company doing poorly.
      </p>
      <h3 className="mb-3 text-base font-semibold text-primary-900">Who should pick the investments?</h3>
      <OptionGrid
        options={METHODS}
        selectedValue={selectedMethod}
        onChange={setSelectedMethod}
        groupLabel="Investment method"
      />

      <FundResearch onboarding />
      <StepNavigation
        onNext={handleNext}
        canGoNext={selectedMethod !== null}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default InvestmentMethodSelection
