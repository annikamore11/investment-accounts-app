import React, { useState } from 'react'
import { getGoalTimeline } from '@/utils/accountSetup'
import { GOAL_APPROACHES, getGoalAccountChoice } from '@/utils/goalAccount'
import SavingsAmount from '@/components/ui/SavingsAmount'
import { formatCents, parseBalanceCents } from '@/utils/paycheckPlan'
import OptionGrid from '@/components/ui/OptionGrid'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import StepPrompt from '@/components/ui/StepPrompt'
import useStepTransition from '@/hooks/useStepTransition'

const fieldStyle = 'w-full rounded-lg border bg-onboarding-field px-4 py-3 text-base text-primary-900 placeholder:text-primary-600 focus-visible:outline-2 focus-visible:outline-accent-green-600'
const labelStyle = 'mb-2 block text-base font-medium text-primary-900'

const GoalSelection = ({ journeyData, updateJourneyData, nextStep, reviewing }) => {
  const { isExiting, direction, transitionTo } = useStepTransition()
  const [goal, setGoal] = useState(() => {
    const current = journeyData.investingGoals?.[0]
    return {
      name: current?.name ?? '', amount: String(current?.amount ?? ''), timeframe: String(current?.timeframe ?? ''),
      approach: current?.approach ?? (current ? journeyData.goalAccountSetup?.type : null) ?? null,
    }
  })
  const existingCents = journeyData.investingGoals?.[0]?.savedCents
  const [balance, setBalance] = useState(existingCents == null ? '' : String(existingCents / 100))
  const savedCents = parseBalanceCents(balance)
  const validBalance = balance === '' || savedCents != null
  const [errors, setErrors] = useState({})

  const updateGoal = (field, value) => {
    setGoal({ ...goal, [field]: value })

    // Clear error for this field when user starts typing
    if (errors[field]) {
      setErrors({
        ...errors,
        [field]: null
      })
    }
  }

  const validateTimeframe = (timeframe) => {
    const normalized = timeframe.toLowerCase().trim()
    if (normalized === '<1' || normalized === 'none') return true
    const years = Number(normalized)
    return /^\d*\.?\d+$/.test(normalized) && Number.isFinite(years) && years > 0
  }

  const validateGoal = () => {
    const newErrors = {}
    let hasErrors = false

    if (goal.name.trim()) {
      if (!(Number(goal.amount) > 0)) {
        newErrors.amount = 'Enter an amount greater than zero'
        hasErrors = true
      }

      if (!goal.timeframe.trim()) {
        newErrors.timeframe = 'Timeframe is required'
        hasErrors = true
      } else if (!validateTimeframe(goal.timeframe)) {
        newErrors.timeframe = 'Enter a number, "<1", or "none"'
        hasErrors = true
      }
    }

    setErrors(newErrors)
    return !hasErrors
  }

  const handleNext = () => {
    if (validateGoal() && validBalance) {
      // Preserve numeric values from older plans when simply reviewing them.
      const [saved, ...others] = journeyData.investingGoals || []
      const updated = {
        ...saved, ...goal, savedCents, name: goal.name.trim(),
        amount: String(saved?.amount) === goal.amount ? saved.amount : goal.amount,
        timeframe: String(saved?.timeframe) === goal.timeframe ? saved.timeframe : goal.timeframe.trim().toLowerCase(),
      }
      const fields = { investingGoals: [updated, ...others] }
      const setup = journeyData.goalAccountSetup
      // Switching back to cash removes a planned move, never a confirmed account.
      if (updated.approach === 'cash' && setup?.moveToFidelity != null && setup.status !== 'ready') {
        fields.goalAccountSetup = getGoalAccountChoice(fields, { hasAccount: true, location: setup.location })
      }
      updateJourneyData(fields)
      transitionTo(nextStep, 'forward')
    }
  }

  const { monthlyTarget, nearTerm, remainingCents } = getGoalTimeline({ ...goal, savedCents })
  const previousTarget = getGoalTimeline(journeyData.investingGoals?.[0]).monthlyTarget
  const showApproach = validateTimeframe(goal.timeframe)
  const canContinue = validBalance && goal.name.trim() && (!showApproach || goal.approach)

  return (
    <StepContainer
      title={reviewing ? 'What are you saving for?' : 'Why invest?'}
      subtitle={reviewing
        ? 'Your amount and timeline help us work out a monthly savings target.'
        : 'Investing means buying stocks, bonds or funds that can grow in value or pay you income. That growth can help you reach a goal like a down payment. You can also lose money, so timing matters.'}
      isExiting={isExiting}
      direction={direction}
    >
      <div className="space-y-5">
        <div>
          {reviewing ? (
            <label htmlFor="savings-goal-name" className={labelStyle}>Goal name</label>
          ) : (
            <StepPrompt htmlFor="savings-goal-name" label="What are you saving for?">
              Think of something you’d like to pay for before retirement. If you need the money next year, a market drop could leave you short. A flexible date gives you more time to wait.
            </StepPrompt>
          )}
          <input
            id="savings-goal-name"
            type="text"
            value={goal.name}
            onChange={(event) => updateGoal('name', event.target.value)}
            placeholder="e.g. Home down payment"
            className={`${fieldStyle} border-primary-300`}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="savings-goal-amount" className={labelStyle}>Target amount in dollars</label>
            <input
              id="savings-goal-amount"
              type="text"
              inputMode="numeric"
              value={goal.amount}
              onChange={(event) => updateGoal('amount', event.target.value.replace(/[^0-9]/g, ''))}
              placeholder="e.g. 25000"
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'savings-goal-amount-error' : undefined}
              className={`${fieldStyle} ${errors.amount ? 'border-rust-600' : 'border-primary-300'}`}
            />
            {errors.amount && <p id="savings-goal-amount-error" className="mt-1 text-sm text-rust-700" role="alert">{errors.amount}</p>}
          </div>

          <div className="min-w-0">
            <label htmlFor="savings-goal-timeframe" className={labelStyle}>Years until you need it</label>
            <input
              id="savings-goal-timeframe"
              type="text"
              value={goal.timeframe}
              onChange={(event) => updateGoal('timeframe', event.target.value)}
              placeholder="e.g. 5"
              aria-invalid={Boolean(errors.timeframe)}
              aria-describedby="savings-goal-timeframe-hint"
              className={`${fieldStyle} ${errors.timeframe ? 'border-rust-600' : 'border-primary-300'}`}
            />
            <p id="savings-goal-timeframe-hint" className={`mt-1 text-sm ${errors.timeframe ? 'text-rust-700' : 'text-primary-600'}`} role={errors.timeframe ? 'alert' : undefined}>
              {errors.timeframe || 'Use <1 for under a year or “none” for a flexible date.'}
            </p>
          </div>
        </div>
        <SavingsAmount
          id="goal-balance" label="How much have you saved or invested for this goal?"
          hint="Count cash and investments at today’s value. Leave out retirement and emergency savings."
          optional value={balance} onChange={setBalance}
        />
      </div>

      {showApproach && (
        <div className="mt-5">
          {validBalance && remainingCents != null && (monthlyTarget != null || savedCents > 0) && (
            <p className="mb-4 rounded-lg border border-primary-300 bg-onboarding-field px-4 py-3 text-sm text-primary-700" aria-live="polite">
              {remainingCents === 0 ? <strong className="text-primary-900">You’ve reached your target.</strong> : (
                <>
                  {savedCents > 0 && <span className="block">{formatCents(remainingCents)} left to save</span>}
                  {monthlyTarget != null && (
                    <>
                      <strong className="text-base text-primary-900">{formatCents(monthlyTarget * 100)} a month</strong>
                      {previousTarget != null && previousTarget !== monthlyTarget && ` (was ${formatCents(previousTarget * 100)})`}
                      {' '}before interest or returns.
                    </>
                  )}
                </>
              )}
            </p>
          )}
          <h3 className="font-semibold text-primary-900">How would you like to grow this money?</h3>
          <p className="mt-1 mb-3 text-sm leading-relaxed text-primary-700">
            {nearTerm
              ? 'With less than three years, consider a money market fund for smaller swings. Stocks and bonds could be down when you need to sell.'
              : 'Investing offers growth potential, but the market could be down when you need the money.'}
          </p>
          <OptionGrid
            groupLabel="How to grow this money"
            options={GOAL_APPROACHES}
            selectedValue={goal.approach}
            onChange={(value) => updateGoal('approach', value)}
          />
          {goal.approach === 'cash' && (
            <p className="mt-2 text-sm text-primary-700">Money market funds can lose value and have no FDIC insurance.</p>
          )}
        </div>
      )}
      <StepNavigation
        onNext={handleNext}
        canGoNext={canContinue}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default GoalSelection
