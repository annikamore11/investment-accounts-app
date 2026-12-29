'use client'

import { useState } from 'react'
import DollarInput from '@/components/ui/DollarInput'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import StepPrompt from '@/components/ui/StepPrompt'
import useStepTransition from '@/hooks/useStepTransition'
import { getDebtMinPayments, getTotalExpenses } from '@/utils/budgetMath'
import EmergencyBalance from './EmergencyBalance'

const dollars = (amount) => `$${amount.toLocaleString('en-US')}`

const SelectEmergencyAmount = ({ journeyData, updateJourneyData, nextStep, prevStep, reviewing = false }) => {
  const { isExiting, transitionTo } = useStepTransition()
  const [goal, setGoal] = useState(Math.round(Number(journeyData.emergencyFundGoal)) || '')
  const [balance, setBalance] = useState(journeyData.emergencyFundCurrentAmount ?? '')
  const monthlyExpenses = getTotalExpenses(journeyData)
  const minimumPayments = getDebtMinPayments(journeyData)
  // Keep the combined dashboard edit available once the account question is answered.
  const reviewBalance = reviewing && typeof journeyData.hasEmergencyFund === 'boolean'
  const canSave = goal > 0 || (reviewing && (goal !== '' || (reviewBalance && balance !== '')))

  const handleNext = () => {
    const fields = { emergencyFundGoal: Number(goal) }
    if (reviewBalance) fields.emergencyFundCurrentAmount = Number(balance)
    updateJourneyData(fields)
    transitionTo(nextStep)
  }

  return (
    <StepContainer preview={{ emergencyFundGoal: goal }}
      title="Your savings goal"
      subtitle="A common goal is 3–6 months of expenses so you can keep paying bills if your income stops. If your pay varies, a larger fund can give you more time."
      isExiting={isExiting}
    >
      {monthlyExpenses > 0 && (
        <div className="@container mb-6">
          <p className="mb-3 text-base text-primary-700">
            Your budget shows <strong className="font-semibold text-primary-900">{dollars(monthlyExpenses)} a month</strong> in spending{minimumPayments > 0 && ' and minimum debt payments'}.
          </p>
          <h3 id="emergency-goal-prompt" className="mb-3 text-base font-semibold text-primary-900">
            Pick how much you’d like to save.
          </h3>
          <div role="group" aria-labelledby="emergency-goal-prompt" className="grid grid-cols-2 gap-3 @lg:grid-cols-4">
            {[3, 4, 5, 6].map((months) => {
              const amount = Math.round(monthlyExpenses * months)
              return (
                <button
                  key={months}
                  type="button"
                  onClick={() => setGoal(amount)}
                  aria-pressed={goal === amount}
                  className="rounded-lg border border-primary-300 bg-onboarding-field px-2 py-3 transition-colors hover:border-accent-green-500 aria-pressed:border-accent-green-600 aria-pressed:bg-accent-green-50 aria-pressed:ring-1 aria-pressed:ring-accent-green-600"
                >
                  <span className="block text-lg font-semibold tabular-nums text-primary-900">{dollars(amount)}</span>
                  <span className="text-xs text-primary-600">{months} months</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {monthlyExpenses === 0 && (
        <p className="mb-4 text-sm text-primary-600">
          Enter your own goal for now. Add spending in Budget &amp; Income to see suggested amounts.
        </p>
      )}
      <StepPrompt htmlFor="emergency-goal" label="Target amount" />
      <DollarInput id="emergency-goal" value={goal} onChange={setGoal} placeholder="Enter your own goal" compact />

      {reviewBalance && (
        <EmergencyBalance hasAccount={journeyData.hasEmergencyFund} goal={goal} balance={balance} onChange={setBalance} />
      )}

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={canSave}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default SelectEmergencyAmount
