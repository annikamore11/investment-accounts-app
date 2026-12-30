'use client'

import BudgetExtras, { useBudgetExtras } from './BudgetExtras'
import { useState } from 'react'
import { Plus, X } from 'lucide-react'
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

function CategoryPicker({ options, setOptions, name, setName }) {
  const adding = name !== null
  const selected = options.filter(item => item.selected)
  const available = options.filter(item => !item.selected)
  const normalized = (name ?? '').trim().replace(/\s+/g, ' ')
  const duplicate = selected.some(item => item.label.toLowerCase() === normalized.toLowerCase())

  const update = (key, fields) => {
    setOptions(current => current.map(item => item.key === key ? { ...item, ...fields } : item))
  }
  const close = () => setName(null)

  return (
    <div role="group" aria-label="Spending categories">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-primary-900">Monthly amounts</h3>
        <button
          type="button" aria-expanded={adding}
          onClick={() => adding ? close() : setName('')}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent-green-700 hover:underline"
        >
          <Plus aria-hidden="true" className="size-4" /> Add category
        </button>
      </div>
      {adding && (
        <form
          className="mb-3 rounded-xl border border-primary-300 p-3"
          onSubmit={event => {
            event.preventDefault()
            if (!normalized || duplicate) return
            setOptions(current => addExpenseCategory(current, normalized))
            close()
          }}
        >
          {available.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {available.map(({ key, label }) => (
                <button
                  key={key} type="button"
                  onClick={() => { update(key, { selected: true }); if (!normalized) close() }}
                  className="inline-flex min-h-10 max-w-full items-center gap-1 rounded-full border border-primary-300 px-3 text-sm font-medium text-primary-900 hover:border-accent-green-700"
                >
                  <Plus aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="wrap-anywhere">{label}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              aria-label="Category name" placeholder="Custom category" maxLength={40}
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

      {selected.length > 0 ? (
        <div className="divide-y divide-primary-300 border-t border-primary-300">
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
      ) : (
        <p className="py-3 text-sm text-primary-700">Add a category to start your total.</p>
      )}
    </div>
  )
}

export default function MonthlyExpensesEstimate({ journeyData, updateJourneyData, nextStep }) {
  const [needsHelp, setNeedsHelp] = useState(journeyData.needsExpenseHelp ?? null)
  const [monthlyExpenses, setMonthlyExpenses] = useState(journeyData.monthlyExpenses ?? '')
  const [options, setOptions] = useState(() => expenseOptions(journeyData))
  const [name, setName] = useState(null)
  const [showOptionalBreakdown, setShowOptionalBreakdown] = useState(() => Object.keys(journeyData.expenseBreakdown ?? {}).length > 0)
  const extras = useBudgetExtras(journeyData.occasionalExpenses)
  const { isExiting, transitionTo } = useStepTransition()
  const showCategories = needsHelp === true || (needsHelp === false && showOptionalBreakdown)
  const fields = { ...expenseFields(options, needsHelp, monthlyExpenses), occasionalExpenses: extras.value }
  const isComplete = extras.complete && needsHelp !== null && !(showCategories && name?.trim()) && (
    needsHelp ? fields.monthlyExpenses > 0 : monthlyExpenses !== '' && Number(monthlyExpenses) >= 0
  )

  return (
    <StepContainer preview={fields} title="Monthly spending" isExiting={isExiting}>
      <dl className="mb-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 rounded-xl bg-accent-green-50 p-4 text-base leading-snug text-primary-900">
        <dt className="font-semibold text-accent-green-700">Include</dt>
        <dd>Rent or mortgage, bills and everyday purchases. If benefits cover part of a cost, count only what you pay.</dd>
        <dt className="font-semibold">Leave out</dt>
        <dd className="font-semibold">Other debt payments and payroll deductions.</dd>
      </dl>
      <OptionGrid
        options={entryOptions} selectedValue={needsHelp}
        onChange={byCategory => {
          if (!byCategory && needsHelp && fields.monthlyExpenses > 0) setShowOptionalBreakdown(true)
          setNeedsHelp(byCategory)
        }}
        groupLabel="How to enter monthly spending" className="mb-4"
      />

      {needsHelp === false && (
        <div className="mb-4">
          <StepPrompt label="Monthly total" htmlFor="monthly-total">
            Estimates are fine. We’ll ask about credit cards, car loans and student loans separately.
          </StepPrompt>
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

      {needsHelp !== null && <BudgetExtras {...extras.question} />}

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
