'use client'

import { useId, useState } from 'react'
import { annualBasePay, getPaychecksPerYear } from '@/utils/budgetMath'
import { Percent } from 'lucide-react'
import { getPerPaycheckDollarsForPercent, getPercentForPerPaycheckDollars } from '@/utils/retirementMath'

// Digits plus at most one decimal point and one digit after it — 401(k)
// and Roth IRA contribution rates are commonly fractional (e.g. 4.5%), so
// stripping '.' entirely (the old behavior) silently blocked real values.
export const sanitizePercentText = (raw) => {
  let cleaned = raw.replace(/[^\d.]/g, '')
  const dot = cleaned.indexOf('.')
  if (dot !== -1) {
    cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '')
    cleaned = cleaned.slice(0, dot + 2)
  }
  return cleaned
}

const percentToDollarText = (journeyData, percentText) =>
  percentText === '' ? '' : String(getPerPaycheckDollarsForPercent(journeyData, Number(percentText) || 0))

const dollarToPercentText = (journeyData, dollarText) =>
  dollarText === '' ? '' : String(Math.round(getPercentForPerPaycheckDollars(journeyData, Number(dollarText) || 0) * 10) / 10)

// Keep the original dollars when switching display units. Rounding to a
// tenth of a percent and back can turn an exact IRA limit into an overage.
const PercentOrDollarInput = ({ label, value, onChange, journeyData, placeholderPercent, placeholderDollar, allowCents = false, paycheckCents }) => {
  const inputId = useId()
  const grossPerCheck = allowCents ? annualBasePay(journeyData) / getPaychecksPerYear(journeyData) : 0
  const toDollars = (percent) => allowCents && percent !== ''
    ? String(Math.round(grossPerCheck * Number(percent || 0) || 0) / 100)
    : percentToDollarText(journeyData, percent)
  const toPercent = (dollars) => allowCents && dollars !== ''
    ? String(grossPerCheck ? Math.round(Number(dollars) * 1000 / grossPerCheck) / 10 : 0)
    : dollarToPercentText(journeyData, dollars)
  const [mode, setMode] = useState(paycheckCents != null ? 'dollar' : 'percent')
  const [percentText, setPercentText] = useState(value ?? '')
  const [dollarText, setDollarText] = useState(() => paycheckCents == null ? toDollars(value ?? '') : String(paycheckCents / 100))

  const handlePercentChange = (raw) => {
    const sanitized = sanitizePercentText(raw)
    setPercentText(sanitized)
    setDollarText(toDollars(sanitized))
    onChange(sanitized)
  }

  const handleDollarChange = (raw) => {
    const sanitized = allowCents ? raw.replace(/[$,]/g, '') : raw.replace(/[^\d]/g, '')
    if (allowCents && !/^\d*(?:\.\d{0,2})?$/.test(sanitized)) return
    const rate = sanitized === '.' ? '' : toPercent(sanitized)
    setDollarText(sanitized)
    setPercentText(rate)
    onChange(rate, allowCents && rate !== '' ? Math.round(Number(sanitized) * 100) : null)
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <label htmlFor={inputId} className="text-base font-semibold text-primary-900">
          {label}{' '}
          <span className="font-normal text-primary-500 text-sm">
            ({mode === 'percent' ? '% of regular gross pay' : 'per paycheck'})
          </span>
        </label>
        <div className="flex rounded-lg border-2 border-primary-300 overflow-hidden shrink-0 text-sm font-semibold">
          <button
            type="button"
            aria-label="Percent of regular gross pay"
            aria-pressed={mode === 'percent'}
            onClick={() => setMode('percent')}
            className={`px-3 py-1.5 transition-colors ${mode === 'percent' ? 'bg-accent-green-600 text-white' : 'bg-white text-primary-600 hover:bg-primary-50'}`}
          >
            %
          </button>
          <button
            type="button"
            aria-label="Dollars per paycheck"
            aria-pressed={mode === 'dollar'}
            onClick={() => setMode('dollar')}
            className={`px-3 py-1.5 transition-colors ${mode === 'dollar' ? 'bg-accent-green-600 text-white' : 'bg-white text-primary-600 hover:bg-primary-50'}`}
          >
            $
          </button>
        </div>
      </div>

      <div className="relative max-w-xs mx-auto">
        {mode === 'percent' ? (
          <>
            <input
              id={inputId}
              type="text"
              inputMode="decimal"
              placeholder={placeholderPercent}
              value={percentText}
              onChange={(e) => handlePercentChange(e.target.value)}
              className="w-full border-2 border-primary-300 rounded-xl px-4 py-3 text-lg font-bold text-primary-900 bg-white focus:outline-none focus:border-accent-green-500"
            />
            <Percent className="absolute right-4 top-3.5 text-primary-500 w-5 h-5" />
          </>
        ) : (
          <>
            <span className="absolute left-4 top-3.5 text-primary-500 text-lg font-bold">$</span>
            <input
              id={inputId}
              type="text"
              inputMode={allowCents ? 'decimal' : 'numeric'}
              placeholder={placeholderDollar}
              value={dollarText}
              onChange={(e) => handleDollarChange(e.target.value)}
              className="w-full border-2 border-primary-300 rounded-xl pl-8 pr-4 py-3 text-lg font-bold text-primary-900 bg-white focus:outline-none focus:border-accent-green-500"
            />
          </>
        )}
      </div>

      {mode === 'percent' && percentText !== '' && (
        <p className="text-sm text-primary-500 text-center mt-2">
          ≈ ${dollarText} per paycheck
        </p>
      )}
      {mode === 'dollar' && percentText !== '' && (
        <p className="text-sm text-primary-500 text-center mt-2">
          ≈ {percentText}% of regular gross pay
        </p>
      )}
    </div>
  )
}

export default PercentOrDollarInput
