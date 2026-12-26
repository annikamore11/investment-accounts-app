'use client'

import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import StepPrompt from '@/components/ui/StepPrompt'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import DollarInput from '@/components/ui/DollarInput'
import useStepTransition from '@/hooks/useStepTransition'
import { addExpenseCategory, expenseFields, expenseOptions } from '@/utils/expenseCategories'

const entryOptions = [
  { value: false, label: 'Enter my total' },
  { value: true, label: 'Add by category' },
]

const pill = 'inline-flex min-h-11 max-w-full items-center justify-center gap-1 rounded-2xl border py-2 text-[13px] font-medium sm:gap-1.5 sm:rounded-full sm:text-sm transition-colors hover:border-accent-green-600'

function CategoryPicker({ options, setOptions, name, setName }) {
  const adding = name !== null
  const selected = options.filter(item => item.selected)
  const normalized = (name ?? '').trim().replace(/\s+/g, ' ')
  const duplicate = selected.some(item => item.label.toLowerCase() === normalized.toLowerCase())

  const update = (key, fields) => {
    setOptions(current => current.map(item => item.key === key ? { ...item, ...fields } : item))
  }
  const close = () => setName(null)

  return (
    <div>
      {adding && (
        <form
          className="mb-3"
          onSubmit={event => {
            event.preventDefault()
            if (!normalized || duplicate) return
            setOptions(current => addExpenseCategory(current, normalized))
            close()
          }}
        >
          <div className="flex items-center gap-2">
            <input
              autoFocus aria-label="Category name" placeholder="e.g. Gym membership" maxLength={40}
              value={name} onChange={event => setName(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') close() }}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-primary-300 bg-onboarding-field px-3 text-base text-primary-900"
              aria-invalid={duplicate}
            />
            <button type="submit" disabled={!normalized || duplicate} className="min-h-11 rounded-lg bg-accent-green-700 px-4 text-sm font-semibold text-white disabled:opacity-50">Add</button>
            <button type="button" aria-label="Cancel new category" onClick={close} className="grid size-10 place-items-center text-primary-700">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          {duplicate && <p role="alert" className="mt-2 text-sm text-primary-700">That category is already selected.</p>}
        </form>
      )}

      <div role="group" aria-label="Spending categories" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button
          type="button" aria-expanded={adding}
          onClick={() => adding ? close() : setName('')}
          className={`${pill} px-3 border-dashed border-accent-green-600 text-accent-green-700`}
        >
          <Plus aria-hidden="true" className="size-4" /> Add your own
        </button>
        {options.map(({ key, label, selected }) => (
          <button
            key={key}
            type="button"
            aria-pressed={selected}
            onClick={() => update(key, { selected: !selected })}
            className={`${pill} px-3 aria-pressed:px-1 sm:px-5 sm:aria-pressed:px-2.5 border-primary-300 bg-onboarding-field text-primary-800 aria-pressed:border-accent-green-700 aria-pressed:bg-accent-green-700 aria-pressed:text-white`}
          >
            {selected && <Check className="size-3 shrink-0 sm:size-3.5" aria-hidden="true" />}
            <span className="wrap-anywhere">{label}</span>
          </button>
        ))}
      </div>

      {selected.length > 0 && (
        <div className="mt-6">
          <h3 className="text-base font-semibold text-primary-900">Monthly amounts</h3>
          <div className="mt-2 divide-y divide-primary-300 border-t border-primary-300">
            {selected.map(({ key, label, amount }) => (
              <div key={key} className="flex items-center gap-2 py-2">
                <label htmlFor={`expense-${key}`} className="min-w-0 flex-1 wrap-anywhere text-sm font-medium text-primary-900 sm:text-base">{label}</label>
                <DollarInput
                  id={`expense-${key}`} value={amount} compact className="w-[42%] max-w-44"
                  onChange={value => update(key, { amount: value })}
                />
                <button
                  type="button" aria-label={`Remove ${label}`} onClick={() => update(key, { selected: false })}
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-primary-600 hover:bg-primary-100"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function MonthlyExpensesEstimate({ journeyData, updateJourneyData, nextStep }) {
  const [needsHelp, setNeedsHelp] = useState(journeyData.needsExpenseHelp ?? null)
  const [monthlyExpenses, setMonthlyExpenses] = useState(journeyData.monthlyExpenses ?? '')
  const [options, setOptions] = useState(() => expenseOptions(journeyData))
  const [name, setName] = useState(null)
  const [showOptionalBreakdown, setShowOptionalBreakdown] = useState(() => options.some(item => item.selected))
  const { isExiting, transitionTo } = useStepTransition()
  const showCategories = needsHelp === true || (needsHelp === false && showOptionalBreakdown)
  const fields = expenseFields(options, needsHelp, monthlyExpenses)
  const isComplete = needsHelp !== null && !(showCategories && name?.trim()) && (
    needsHelp ? fields.monthlyExpenses > 0 : monthlyExpenses !== '' && Number(monthlyExpenses) >= 0
  )

  return (
    <StepContainer title="Monthly spending" isExiting={isExiting}>
      <OptionGrid
        options={entryOptions} selectedValue={needsHelp} onChange={setNeedsHelp}
        groupLabel="How to enter monthly spending" className="mb-6"
      />

      {needsHelp !== null && (
        <>
          <StepPrompt label={needsHelp ? 'Choose your categories' : 'Monthly total'} htmlFor={needsHelp ? undefined : 'monthly-total'}>
            Estimates are fine. Include groceries, bills, transportation and other everyday spending.
            We’ll ask about credit cards, car loans and student loans next.
          </StepPrompt>
          <p className="mb-4 text-sm text-primary-600">
            Include rent or mortgage. Leave out other debt payments and payroll deductions.
          </p>
        </>
      )}

      {needsHelp === false && (
        <div className="mb-4">
          <DollarInput id="monthly-total" value={monthlyExpenses} onChange={setMonthlyExpenses} placeholder="3500" />
          <button
            type="button" aria-expanded={showOptionalBreakdown}
            onClick={() => setShowOptionalBreakdown(!showOptionalBreakdown)}
            className="mt-4 text-sm font-semibold text-accent-green-700 underline underline-offset-2 hover:text-accent-green-800"
          >
            {showOptionalBreakdown ? 'Hide categories' : 'Add categories (optional)'}
          </button>
        </div>
      )}

      {showCategories && (
        <CategoryPicker {...{ options, setOptions, name, setName }} />
      )}
      {needsHelp && options.some(item => item.selected) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent-green-50 px-4 py-3 text-accent-green-800">
          <span className="text-sm font-medium">Estimated monthly total</span>
          <output className="text-2xl font-semibold tabular-nums">${fields.monthlyExpenses.toLocaleString('en-US')}</output>
        </div>
      )}

      <StepNavigation
        onNext={() => {
          updateJourneyData(fields)
          transitionTo(nextStep)
        }}
        canGoNext={isComplete}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}
