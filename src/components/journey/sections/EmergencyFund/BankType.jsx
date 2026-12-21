'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepPrompt from '@/components/ui/StepPrompt'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'

const bankOptions = [
  { value: 'large', label: 'National bank', description: 'Serves customers nationwide' },
  { value: 'regional', label: 'Regional bank or credit union', description: 'Local banks and all credit unions' },
]

const BankType = ({ journeyData, updateJourneyData, nextStep, prevStep }) => {
  const [bankType, setBankType] = useState(journeyData.bankType || '')
  const { isExiting, transitionTo } = useStepTransition()

  const handleNext = () => {
    updateJourneyData('bankType', bankType)
    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title="What’s an emergency fund?"
      subtitle="It’s cash you set aside and can reach quickly. It can cover a surprise car repair or help pay rent between jobs, so you’re less likely to need a loan."
      isExiting={isExiting}
    >
      <StepPrompt label="Where do you bank?">
        National banks include Chase, Bank of America, Wells Fargo, Citi, Capital One and online banks that serve customers nationwide.
        If you link an account later, we’ll tailor the instructions to your bank type.
      </StepPrompt>
      <OptionGrid
        options={bankOptions}
        selectedValue={bankType}
        onChange={setBankType}
        groupLabel="Where do you bank?"
      />

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={!!bankType}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default BankType
