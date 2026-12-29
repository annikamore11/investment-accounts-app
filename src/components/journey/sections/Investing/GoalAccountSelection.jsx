'use client'

import { useState } from 'react'
import OptionGrid from '@/components/ui/OptionGrid'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import StepPrompt from '@/components/ui/StepPrompt'
import useStepTransition from '@/hooks/useStepTransition'
import { asksAboutGoalInvestments, GOAL_LOCATIONS, getGoalAccountChoice, getGoalSetupOptions, shouldOfferGoalTransfer } from '@/utils/goalAccount'

const accountStatus = [
  { value: true, label: 'Yes, it’s set up' },
  { value: false, label: 'Not yet' },
]

const transferOptions = [
  { value: true, label: 'Yes, add to my plan' },
  { value: false, label: 'Keep it here for now' },
]

const walkthroughOptions = [
  { value: true, label: 'Yes, add to my plan' },
  { value: false, label: 'No, I’ll manage it myself' },
]

export default function GoalAccountSelection({ journeyData, updateJourneyData, nextStep }) {
  const { isExiting, transitionTo } = useStepTransition()
  const goal = journeyData.investingGoals?.[0]
  const saved = journeyData.goalAccountSetup
  const existing = saved?.status === 'ready' || saved?.moveToFidelity != null
  const [hasAccount, setHasAccount] = useState(saved ? existing : null)
  const { atFidelity, fidelityHint, cash, managed } = getGoalSetupOptions(journeyData)
  const walkthroughQuestion = cash ? 'Add a Fidelity cash account walkthrough to your plan?'
    : managed ? 'Add a Fidelity Go walkthrough to your plan?'
      : 'Add a Fidelity brokerage account walkthrough to your plan?'
  const [addWalkthrough, setAddWalkthrough] = useState(
    !existing && saved?.type === (cash ? 'cash' : 'brokerage') && ['pending', 'later'].includes(saved.status)
      ? saved.status === 'pending' : null
  )
  const [location, setLocation] = useState(existing ? saved.location || '' : '')
  const [moveToFidelity, setMoveToFidelity] = useState(saved?.moveToFidelity ?? null)
  const selected = GOAL_LOCATIONS.find((option) => option.value === location)
  const choice = getGoalAccountChoice(journeyData, { hasAccount, location, moveToFidelity, addWalkthrough })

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
            {GOAL_LOCATIONS.filter(item => item.value !== 'brokerage' || saved?.location === 'brokerage').map(({ value, label }) => (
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
              <p className="mt-2 text-sm text-primary-700">We’ll include the transfer in your Fidelity guide after the questions. Monjoy won’t move any money.</p>
            </div>
          ) : selected?.tip && <p className="mt-2 text-sm leading-relaxed text-primary-700">{selected.tip}</p>}
        </div>
      )}
      {hasAccount === false && (
        <div className="mt-5">
          {atFidelity && <p className="mb-3 text-sm leading-relaxed text-primary-700">{fidelityHint}</p>}
          <StepPrompt label={walkthroughQuestion} />
          <OptionGrid options={walkthroughOptions} groupLabel={walkthroughQuestion}
            selectedValue={addWalkthrough} onChange={setAddWalkthrough} />
          <p className="mt-2 text-sm text-primary-700">
            {addWalkthrough === false
              ? 'You can add the guide later in Investing.'
              : 'We’ll show you how to open the account during setup. Nothing opens here.'}
          </p>
        </div>
      )}
      <StepNavigation
        onNext={handleNext}
        nextLabel={asksAboutGoalInvestments({ ...journeyData, goalAccountSetup: choice }) ? 'Continue' : 'Finish questions'}
        canGoNext={Boolean(choice)}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}
