'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import { RetirementSavingsAmount } from '@/components/ui/SavingsAmount'
import useStepTransition from '@/hooks/useStepTransition'
import { parseBalanceCents } from '@/utils/paycheckPlan'

export default function RetirementSavings({ journeyData, updateJourneyData, nextStep }) {
  const saved = journeyData.retirementBalanceCents
  const [balance, setBalance] = useState(saved == null ? '' : String(saved / 100))
  const { isExiting, transitionTo } = useStepTransition()
  const retirementBalanceCents = parseBalanceCents(balance)

  return (
    <StepContainer title="Your retirement savings" preview={{ retirementBalanceCents }} isExiting={isExiting}>
      <RetirementSavingsAmount value={balance} onChange={setBalance} />
      <StepNavigation
        isExiting={isExiting}
        canGoNext={balance === '' || retirementBalanceCents !== null}
        onNext={() => {
          updateJourneyData({ retirementBalanceCents })
          transitionTo(nextStep)
        }}
      />
    </StepContainer>
  )
}
