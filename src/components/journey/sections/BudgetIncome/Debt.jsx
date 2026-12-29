'use client'

import { useState } from 'react'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import DollarInput from '@/components/ui/DollarInput'
import { HIGH_INTEREST_APR } from '@/utils/flightPlan'
import useStepTransition from '@/hooks/useStepTransition'

const DEBT_TYPES = ['Credit Card', 'Car Loan', 'Student Loan', 'Personal Loan', 'Medical Debt', 'Other']
const HAS_DEBT_OPTIONS = [
  { value: false, label: 'No' },
  { value: true, label: 'Yes' },
]

const emptyDebt = () => ({ name: DEBT_TYPES[0], balance: '', apr: '', minPayment: '' })

const Debt = ({ journeyData, updateJourneyData, nextStep, prevStep, reviewing = false }) => {
  const [hasDebt, setHasDebt] = useState(journeyData.hasDebt ?? null)
  const [debts, setDebts] = useState(journeyData.debts?.length ? journeyData.debts : [emptyDebt()])
  const { isExiting, transitionTo } = useStepTransition()

  const updateDebt = (index, field, value) => {
    setDebts(prev => prev.map((d, i) => (i === index ? { ...d, [field]: value } : d)))
  }
  const addDebt = () => setDebts(prev => [...prev, emptyDebt()])
  const removeDebt = (index) => {
    if (debts.length === 1) {
      setHasDebt(false)
      setDebts([emptyDebt()])
    } else {
      setDebts(debts.filter((_, i) => i !== index))
    }
  }

  const validDebts = debts.filter(d => parseFloat(d.balance) > 0)
  const isComplete = hasDebt === false || (hasDebt === true && validDebts.length > 0)

  const handleNext = () => {
    updateJourneyData('hasDebt', hasDebt)
    updateJourneyData(
      'debts',
      hasDebt
        ? validDebts.map(d => ({
            name: d.name || 'Debt',
            balance: parseFloat(d.balance) || 0,
            apr: parseFloat(d.apr) || 0,
            minPayment: parseFloat(d.minPayment) || 0,
          }))
        : []
    )
    transitionTo(nextStep)
  }

  return (
    <StepContainer preview={{ hasDebt, debts: hasDebt ? validDebts : [] }}
      title="Do you have any debt?"
      subtitle="Include loans and card debt you carry from month to month. Skip your mortgage and cards you pay in full. Count everyday card purchases in monthly spending."
      isExiting={isExiting}
    >
      <OptionGrid options={HAS_DEBT_OPTIONS} selectedValue={hasDebt} onChange={setHasDebt} groupLabel="Do you have any debt?" />

      {hasDebt === true && (
        <div className="my-5 space-y-4 animate-fadeIn">
          <details className="text-sm text-primary-600">
            <summary className="cursor-pointer font-medium">How does debt affect my plan?</summary>
            <p className="mt-2 max-w-prose">
              We add minimum payments to your monthly spending and flag balances above {HIGH_INTEREST_APR}% APR as high-interest debt.
              Your statement lists the annual percentage rate (APR) and minimum payment.
            </p>
          </details>
          {debts.map((debt, index) => (
            <div key={index} className="bg-onboarding-field rounded-xl p-4 border-2 border-primary-300 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="relative min-w-0 flex-1">
                  <select
                    aria-label="Debt type"
                    value={debt.name}
                    onChange={(e) => updateDebt(index, 'name', e.target.value)}
                    className="w-full appearance-none rounded-lg border-2 border-primary-300 bg-onboarding-field py-2 pl-3 pr-10 font-semibold text-primary-900 focus:border-accent-green-600 focus:outline-none"
                  >
                    {DEBT_TYPES.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-primary-700" />
                </div>
                {(debts.length > 1 || (reviewing && Number(debt.balance) > 0)) && (
                  <button
                    type="button"
                    onClick={() => removeDebt(index)}
                    aria-label="Remove this debt"
                    className="p-2 text-rust-500 hover:bg-rust-50 rounded-lg transition-colors shrink-0"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3">
                <div>
                  <label htmlFor={`debt-balance-${index}`} className="block text-xs font-semibold text-primary-600 mb-1">Balance</label>
                  <DollarInput id={`debt-balance-${index}`} value={debt.balance} onChange={(v) => updateDebt(index, 'balance', v)} placeholder="4000" />
                </div>
                <div>
                  <label htmlFor={`debt-apr-${index}`} className="block text-xs font-semibold text-primary-600 mb-1">Interest rate (APR)</label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="22"
                      id={`debt-apr-${index}`}
                      value={debt.apr}
                      onChange={(e) => updateDebt(index, 'apr', e.target.value.replace(/[^\d.]/g, ''))}
                      className="w-full p-4 border-2 border-primary-300 rounded-xl focus:border-accent-green-600 focus:outline-none text-lg font-bold text-primary-900"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-primary-500 font-semibold">%</span>
                  </div>
                </div>
                <div>
                  <label htmlFor={`debt-minPayment-${index}`} className="block text-xs font-semibold text-primary-600 mb-1">Min. payment / mo</label>
                  <DollarInput id={`debt-minPayment-${index}`} value={debt.minPayment} onChange={(v) => updateDebt(index, 'minPayment', v)} placeholder="120" />
                </div>
              </div>

              {Number(debt.apr) > HIGH_INTEREST_APR && (
                <p className="text-sm font-medium text-primary-700">High-interest debt</p>
              )}
            </div>
          ))}

          <button
            onClick={addDebt}
            className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-primary-300 rounded-lg text-primary-600 hover:border-accent-green-500 hover:text-accent-green-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add another debt
          </button>
        </div>
      )}

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={isComplete}
        isExiting={isExiting}
      />

      {hasDebt === true && !isComplete && (
        <p className="text-sm text-primary-500 text-center mt-4 animate-fadeIn">
          Enter a balance to continue.
        </p>
      )}
    </StepContainer>
  )
}

export default Debt
