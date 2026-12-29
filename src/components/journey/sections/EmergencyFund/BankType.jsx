'use client'

import { useState } from 'react'
import { getTotalExpenses } from '@/utils/budgetMath'
import StepContainer from '@/components/ui/StepContainer'
import StepPrompt from '@/components/ui/StepPrompt'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'

const bankOptions = [
  { value: 'large', label: 'National bank', description: 'Serves customers nationwide' },
  { value: 'regional', label: 'Regional bank or credit union', description: 'Local banks and all credit unions' },
]

const BankType = ({ journeyData, updateJourneyData, nextStep, prevStep, guided }) => {
  const monthly = getTotalExpenses(journeyData)
  const [bankType, setBankType] = useState(journeyData.bankType || '')
  const { isExiting, transitionTo } = useStepTransition()

  const handleNext = () => {
    updateJourneyData('bankType', bankType)
    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title={guided ? 'Where do you bank?' : 'What if a surprise bill came up?'}
      subtitle={guided ? undefined : `An emergency fund is cash you keep within reach for things like an urgent car repair. ${monthly > 0 ? `You’ve listed $${monthly.toLocaleString('en-US')} in monthly expenses. Let’s use that to pick a savings goal.` : 'Let’s figure out how much you’d like to set aside.'}`}
      isExiting={isExiting}
    >
      <StepPrompt label={guided ? 'Choose the type of bank you use most.' : 'Where do you bank?'}>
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
