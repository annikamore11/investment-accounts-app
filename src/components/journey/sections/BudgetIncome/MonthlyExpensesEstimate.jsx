'use client'

import { useState } from 'react'
import { House, Car, Utensils, ShieldPlus, Receipt, Film } from 'lucide-react'
import StepPrompt from '@/components/ui/StepPrompt'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import DollarInput from '@/components/ui/DollarInput'
import useStepTransition from '@/hooks/useStepTransition'

// Both entry modes share the same expense categories.
const EXPENSE_CATEGORIES = [
  { key: 'rent', icon: House, label: 'Rent/Mortgage', placeholder: 'e.g. 1500' },
  { key: 'transportation', icon: Car, label: 'Transportation', placeholder: 'e.g. 300' },
  { key: 'food', icon: Utensils, label: 'Food & Groceries', placeholder: 'e.g. 400' },
  { key: 'insurance', icon: ShieldPlus, label: 'Insurance', placeholder: 'e.g. 150' },
  { key: 'utilities', icon: Receipt, label: 'Utilities & Bills', placeholder: 'e.g. 200' },
  { key: 'other', icon: Film, label: 'Everything Else', placeholder: 'e.g. 300' },
]

const ExpenseBreakdownGrid = ({ expenses, onChange }) => (
  <div className="mb-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] auto-rows-fr gap-4">
    {EXPENSE_CATEGORIES.map(({ key, icon: Icon, label, placeholder }) => (
      <div
        key={key}
        className="min-w-0 bg-onboarding-field rounded-lg p-4 border-2 border-primary-300 hover:border-accent-green-500 transition-colors"
      >
        <div className="flex space-x-2 mb-2">
          <Icon className="w-5 h-5 text-primary-700" />
          <label htmlFor={`expense-${key}`} className="block font-semibold text-primary-900">{label}</label>
        </div>
        <DollarInput
          id={`expense-${key}`}
          value={expenses[key]}
          onChange={(val) => onChange(key, val)}
          placeholder={placeholder}
          showCommas={false}
          compact
        />
      </div>
    ))}
  </div>
)

const MonthlyExpensesEstimate = ({ journeyData, updateJourneyData, nextStep, prevStep }) => {
  const [needsHelp, setNeedsHelp] = useState(journeyData.needsExpenseHelp ?? null)
  const [monthlyExpenses, setMonthlyExpenses] = useState(journeyData.monthlyExpenses ?? '')
  const [expenses, setExpenses] = useState({
    rent: journeyData.expenseBreakdown?.rent || '',
    transportation: journeyData.expenseBreakdown?.transportation || '',
    food: journeyData.expenseBreakdown?.food || '',
    insurance: journeyData.expenseBreakdown?.insurance || '',
    utilities: journeyData.expenseBreakdown?.utilities || '',
    other: journeyData.expenseBreakdown?.other || '',
  })
  // Someone who already knows their total can still optionally itemize it —
  // purely additive (their stated total stays authoritative either way),
  // captured for a more personalized plan later. Starts open if they
  // already have breakdown data from a prior visit (e.g. they filled it in,
  // then went back and switched to "I know my total").
  const [showOptionalBreakdown, setShowOptionalBreakdown] = useState(
    () => Object.values(journeyData.expenseBreakdown || {}).some(Boolean)
  )
  const { isExiting, transitionTo } = useStepTransition()

  const breakdownTotal = Object.values(expenses).reduce((sum, val) => sum + (parseFloat(val) || 0), 0)

  const handleExpenseChange = (field, value) => {
    setExpenses({ ...expenses, [field]: value })
  }

  const handleNext = () => {
    const breakdownData = {}
    Object.keys(expenses).forEach(key => {
      const value = parseFloat(expenses[key]) || 0
      if (value > 0) breakdownData[key] = value
    })
    updateJourneyData('expenseBreakdown', breakdownData)
    // needsHelp === true: the breakdown IS the total. needsHelp === false:
    // the typed total is authoritative even if they also itemized — a
    // rough optional breakdown isn't held to matching it exactly.
    updateJourneyData('monthlyExpenses', needsHelp === true ? breakdownTotal : Number(monthlyExpenses) || 0)
    updateJourneyData('needsExpenseHelp', needsHelp)
    transitionTo(nextStep)
  }

  const isComplete = needsHelp !== null && (
    needsHelp === true
      ? breakdownTotal > 0
      : monthlyExpenses !== '' && Number(monthlyExpenses) >= 0
  )

  const entryOptions = [
    { value: false, label: 'Enter my total' },
    { value: true, label: 'Add by category' }
  ]

  return (
    <StepContainer title="Monthly spending" isExiting={isExiting}>
      <OptionGrid
        options={entryOptions}
        selectedValue={needsHelp}
        onChange={setNeedsHelp}
        groupLabel="How to enter monthly spending"
        className="mb-6"
      />

      {needsHelp !== null && (
        <>
          <StepPrompt label={needsHelp ? 'Monthly amounts' : 'Monthly total'} htmlFor={needsHelp ? undefined : 'monthly-total'}>
            Estimates are fine. Include groceries, bills, transportation and other everyday spending.
            We’ll ask about credit cards, car loans and student loans next.
          </StepPrompt>
          <p className="mb-3 text-sm text-primary-600">
            Include rent or mortgage. Leave out other debt payments and payroll deductions.
          </p>
        </>
      )}

      {needsHelp === false && (
        <div className="mb-8 animate-fadeIn">
          <DollarInput
            id="monthly-total"
            value={monthlyExpenses}
            onChange={setMonthlyExpenses}
            placeholder="3500"
          />

          <button
            type="button"
            aria-expanded={showOptionalBreakdown}
            onClick={() => setShowOptionalBreakdown(!showOptionalBreakdown)}
            className="mt-4 text-sm font-semibold text-accent-green-700 hover:text-accent-green-800 underline underline-offset-2"
          >
            {showOptionalBreakdown
              ? 'Hide categories'
              : 'Add categories (optional)'}
          </button>

          {showOptionalBreakdown && (
            <div className="mt-4 animate-fadeIn">
              <ExpenseBreakdownGrid expenses={expenses} onChange={handleExpenseChange} />
            </div>
          )}
        </div>
      )}

      {/* Expense Breakdown - Shows when needsHelp is true */}
      {needsHelp === true && (
        <div className="mb-8 animate-fadeIn">
          <ExpenseBreakdownGrid expenses={expenses} onChange={handleExpenseChange} />

          {/* Total */}
          {breakdownTotal > 0 && (
            <div className="bg-accent-green-50 rounded-xl p-4 sm:p-6 border-2 border-accent-green-600 animate-fadeIn">
              <div className="text-center">
                <p className="text-primary-700 mb-2">Estimated monthly total</p>
                <p className="text-3xl sm:text-4xl font-bold text-accent-green-700">
                  ${breakdownTotal.toLocaleString()}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={isComplete}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default MonthlyExpensesEstimate
