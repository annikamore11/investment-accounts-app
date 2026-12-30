'use client'

import BudgetExtras, { useBudgetExtras } from './BudgetExtras'
import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import OptionGrid from '@/components/ui/OptionGrid'
import MonthPicker from '@/components/ui/MonthPicker'
import { calendarMonth, monthAfter } from '@/utils/accountSetup'
import { goalMonthLabel } from '@/utils/goalAccount'
import { formatCents } from '@/utils/paycheckPlan'
import StepPrompt from '@/components/ui/StepPrompt'
import InfoBox from '@/components/ui/InfoBox'
import useStepTransition from '@/hooks/useStepTransition'
import {
  canPlanUnpaidLeave,
  getDebtMinPayments,
  getEnteredMonthlyPay,
  getIncomeFigures,
  getIncomeFiguresSnapshot,
  getMoneyFlow,
  PAYCHECKS_PER_MONTH,
} from '@/utils/budgetMath'
import {
  STATE_OPTIONS,
  isNoIncomeTaxState,
} from '@/utils/taxEstimate'

const YES_NO_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
]

const RETIREMENT_TREATMENTS = [
  { value: 'included', label: 'Yes' },
  { value: 'excluded', label: 'No' },
  { value: 'unsure', label: 'Not sure' },
]

const FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Every 2 weeks' },
  { value: 'semimonthly', label: 'Twice a month' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'irregular', label: 'Irregular' },
]

const money = (value) => `$${Math.round(value || 0).toLocaleString()}`

const isPayAmount = (value) => /^\d+(\.\d{0,2})?$/.test(value)

function getSavedPay(journeyData, selfEmployed) {
  const { net, gross, estimatedSide, netBeforeRetirement } = getIncomeFigures(journeyData)
  const hasSavedPay = net > 0 || gross > 0 || journeyData.netMonthlyIncome === 0
  const frequency = journeyData.payFrequency || (hasSavedPay ? 'monthly' : '')
  const mode = journeyData.incomeEntryMode || 'paycheck'
  const savedBasis = journeyData.incomeEntryBasis || (net > 0 || gross === 0 ? 'net' : 'gross')
  const basis = selfEmployed || estimatedSide === 'net' ? 'gross' : estimatedSide === 'gross' ? 'net' : savedBasis
  const monthly = basis === 'gross' ? gross : (netBeforeRetirement ?? net)
  const multiplier = mode === 'salary' ? 1 / 12 : (PAYCHECKS_PER_MONTH[frequency] || 1)
  const original = String(journeyData.incomeEntryAmount ?? '')
  let amount = ''
  // Earlier plans used 2.17 or 4.33 checks per month. Keep the entered check
  // intact when those users return to update their pay.
  const matches = factor => Math.round(Number(original) * factor) === monthly
  if (isPayAmount(original) && (matches(multiplier) || (mode === 'paycheck' && matches(Number(multiplier.toFixed(2)))))) amount = original
  else if (hasSavedPay) amount = String(Number((monthly / multiplier).toFixed(2)))

  // Keep the actual second figure if they entered it. Self-employment asks for tax set aside.
  const manual = estimatedSide === null && Number(journeyData.grossMonthlyIncome) > 0 && (net > 0 || journeyData.netMonthlyIncome === 0)
  const other = selfEmployed ? Math.max(0, gross - net) : (basis === 'gross' ? net : gross)
  return { frequency, mode, basis, amount, override: manual ? String(other) : '' }
}

// A two-button switch. Used twice here, for the two things that used to
// be settled by asking for a second number instead of by asking which
// kind the first number is.
const Switch = ({ value, onChange, options, label }) => (
  <div role="group" aria-label={label} className="flex w-fit overflow-hidden rounded-lg border-2 border-primary-300 text-sm font-semibold">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        onClick={() => onChange(option.value)}
        aria-pressed={value === option.value}
        className={`px-4 py-2 transition-colors ${
          value === option.value
            ? 'bg-accent-green-600 text-white'
            : 'bg-onboarding-field text-primary-600 hover:bg-primary-50'
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
)

function LeaveQuestion({ value, onChange, reserve, today, expired }) {
  const question = 'Does taking time off reduce your paycheck?'
  const patch = fields => onChange({ ...value, ...fields })
  const dated = value?.by != null
  const invalidDays = value && value.days !== '' && (!Number.isInteger(value.days) || value.days < 1 || value.days > value.workdays * 52)

  return <div className="mb-8">
    <StepPrompt label={question} />
    <p className="-mt-1 mb-3 text-sm leading-relaxed text-primary-700">
      {expired && 'Your previous time off plan has ended. '}
      Optional. Skip this if unpaid days are already reflected in the pay you entered.
    </p>
    <OptionGrid options={YES_NO_OPTIONS} selectedValue={value == null ? null : Boolean(value)}
      onChange={yes => onChange(yes ? value || { days: '', workdays: 5 } : false)} groupLabel={question} />
    {value && <div className="mt-4 space-y-4">
      <div>
        <label className="mb-2 block font-medium" htmlFor="leave-days">
          {dated ? 'How many unpaid workdays will you take?' : 'About how many unpaid workdays do you expect in the next year?'}
        </label>
        <input id="leave-days" type="text" inputMode="numeric" value={value.days} placeholder="e.g. 10"
          className="w-full rounded-lg border border-primary-300 bg-onboarding-field px-4 py-3 text-base"
          aria-invalid={Boolean(invalidDays)} aria-describedby="leave-hint"
          onChange={event => {
            const input = event.target.value
            if (/^[0-9]{0,3}$/.test(input)) patch({ days: input === '' ? '' : Number(input) })
          }} />
        <p id="leave-hint" className="mt-1 text-sm text-primary-700">{invalidDays
          ? 'Enter between 1 and ' + value.workdays * 52 + ' workdays.'
          : 'Count only days you would normally work. Leave out paid vacation and holidays.'}</p>
      </div>
      <details className="text-sm text-primary-700">
        <summary className="cursor-pointer font-medium">Based on a {value.workdays}-day workweek · Adjust</summary>
        <p className="my-2">We divide your regular yearly take-home pay by 52 weeks and your usual workdays per week. Your actual pay reduction may differ.</p>
        <label className="flex items-center gap-3">Usual workdays per week
          <select value={value.workdays} onChange={event => patch({ workdays: Number(event.target.value) })}
            className="rounded-lg border border-primary-300 bg-onboarding-field px-3 py-2 text-base">
            {[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n}>{n}</option>)}
          </select>
        </label>
      </details>
      <label className="flex min-h-11 items-center gap-3 font-medium">
        <input type="checkbox" checked={dated} className="size-5 shrink-0 accent-accent-green-600"
          onChange={event => patch({ by: event.target.checked ? '' : null, start: event.target.checked ? today : null })} />
        Save for a specific break
      </label>
      {dated && <div>
        <label id="leave-month-label" htmlFor="leave-month" className="mb-2 block font-medium">First month with a smaller paycheck</label>
        <MonthPicker id="leave-month" title="Choose the first month with reduced pay" value={value.by}
          min={monthAfter(today, 1)} max={monthAfter(today, 12)}
          onChange={by => patch({ by, start: today })}
          hint="Choose a month in the next year. We’ll plan to have the full amount ready before it begins." />
      </div>}
      {reserve && <div className="rounded-xl bg-accent-green-50 p-4 text-sm leading-relaxed text-primary-800" aria-live="polite">
        <p>Estimated missed take-home pay <strong>{formatCents(reserve.targetCents)}</strong></p>
        <p className="mt-1 text-base font-semibold text-accent-green-700">Set aside {formatCents(reserve.monthlyCents)} a month</p>
        <p>{dated
          ? 'Have it ready before ' + goalMonthLabel(value.by) + '. This assumes you start in ' + goalMonthLabel(value.start) + '.'
          : 'We’ll spread this over 12 months.'} Use this money when a paycheck is smaller.</p>
      </div>}
    </div>}
  </div>
}

// We need take-home (for the budget) and gross (for retirement
// percentages), but asking for both meant two numbers to look up, and
// whichever one someone didn't have to hand got invented. So: one real
// number, whichever they know, and the other estimated from it — shown,
// labelled, and editable. See utils/taxEstimate.js.
const Income = ({ journeyData, updateJourneyData, nextStep, prevStep, getStepIndexInSection }) => {
  const isStale = (journeyData.staleSteps?.budget || [])
    .includes(getStepIndexInSection('budget', 'Income'))

  // Nothing is withheld for someone self-employed, so there is no
  // take-home figure for them to know and nothing to choose between —
  // they're asked what they earn and told what to set aside. Taken from
  // the employment question rather than asked again: a second question
  // whose answer we already have reads as the product not listening.
  const selfEmployed = journeyData.employment === 'self-employed'
  const [savedPay] = useState(() => getSavedPay(journeyData, selfEmployed))
  const [frequency, setFrequency] = useState(savedPay.frequency)
  const [entryMode, setEntryMode] = useState(savedPay.mode)
  const [entryBasis, setEntryBasis] = useState(savedPay.basis)
  const [retirementTreatment, setRetirementTreatment] = useState(journeyData.incomeRetirementTreatment ?? null)
  const [amount, setAmount] = useState(savedPay.amount)
  const [stateCode, setStateCode] = useState(journeyData.taxStateCode || '')
  // Set only if they correct the estimate. Once they have, both figures
  // are theirs and neither is flagged as estimated.
  const [override, setOverride] = useState(savedPay.override)
  const today = calendarMonth()
  const expired = Boolean(journeyData.unpaidLeave?.by && journeyData.unpaidLeave.by <= today)
  const [leave, setLeave] = useState(expired ? null : journeyData.unpaidLeave ?? null)
  const [hasBonusIncome, setHasBonusIncome] = useState(journeyData.hasBonusIncome ?? null)
  const [annualBonusAmount, setAnnualBonusAmount] = useState(String(journeyData.annualBonusAmount || ''))
  const extras = useBudgetExtras(journeyData.additionalIncome)
  const { isExiting, transitionTo } = useStepTransition()

  const givingGross = selfEmployed || entryBasis === 'gross'
  const payInput = {
    payFrequency: frequency,
    incomeEntryMode: entryMode,
    incomeEntryBasis: givingGross ? 'gross' : 'net',
    incomeEntryAmount: Number(amount) || 0,
    incomeRetirementTreatment: givingGross ? null : retirementTreatment,
    taxStateCode: stateCode,
    taxesWithheld: !selfEmployed,
  }
  const enteredMonthly = getEnteredMonthlyPay(payInput)
  const estimated = getIncomeFigures({
    ...journeyData,
    ...payInput,
    grossMonthlyIncome: givingGross ? enteredMonthly : 0,
    netMonthlyIncome: givingGross ? 0 : enteredMonthly,
    incomeEstimatedSide: givingGross ? 'net' : 'gross',
  })
  const overrideValue = override === '' || enteredMonthly === 0 ? null : Number(override) || 0
  const figures = overrideValue === null ? estimated : getIncomeFigures({
    ...journeyData,
    ...payInput,
    grossMonthlyIncome: givingGross ? enteredMonthly : overrideValue,
    netMonthlyIncome: givingGross
      ? (selfEmployed ? Math.max(0, enteredMonthly - overrideValue) : overrideValue)
      : enteredMonthly,
    incomeEstimatedSide: null,
  })
  const { gross: grossMonthly, net: netMonthly, estimatedSide, netBeforeRetirement } = figures
  const setAside = Math.max(0, grossMonthly - netMonthly)
  const estimatedOther = givingGross ? estimated.net : estimated.gross
  const settledOther = givingGross ? netMonthly : grossMonthly
  const debtMinPayments = getDebtMinPayments(journeyData)
  const totalExpenses = (Number(journeyData.monthlyExpenses) || 0) + debtMinPayments
  const showLeave = canPlanUnpaidLeave({ ...journeyData, ...payInput }) && netMonthly > 0 && isPayAmount(amount)
  const incompleteLeave = leave && leave.by === ''
  const updated = {
    ...payInput,
    additionalIncome: extras.value,
    grossMonthlyIncome: amount ? grossMonthly : '',
    netMonthlyIncome: amount ? netMonthly : '',
    incomeEstimatedSide: estimatedSide,
    unpaidLeave: showLeave && !incompleteLeave ? leave : null,
    hasBonusIncome,
    annualBonusAmount: hasBonusIncome === true ? Number(annualBonusAmount) || 0 : '',
    ...(hasBonusIncome === false ? { bonus401kMode: null, bonus401kPercent: null } : {}),
  }
  const { leave: reserve, extraIncomeCents, occasionalCents, bonus, bonusMonthly, leftover, leftoverWithBonus, coveredByBonus } = getMoneyFlow({ ...journeyData, ...updated })

  const isComplete =
    Boolean(frequency) && isPayAmount(amount)
    && (givingGross || enteredMonthly === 0 || retirementTreatment !== null)
    && extras.complete
    && (!showLeave || !leave || Boolean(reserve))
    && hasBonusIncome !== null && (hasBonusIncome === false || Number.isSafeInteger(bonus.gross) && bonus.gross > 0)

  const handleNext = () => {
    updateJourneyData({ ...updated, budgetFiguresSeen: getIncomeFiguresSnapshot({ ...journeyData, ...updated }) })
    transitionTo(nextStep)
  }

  // "Per paycheck" reads oddly for someone paid once a month, and means
  // nothing at all for irregular income.
  const paidByTheMonth = frequency === 'monthly' || frequency === 'irregular'
  const perPayLabel = paidByTheMonth ? 'Per month' : 'Per paycheck'
  const unit = entryMode === 'salary' ? 'a year' : (paidByTheMonth ? 'a month' : 'per paycheck')
  const amountLabel = selfEmployed
    ? `What you earn ${unit}, before tax`
    : entryMode === 'salary'
      ? `Base annual salary, ${givingGross ? 'before tax' : 'after taxes'}`
      : `${perPayLabel}, ${givingGross ? 'before tax' : 'after taxes'}`

  return (
    <StepContainer preview={updated} title="Your pay" isExiting={isExiting}>
      {isStale && (
        <InfoBox
          type="warning"
          message="Your work situation changed. Please confirm your pay."
        />
      )}

      <div className="mb-8">
        <StepPrompt label="How often do you get paid?" />
        <OptionGrid options={FREQUENCIES} selectedValue={frequency} onChange={setFrequency} columns={3} groupLabel="How often do you get paid?" />
      </div>

      {frequency && (
        <div className="mb-8 animate-fadeIn">
          <StepPrompt label="How much do you earn?">
            {selfEmployed
              ? 'Enter your earnings before tax. We’ll estimate how much to set aside.'
              : 'Use your bank deposit for pay after taxes or the gross amount on your pay stub for pay before tax.'}
            {entryMode === 'salary' && ' Base salary only — leave out bonus or commission. There’s a separate question for those below.'}
          </StepPrompt>
          {frequency === 'irregular' && <p className="-mt-1 mb-3 text-sm leading-relaxed text-primary-700">
            Use a lower month you can count on so your plan still works when pay dips. For a yearly estimate, multiply that month by 12.
          </p>}

          <div className="mb-4 flex flex-wrap gap-3">
            <Switch
              label="Salary or paycheck"
              value={entryMode}
              onChange={setEntryMode}
              options={[
                { value: 'paycheck', label: perPayLabel },
                { value: 'salary', label: 'Annual salary' },
              ]}
            />
            {!selfEmployed && (
              <Switch
                label="Pay before or after taxes"
                value={entryBasis}
                onChange={(basis) => { setEntryBasis(basis); setOverride('') }}
                options={[
                  { value: 'net', label: 'After taxes' },
                  { value: 'gross', label: 'Before tax' },
                ]}
              />
            )}
          </div>

          <div className="rounded-xl border-2 border-primary-300 bg-primary-50 p-4">
            <label htmlFor="income-amount" className="mb-2 block text-sm font-semibold text-primary-700">
              {amountLabel}
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-primary-700 sm:text-2xl">$</span>
              <input
                id="income-amount"
                type="text"
                inputMode="decimal"
                placeholder={entryMode === 'salary' ? '65000' : '2500'}
                value={amount}
                onChange={(e) => {
                  const value = e.target.value
                  if (value === '' || isPayAmount(value)) setAmount(value)
                }}
                className="min-w-0 flex-1 rounded-lg border-2 border-primary-300 bg-onboarding-field p-2 text-xl font-bold focus:border-accent-green-600 focus:outline-none sm:text-2xl"
              />
            </div>
            {enteredMonthly > 0 && entryMode === 'salary' && (
              <p className="mt-2 text-sm text-primary-600">
                ≈ {money(enteredMonthly)}/month {givingGross ? 'before tax' : 'after taxes'}
              </p>
            )}
          </div>
        </div>
      )}

      {frequency && enteredMonthly > 0 && !givingGross && (
        <div className="mb-8">
          <StepPrompt label="Are retirement contributions already deducted?">
            If your employer takes contributions out before depositing your pay, choose Yes.
            If you’re unsure, we’ll use the amount you entered as take-home pay for now.
          </StepPrompt>
          <OptionGrid options={RETIREMENT_TREATMENTS} selectedValue={retirementTreatment} onChange={setRetirementTreatment} columns={3} groupLabel="Are retirement contributions already deducted?" />
        </div>
      )}

      {frequency && enteredMonthly > 0 && (
        <div className="mb-8 animate-fadeIn">
          <StepPrompt htmlFor="tax-state" label="State for income tax (optional)">
            Choose the state where you pay income tax to refine the estimate. You can also edit the estimate below.
          </StepPrompt>
          <select
            id="tax-state"
            value={stateCode}
            onChange={(e) => { setStateCode(e.target.value); setOverride('') }}
            className="w-full max-w-sm rounded-lg border-2 border-primary-300 bg-onboarding-field p-3 text-base font-semibold text-primary-900 focus:border-accent-green-600 focus:outline-none"
          >
            <option value="">I&apos;d rather not say</option>
            {STATE_OPTIONS.map(({ code, name }) => (
              <option key={code} value={code}>{name}</option>
            ))}
          </select>
          {isNoIncomeTaxState(stateCode) && (
            <p className="mt-2 text-sm text-accent-green-700">No state income tax.</p>
          )}
        </div>
      )}

      {/* The estimate, out in the open. It is always shown and always
          editable: an estimate someone can see and correct is honest in
          a way that a silently-derived number isn't, and it's the whole
          reason only one figure had to be asked for. */}
      {frequency && enteredMonthly > 0 && (
        <div className="mb-8 animate-fadeIn rounded-xl border border-primary-300 bg-primary-100 p-4 sm:p-5">
          <StepPrompt label={overrideValue !== null ? 'Your monthly figures' : 'Monthly estimate'}>
            {overrideValue !== null
              ? 'Your plan uses the amount you entered. Reset it to use our estimate again.'
              : selfEmployed
                ? 'The tax estimate includes income tax, Social Security and Medicare. Business deductions and credits can change your final bill.'
                : givingGross
                  ? `We subtract estimated taxes${figures.hasDeductions ? ' and your workplace retirement contributions' : ''}. Health insurance and HSA deductions are excluded.${figures.hasDeductions ? '' : ' We’ll update take-home pay when you add workplace retirement contributions.'}`
                  : 'We estimate pay before tax from your after-tax amount. Your retirement answers can refine this estimate.'}
          </StepPrompt>
          <div className="rounded-lg border border-primary-300 bg-onboarding-field p-4">
            {selfEmployed ? (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-4 text-sm">
                <div>
                  <p className="mb-1 text-primary-600">You earn</p>
                  <p className="font-bold text-primary-900">{money(grossMonthly)}/mo</p>
                </div>
                <div>
                  <p className="mb-1 text-primary-600">Set aside for tax</p>
                  <p className="font-bold text-rust-700">&minus;{money(setAside)}/mo</p>
                </div>
                <div>
                  <p className="mb-1 text-primary-600">Yours to budget</p>
                  <p className="font-bold text-accent-green-700">{money(netMonthly)}/mo</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="mb-1 text-primary-600">{givingGross ? 'Before tax' : (netBeforeRetirement !== null ? 'After taxes, before retirement' : 'After taxes')}</p>
                  <p className="font-bold text-primary-900">{money(enteredMonthly)}/mo</p>
                </div>
                <div>
                  <p className="mb-1 text-primary-600">{givingGross ? 'Take-home' : 'Before tax'}</p>
                  <p className="font-bold text-accent-green-700">{money(settledOther)}/mo</p>
                </div>
              </div>
            )}

            {netBeforeRetirement !== null && (
              <p className="mt-3 text-sm text-primary-700">
                {figures.hasDeductions
                  ? <>Estimated take-home after retirement contributions <strong>{money(netMonthly)}/mo</strong></>
                  : 'Add workplace contributions in Retirement to refine your take-home pay.'}
              </p>
            )}

            <details className="mt-3 border-t border-primary-200 pt-3 text-sm">
              <summary className="cursor-pointer font-medium text-primary-700">
                {overrideValue !== null ? 'Edit your amount' : 'Edit estimate'}
              </summary>
              <label htmlFor="income-override" className="mt-3 mb-2 block font-semibold text-primary-700">
                {selfEmployed ? 'Monthly tax set-aside' : givingGross ? 'Monthly take-home after all deductions' : 'Monthly pay before tax'}
              </label>
              <div className="flex items-center gap-2">
                <span className="font-bold text-primary-700">$</span>
                <input
                  id="income-override"
                  type="text"
                  inputMode="numeric"
                  placeholder={String(selfEmployed ? Math.max(0, enteredMonthly - estimatedOther) : estimatedOther)}
                  value={override}
                  onChange={(e) => setOverride(e.target.value.replace(/[^\d]/g, ''))}
                  className="min-w-0 flex-1 rounded-lg border-2 border-primary-300 bg-onboarding-field p-2 font-bold focus:border-accent-green-600 focus:outline-none"
                />
                <span className="text-sm text-primary-600">/month</span>
                {overrideValue !== null && (
                  <button
                    type="button"
                    onClick={() => setOverride('')}
                    className="shrink-0 text-sm font-semibold text-primary-600 underline hover:text-primary-900"
                  >
                    Reset
                  </button>
                )}
              </div>
            </details>
          </div>
        </div>
      )}

      {showLeave && <LeaveQuestion value={leave} onChange={setLeave} {...{ reserve, today, expired }} />}

      {frequency && isPayAmount(amount) && (
        <div className="mb-8 animate-fadeIn">
          <StepPrompt label="Any bonuses, commission, or other irregular income?">
            Commission, bonuses, and occasional extra pay all count here — just not the regular pay you entered above.
          </StepPrompt>
          <OptionGrid options={YES_NO_OPTIONS} selectedValue={hasBonusIncome} onChange={setHasBonusIncome} groupLabel="Any bonuses, commission, or other irregular income?" />

          {hasBonusIncome === true && (
            <div className="mt-4 animate-fadeIn rounded-xl border-2 border-primary-300 bg-primary-50 p-4">
              <label htmlFor="bonus-amount" className="mb-2 block text-sm font-semibold text-primary-700">
                Average yearly bonus and commission, before tax
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-primary-700 sm:text-2xl">$</span>
                <input
                  id="bonus-amount"
                  type="text"
                  inputMode="numeric"
                  placeholder="5000"
                  value={annualBonusAmount}
                  maxLength={10}
                  onChange={(e) => setAnnualBonusAmount(e.target.value.replace(/[^\d]/g, ''))}
                  className="min-w-0 flex-1 rounded-lg border-2 border-primary-300 bg-onboarding-field p-2 text-xl font-bold focus:border-accent-green-600 focus:outline-none sm:text-2xl"
                />
              </div>
              {bonus.gross > 0 ? (
                <div className="mt-3 space-y-2 text-sm text-primary-700">
                  <p aria-live="polite">
                    {selfEmployed ? 'Estimated tax set-aside' : 'Estimated taxes withheld'} {money(bonus.tax)}
                    {bonus.contribution > 0 && <> · 401(k) {money(bonus.contribution)}</>}
                  </p>
                  <p className="font-semibold text-primary-900">Estimated extra take-home {money(bonus.net)} a year</p>
                  <details>
                    <summary className="cursor-pointer">How we estimate taxes</summary>
                    <p className="mt-2">{selfEmployed
                      ? 'We estimate the extra federal, state and self-employment taxes on top of your regular income.'
                      : 'We estimate 22% federal withholding on separately paid bonuses and commissions, plus Social Security, Medicare and estimated state tax. The federal rate rises to 37% on supplemental wages above $1 million. Your employer may use a different method.'}</p>
                  </details>
                </div>
              ) : <p className="mt-2 text-sm text-primary-700">Enter the yearly total before taxes and 401(k) deductions.</p>}
            </div>
          )}
        </div>
      )}

      {frequency && isPayAmount(amount) && <BudgetExtras income {...extras.question} />}

      {journeyData.monthlyExpenses !== '' && (netMonthly > 0 || extraIncomeCents > 0) && (
        <div className={`mb-6 rounded-xl border-2 p-4 ${
          leftover >= 0
            ? 'border-accent-green-700 bg-accent-green-50'
            : 'border-rust-300 bg-rust-50'
        }`}>
          <p className="mb-1 text-xs text-primary-700">
            {extraIncomeCents > 0 && 'Includes ' + formatCents(extraIncomeCents) + ' in other income. '}
            After expenses{debtMinPayments > 0 ? ' & minimum debt payments' : ''} of {money(totalExpenses)}
            {occasionalCents > 0 && ', ' + formatCents(occasionalCents) + ' for occasional expenses'}
            {reserve && ' and ' + formatCents(reserve.monthlyCents) + ' for unpaid time off'}
          </p>
          <p className="text-xl font-bold">
            {leftover >= 0 ? (
              <span className="text-accent-green-700">{formatCents(Math.round(leftover * 100))} left over per month</span>
            ) : (
              <span className="text-rust-700">{formatCents(Math.round(-leftover * 100))} short per month</span>
            )}
          </p>
          {coveredByBonus && (
            <p className="mt-1 text-xs text-accent-green-700">
              Bonuses and commissions could cover this gap on average. We use regular income for the plan because that extra pay can vary.
            </p>
          )}
          {!coveredByBonus && bonusMonthly > 0 && leftover < 0 && (
            <p className="mt-1 text-xs text-rust-700">
              Bonuses and commissions could narrow this gap to about {money(Math.abs(leftoverWithBonus))} a month on average.
            </p>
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

export default Income
