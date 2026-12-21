'use client'

import { useState } from 'react'
import OptionGrid from '@/components/ui/OptionGrid'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import StepPrompt from '@/components/ui/StepPrompt'
import useStepTransition from '@/hooks/useStepTransition'
import { asksAboutGoalInvestments, GOAL_LOCATIONS, getFidelityQuestion, getGoalAccountChoice, getGoalSetupOptions, shouldOfferGoalTransfer } from '@/utils/goalAccount'

const accountStatus = [
  { value: true, label: 'Yes, it’s set up' },
  { value: false, label: 'Not yet' },
]

const providers = [
  { value: 'fidelity', label: 'Fidelity' },
  { value: 'other', label: 'Another provider' },
]

const transferOptions = [
  { value: true, label: 'Yes, show me how' },
  { value: false, label: 'Keep it here for now' },
]

export default function GoalAccountSelection({ journeyData, updateJourneyData, nextStep }) {
  const { isExiting, transitionTo } = useStepTransition()
  const goal = journeyData.investingGoals?.[0]
  const saved = journeyData.goalAccountSetup
  const existing = saved?.status === 'ready' || saved?.moveToFidelity != null
  const [hasAccount, setHasAccount] = useState(saved ? existing : null)
  const { atFidelity, fidelityHint } = getGoalSetupOptions(journeyData)
  const [location, setLocation] = useState(existing ? saved.location || '' : '')
  const [moveToFidelity, setMoveToFidelity] = useState(saved?.moveToFidelity ?? null)
  const [provider, setProvider] = useState(
    (!existing && saved?.provider) || (atFidelity ? 'fidelity' : null)
  )
  const selected = GOAL_LOCATIONS.find((option) => option.value === location)
  const choice = getGoalAccountChoice(journeyData, { hasAccount, location, provider, moveToFidelity })

  const followUp = choice && getFidelityQuestion({ ...journeyData, goalAccountSetup: choice })

  const handleNext = () => {
    updateJourneyData('goalAccountSetup', choice)
    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title={goal?.name ? 'Do you already have an account for this goal?' : 'Do you already have an account you could use?'}
      isExiting={isExiting}
    >
      <OptionGrid
        options={accountStatus}
        groupLabel="Account status"
        selectedValue={hasAccount}
        onChange={setHasAccount}
        className="[--option-columns:2]"
      />
      {hasAccount && (
        <div className="mt-5">
          <StepPrompt htmlFor="goal-account-location" label="Where do you keep it?" />
          <select
            id="goal-account-location"
            required
            value={location}
            onChange={(event) => {
              setLocation(event.target.value)
              setMoveToFidelity(null)
            }}
            className="w-full min-w-0 rounded-lg border border-primary-300 bg-onboarding-field p-3 text-base font-medium text-primary-900"
          >
            <option value="" disabled>Choose an account type</option>
            {GOAL_LOCATIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {shouldOfferGoalTransfer(goal, location) ? (
            <div className="mt-4">
              <p className="mb-3 text-sm leading-relaxed text-primary-700">
                You chose to invest in the market. The money in this account is still in cash.
              </p>
              <StepPrompt label="Would you like to move this money to Fidelity to invest it?" />
              <OptionGrid options={transferOptions} groupLabel="Move goal savings to Fidelity" selectedValue={moveToFidelity} onChange={setMoveToFidelity} />
              <p className="mt-2 text-sm text-primary-700">FundJoi won’t transfer any money.</p>
            </div>
          ) : selected?.tip && <p className="mt-2 text-sm leading-relaxed text-primary-700">{selected.tip}</p>}
        </div>
      )}
      {hasAccount === false && (
        <div className="mt-5">
          <StepPrompt label="Choose a setup guide" />
          <p className="mb-3 text-sm leading-relaxed text-primary-700">
            {atFidelity ? fidelityHint : 'After these questions, we’ll walk you through setting up your account.'}
          </p>
          <OptionGrid options={providers} selectedValue={provider} onChange={setProvider} groupLabel="Setup guide" className="[--option-columns:2]" />
        </div>
      )}
      <StepNavigation
        onNext={handleNext}
        nextLabel={(followUp && followUp.answer == null) || asksAboutGoalInvestments({ ...journeyData, goalAccountSetup: choice }) ? 'Continue' : 'Finish questions'}
        canGoNext={Boolean(choice)}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}
