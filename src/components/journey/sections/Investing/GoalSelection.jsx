import { useState } from 'react'
import { getGoalTimeline } from '@/utils/accountSetup'
import { GOAL_APPROACHES, getGoalAccountChoice } from '@/utils/goalAccount'
import SavingsAmount from '@/components/ui/SavingsAmount'
import { formatCents, parseBalanceCents } from '@/utils/paycheckPlan'
import OptionGrid from '@/components/ui/OptionGrid'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'

const fieldStyle = 'w-full rounded-lg border bg-onboarding-field px-4 py-3 text-base text-primary-900 placeholder:text-primary-600 focus-visible:outline-2 focus-visible:outline-accent-green-600'
const labelStyle = 'mb-2 block text-base font-medium text-primary-900'

const commonGoals = [
  'Home down payment', 'Car', 'Vacation', 'Wedding', 'Education',
  'Home improvements', 'Moving expenses', 'Starting a business',
]

function growthGuidance(timeframe, nearTerm) {
  if (nearTerm) return 'With less than 3 years to go, consider savings or a money market fund. A market drop could leave you short when you need the money.'
  if (timeframe.trim().toLowerCase() === 'none') return 'Could you wait a few years if the market fell? If so, investing may fit. If you might need the money soon, consider savings.'
  if (Number(timeframe) <= 5) return 'With 3 to 5 years to go, consider savings if your date is fixed. Investing carries more risk if you can’t wait for a recovery.'
  return 'With more than 5 years to go, investing gives your money more time to grow. Consider savings if you can’t risk a drop in value.'
}

const GoalSelection = ({ journeyData, updateJourneyData, nextStep }) => {
  const { isExiting, direction, transitionTo } = useStepTransition()
  const current = journeyData.investingGoals?.[0]
  const custom = current?.name && !commonGoals.includes(current.name)
  const [selection, setSelection] = useState(custom ? 'other' : current?.name ?? '')
  const [customName, setCustomName] = useState(custom ? current.name : '')
  const [details, setDetails] = useState({
    amount: String(current?.amount ?? ''), timeframe: String(current?.timeframe ?? ''),
    approach: current?.approach ?? (current ? journeyData.goalAccountSetup?.type : null) ?? null,
  })
  const goal = { ...details, name: selection === 'other' ? customName : selection }
  const existingCents = current?.savedCents
  const [balance, setBalance] = useState(existingCents == null ? '' : String(existingCents / 100))
  const savedCents = parseBalanceCents(balance)
  const validBalance = balance === '' || savedCents != null
  const [errors, setErrors] = useState({})

  const updateGoal = (field, value) => {
    setDetails({ ...details, [field]: value })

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
  const previousTarget = getGoalTimeline(current).monthlyTarget
  const showApproach = validateTimeframe(goal.timeframe)
  const canContinue = validBalance && goal.name.trim() && (!showApproach || goal.approach)

  return (
    <StepContainer preview={{ investingGoals: [{ ...goal, savedCents }] }}
      title="What are you saving for?"
      subtitle="Your amount and timeline help us work out a monthly savings target."
      isExiting={isExiting}
      direction={direction}
    >
      <div className="space-y-5">
        <div>
          <label htmlFor="savings-goal-name" className={labelStyle}>Savings goal</label>
          <select
            id="savings-goal-name" required
            value={selection}
            onChange={event => setSelection(event.target.value)}
            className={`${fieldStyle} border-primary-300`}
          >
            <option value="" disabled>Choose a goal</option>
            {commonGoals.map(name => <option key={name} value={name}>{name}</option>)}
            <option value="other">Other</option>
          </select>
          {selection === 'other' && (
            <div className="mt-3">
              <label htmlFor="custom-goal-name" className={labelStyle}>Name your goal</label>
              <input
                id="custom-goal-name" required type="text"
                value={customName} onChange={event => setCustomName(event.target.value)}
                placeholder="e.g. A year abroad"
                className={`${fieldStyle} border-primary-300`}
              />
            </div>
          )}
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
          <p className="mt-1 mb-3 text-sm leading-relaxed text-primary-700" aria-live="polite">
            {growthGuidance(goal.timeframe, nearTerm)}
          </p>
          <OptionGrid
            groupLabel="How to grow this money"
            options={GOAL_APPROACHES}
            selectedValue={goal.approach}
            onChange={(value) => updateGoal('approach', value)}
          />
          {goal.approach === 'cash' && (
            <p className="mt-2 text-sm text-primary-700">Money market funds have no FDIC insurance.</p>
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
