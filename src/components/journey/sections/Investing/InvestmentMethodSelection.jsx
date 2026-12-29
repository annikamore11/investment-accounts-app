import React, { useState } from 'react'
import FundResearch from '@/components/FundResearch'
import OptionGrid from '@/components/ui/OptionGrid'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'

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

const InvestmentMethodSelection = ({ journeyData, onNext }) => {
  const [selectedMethod, setSelectedMethod] = useState(journeyData.investmentMethod || null)

  return (
    <StepContainer
      title="Choose your investment strategy"
      subtitle="Your strategy guides how you divide money among stocks, bonds and cash. That mix affects how much you could gain or lose."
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
        onNext={() => onNext(selectedMethod)}
        canGoNext={selectedMethod !== null}
      />
    </StepContainer>
  )
}

export default InvestmentMethodSelection
