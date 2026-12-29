'use client'

import { useState } from 'react'
import HoldingFields, { blankHolding, logExplanation } from '@/components/HoldingFields'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import { goalInvestmentFields } from '@/utils/goalAccount'
import { currentRothHoldings, retirementProvider, rothInvestmentAnswer, rothLogFields, validateHoldings } from '@/utils/retirementInvestments'

const options = [
  { value: 'invested', label: 'Yes' },
  { value: 'not-yet', label: 'Not yet' },
  { value: 'unsure', label: 'I’m not sure' },
]

export function GoalInvestmentCheck(props) {
  return <InvestmentCheck {...props} goal />
}

export default function InvestmentCheck({ journeyData, updateJourneyData, nextStep, goal = false }) {
  const { isExiting, transitionTo } = useStepTransition()
  const provider = retirementProvider(journeyData, 'roth')
  const saved = goal ? journeyData.goalAccountSetup?.investments : journeyData.retirementHoldings?.roth
  const label = goal ? 'Goal' : 'Roth IRA'
  const [status, setStatus] = useState(() => goal ? saved?.status ?? null : rothInvestmentAnswer(journeyData))
  const [draft, setDraft] = useState(() => {
    const holdings = goal ? saved?.holdings ?? [] : currentRothHoldings(journeyData)
    return holdings.length ? holdings : [blankHolding]
  })
  const result = validateHoldings(draft)
  const invested = status === 'invested'
  const title = goal ? 'Is the money for this goal already invested?' : 'Are your Roth IRA contributions invested?'

  const handleNext = () => {
    updateJourneyData(goal
      ? goalInvestmentFields(journeyData, status, result.holdings)
      : rothLogFields(journeyData, provider, status, result.holdings))
    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title={title}
      subtitle={goal
        ? 'Check Holdings or Positions in your investment account. Include only investments for this goal.'
        : 'Money you add to a Roth IRA can sit in cash until you or your provider buy investments.'}
      isExiting={isExiting}
    >
      <OptionGrid options={options} selectedValue={status} onChange={setStatus} columns={3} groupLabel={title} />
      {status && (
        <div className="mt-5 space-y-3 text-primary-700">
          {invested ? (
            <>
              <h3 className="text-base font-semibold text-primary-900">{goal ? 'What do you own for this goal?' : 'What do you own in your Roth IRA?'}</h3>
              <p className="text-sm">{logExplanation}</p>
              {!goal && saved?.holdings.length > 0 && saved.provider !== provider && (
                <p className="text-sm">Saving this list will replace the investments you recorded for your previous provider.</p>
              )}
              <HoldingFields label={label} draft={draft} setDraft={setDraft} error={result.error} total={result.total} onboarding />
            </>
          ) : (
            <p className="rounded-xl border border-primary-300 bg-onboarding-field p-4 text-sm leading-relaxed">
              {goal ? (status === 'unsure'
                ? 'Look for fund names beside your cash balance. Check pending purchases before placing a new order.'
                : 'In your Action plan, you’ll compare investments and save your choices for this goal.')
              : status === 'unsure'
                ? 'Open your Roth IRA and look under Holdings or Positions. Look for fund names alongside your cash balance. You can add them later under Retirement.'
                : 'After the questions, you can compare investments and learn how to buy them under Retirement.'}
            </p>
          )}
        </div>
      )}
      <StepNavigation onNext={handleNext} nextLabel={goal ? 'Finish questions' : 'Continue'} canGoNext={status !== null && (!invested || !result.error)} isExiting={isExiting} />
    </StepContainer>
  )
}
