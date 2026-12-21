'use client'

import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import {
  displayPlanAmount, formatCents, getAutomationSchedule, getConfirmedPaycheckPlan, getExampleSplit,
  getGoalPlanChange, getPaycheckDraft, getPaycheckAmounts, getPaycheckBuckets, getPaycheckPlanBasis, getTakeHomeBreakdown,
  needsPaycheckTimingReview, toMonthlyPlanCents,
} from '@/utils/paycheckPlan'
import { getGoalDepositAction, needsGoalFocus } from '@/utils/planFocus'
import { getGoalTimeline } from '@/utils/accountSetup'
import { PeriodToggle, TakeHomeBreakdown } from './MoneyFlow'
import { PlanUpdateButton } from './PlanUpdateActions'
import { formatRetirementRate, getPlannedRetirementContributions } from '@/utils/retirementMath'

const inputStyle = 'w-full rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-base text-canvas-heading'
const secondary = 'inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-plan-action hover:bg-chrome-hover'
const toDraft = (amounts) => Object.fromEntries(Object.entries(amounts).map(([id, cents]) => [id, { value: String(cents / 100), periods: 1 }]))

export function PaycheckTransferSchedule({ cashflow, allocations, frequency, firstShare, goalName }) {
  const weekly = frequency === 'weekly' || frequency === 'biweekly'
  const twiceMonthly = frequency === 'semimonthly'
  const amounts = getPaycheckAmounts(cashflow, allocations)
  const rows = getPaycheckBuckets(cashflow).filter(({ id }) => amounts[id] > 0)
  if (!rows.length) return null
  const heading = !allocations ? 'Current monthly set-asides'
    : twiceMonthly ? 'Transfers by paycheck' : weekly ? 'Transfers per payday' : 'Monthly transfers'

  return (
    <div>
      <h3 className="text-sm font-medium text-canvas-heading">{heading}</h3>
      {weekly && allocations && (
        <p className="mt-1 text-sm text-canvas-muted">
          These amounts leave room for {frequency === 'weekly' ? 'five' : 'three'} paydays in a month. Any unused portion stays in checking.
        </p>
      )}
      <dl className="mt-2 divide-y divide-chrome-border border-t border-chrome-border">
        {rows.map(({ id, label }) => {
          const [first, second] = allocations ? getAutomationSchedule(amounts[id], frequency, firstShare) : [amounts[id]]
          return (
            <div key={id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-sm">
              <dt className="text-canvas-text">{id === 'goal' && goalName ? goalName : label}</dt>
              <dd className="font-medium tabular-nums text-canvas-heading">
                {allocations && twiceMonthly ? `First ${formatCents(first)} · Second ${formatCents(second)}` : formatCents(first)}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}

export default function PaycheckPlan({ journeyData, cashflow, retirementKnown, onUpdate, onChangeView, onOpenRetirement, onOpenAutomation, onOpenAccountSetup, onOpenHome }) {
  const saved = journeyData.paycheckPlan
  const basis = getPaycheckPlanBasis(journeyData, cashflow)
  const current = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
  const ready = cashflow.hasDebtInfo && retirementKnown
  const buckets = getPaycheckBuckets(cashflow)
  const frequency = journeyData.payFrequency
  const paycheckPeriods = cashflow.paychecksPerMonth
  const canShowPaychecks = paycheckPeriods > 1
  const [perPaycheck, setPerPaycheck] = useState(canShowPaychecks)
  const periods = canShowPaychecks && perPaycheck ? paycheckPeriods : 1
  const [draft, setDraft] = useState(() => toDraft(getPaycheckDraft(journeyData, cashflow)))
  const [firstShare, setFirstShare] = useState(() => String(saved?.firstShare ?? 50))
  const [timingChecked, setTimingChecked] = useState(Boolean(current))
  const [useUnevenSplit, setUseUnevenSplit] = useState(frequency === 'semimonthly' && saved?.firstShare != null && saved.firstShare !== 50)

  if (cashflow.status === 'unknown') {
    return (
      <section className="plan-surface space-y-2">
        <h2 className="font-semibold text-canvas-heading">Confirm your budget first</h2>
        <p className="text-sm text-canvas-muted">Add your pay and monthly spending to make a plan.</p>
        <div className="flex flex-wrap gap-2">
          <PlanUpdateButton step="Income" />
          <PlanUpdateButton step="Monthly spending" />
        </div>
      </section>
    )
  }

  const fields = { ...toDraft(getPaycheckAmounts(cashflow)), ...draft }
  const allocations = Object.fromEntries(buckets.map(({ id }) => [id, toMonthlyPlanCents(fields[id].value, fields[id].periods)]))
  const validAmounts = Object.values(allocations).every((amount) => amount !== null)
  const total = Object.values(allocations).reduce((sum, amount) => sum + (amount ?? 0), 0)
  const overview = getTakeHomeBreakdown(cashflow, allocations)
  const buffer = periods > 1 ? getTakeHomeBreakdown(cashflow, allocations, undefined, periods).bufferCents : overview.bufferCents
  const { bufferCents: availableForGoals } = getTakeHomeBreakdown(cashflow, { tax: allocations.tax, roth: allocations.roth })
  const hasUnevenSplit = total > 0 && frequency === 'semimonthly' && useUnevenSplit
  const share = hasUnevenSplit ? Number(firstShare) : 50
  const validShare = (!hasUnevenSplit || firstShare !== '') && Number.isInteger(share) && share >= 0 && share <= 100
  const valid = validAmounts && overview.bufferCents >= 0 && validShare
  const needsTiming = needsPaycheckTimingReview(cashflow, allocations) || share !== 50
  const canConfirm = valid && (!needsTiming || (ready && timingChecked))
  const confirmed = current && share === current.firstShare
    && buckets.every(({ id }) => current.allocations[id] === allocations[id]) && (!needsTiming || timingChecked)
  const retirement = validAmounts && retirementKnown ? getPlannedRetirementContributions(journeyData, cashflow, allocations) : null
  const goal = journeyData.investingGoals?.[0]?.name
  const goalChange = getGoalPlanChange(journeyData)
  const { monthlyTarget, savedCents } = getGoalTimeline(journeyData.investingGoals?.[0])
  const targetCents = monthlyTarget == null ? null : monthlyTarget * 100
  const goalGap = targetCents != null && allocations.goal != null ? targetCents - allocations.goal : null
  const hasGoalTransfer = goal && allocations.goal > 0
  const deposit = confirmed && getGoalDepositAction(journeyData, current)
  const chooseFocus = confirmed && hasGoalTransfer && needsGoalFocus(journeyData)
  const examples = [
    { id: 'goal', label: goal ? `Put more toward ${goal}` : 'Put more toward a house or another goal' },
    { id: 'retirement', label: 'Build retirement contributions faster' },
    { id: 'emergency', label: 'Build emergency savings faster' },
  ]
  const includeEmergency = !Number(journeyData.emergencyFundGoal)
    || Number(journeyData.emergencyFundCurrentAmount) < Number(journeyData.emergencyFundGoal)
  const cadence = { weekly: 'Weekly pay', biweekly: 'Pay every two weeks', semimonthly: 'Pay twice a month' }[frequency]
  const shortfall = overview.bufferCents < 0

  const save = (event) => {
    event.preventDefault()
    if (!canConfirm || confirmed) return
    const defaults = getPaycheckAmounts(cashflow)
    const { tax, roth, ...extras } = allocations
    onUpdate('paycheckPlan', {
      allocations: {
        ...extras,
        ...(tax != null && tax !== defaults.tax ? { tax } : {}),
        ...(roth !== defaults.roth ? { roth } : {}),
      },
      firstShare: share,
      basis,
      taxesWithheld: cashflow.taxesWithheld,
    })
  }

  return (
    <form className="space-y-4" onSubmit={save}>
      <section className="rounded-xl border border-plan-action/25 bg-plan-highlight-surface p-4 sm:flex sm:items-start sm:justify-between sm:gap-6 sm:p-6">
        <div>
          {cadence && <p className="text-xs font-medium text-canvas-muted">{cadence}</p>}
          <h2 className="mt-1 font-medium text-canvas-heading">{shortfall ? 'Over budget' : 'Checking buffer'}</h2>
          <p aria-live="polite" className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className={`text-4xl font-semibold tracking-tight tabular-nums ${shortfall ? 'text-plan-warning' : 'text-canvas-heading'}`}>
              {validAmounts ? formatCents(Math.abs(buffer)) : '—'}
            </span>
            <span className="text-sm text-canvas-muted">{periods > 1 ? 'per paycheck on average' : 'per month'}</span>
          </p>
          <p className="mt-1 text-sm text-canvas-muted">
            {shortfall ? 'Reduce allocations or review your bills.' : 'Left in checking after bills and planned transfers.'}
          </p>
        </div>
        {canShowPaychecks && (
          <div className="mt-3 shrink-0 sm:mt-0">
            <PeriodToggle perPaycheck={perPaycheck} onChange={setPerPaycheck} showAverage />
          </div>
        )}
      </section>

      {saved && !current && (
        <div role="status" className="space-y-1 px-1 text-sm">
          <p className="font-medium text-plan-warning">{goalChange?.message ?? 'Your plan details changed.'}</p>
          <p className="text-canvas-muted">
            {goalChange && `Your previous plan set aside ${formatCents(goalChange.priorCents)} a month. `}
            Review and confirm the new amounts. Transfers at your provider won’t change automatically.
          </p>
        </div>
      )}

      {ready && availableForGoals > 0 && (
        <section className="plan-surface">
          <h2 className="mb-3 text-sm font-semibold text-canvas-heading">Select to help you get started</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {examples.map(({ id, label }) => {
              const example = getExampleSplit(availableForGoals, id, includeEmergency, Boolean(goal))
              const selected = Object.entries(example).every(([key, value]) => allocations[key] === value)
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-left text-sm font-medium text-canvas-heading hover:bg-chrome-hover aria-pressed:border-plan-action/60 aria-pressed:bg-plan-highlight-surface"
                  onClick={() => {
                    setDraft((previous) => ({ ...previous, ...toDraft(example) }))
                    setTimingChecked(false)
                  }}
                >
                  <span className="min-w-0 wrap-anywhere">{label}</span>
                  <ArrowRight className="size-4 shrink-0 text-canvas-muted" aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section className="plan-surface space-y-3">
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-canvas-heading">
            {periods > 1 ? 'Average amounts per paycheck' : 'Monthly amounts'}
          </legend>
          <div className="divide-y divide-chrome-border/60">
            {buckets.map(({ id, label }) => (
              <label key={id} className="flex min-h-12 items-center justify-between gap-4 py-2 text-sm text-canvas-text">
                <span className="min-w-0">{id === 'goal' && goal ? goal : label}</span>
                <span className="relative w-28 shrink-0 sm:w-36">
                  <span aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 text-canvas-muted">$</span>
                  <input
                    name={id} type="text" inputMode="decimal"
                    className={`${inputStyle} pl-7 text-right tabular-nums`}
                    value={displayPlanAmount(fields[id].value, fields[id].periods, periods)}
                    onChange={(event) => {
                      const value = event.target.value
                      setDraft((previous) => ({ ...previous, [id]: { value, periods } }))
                      setTimingChecked(false)
                    }}
                  />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {goal && goalGap != null && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-chrome-border pt-3 text-sm">
            <p className="min-w-0 flex-1 basis-60 wrap-anywhere text-canvas-muted" aria-live="polite">
              {targetCents === 0 ? `You’ve reached your target for ${goal}.` : (
                <>{goal} needs <strong className="text-canvas-heading">{formatCents(targetCents)} a month</strong>{savedCents > 0 && ` with ${formatCents(savedCents)} already saved`}.</>
              )}
              {goalGap > 0 ? ` You’re ${formatCents(goalGap)} short each month.` : goalGap === 0 ? ' Your plan matches the target.' : ` You’re ${formatCents(-goalGap)} above target.`}
              {goalGap > 0 && overview.bufferCents < goalGap && ' The full amount exceeds your current budget.'}
            </p>
            {goalGap !== 0 && (
              <button
                type="button"
                className={secondary}
                onClick={() => {
                  setDraft((previous) => ({ ...previous, ...toDraft({ goal: targetCents }) }))
                  setTimingChecked(false)
                }}
              >
                Use monthly target
              </button>
            )}
          </div>
        )}
        {!validAmounts && <p role="status" className="text-sm text-plan-warning">Enter dollar amounts with up to two decimal places.</p>}
        {retirement && (
          <p className="border-t border-chrome-border pt-3 text-sm text-canvas-muted" aria-live="polite">
            Retirement savings rate <span className="font-medium text-canvas-heading">{formatRetirementRate(retirement.currentRate)} today</span>
            <span> → </span><span className="font-medium text-plan-action">{formatRetirementRate(retirement.plannedRate)} with this plan</span>
            {' '}of gross pay, including any employer match.
          </p>
        )}
        {total > 0 && frequency === 'semimonthly' && (
          <div className="border-t border-chrome-border pt-3">
            <label className="flex items-start gap-2 text-sm text-canvas-text">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-plan-action"
                checked={useUnevenSplit}
                onChange={(event) => { setUseUnevenSplit(event.target.checked); setTimingChecked(false) }}
              />
              Split my two paychecks differently
            </label>
            {useUnevenSplit && (
              <label className="mt-2 block text-sm text-canvas-text">
                Share of transfers from the first paycheck (%)
                <input
                  type="number" min="0" max="100" step="1" required className={`${inputStyle} mt-1 block max-w-28`}
                  value={firstShare} onChange={(event) => { setFirstShare(event.target.value); setTimingChecked(false) }}
                />
              </label>
            )}
          </div>
        )}
      </section>

      {validAmounts && (
        <section className="divide-y divide-chrome-border rounded-xl border border-chrome-border/70 px-4">
          <details>
            <summary className="cursor-pointer rounded-md py-3 text-sm font-medium text-canvas-heading">Full pay breakdown</summary>
            <TakeHomeBreakdown cashflow={cashflow} allocations={allocations} goalName={goal} perPaycheck={periods > 1} />
          </details>
        </section>
      )}

      <div className="space-y-3 px-1">
        {needsTiming && !ready && (
          <div>
            {cashflow.hasDebtInfo
              ? <button type="button" className={secondary} onClick={onOpenRetirement}>Confirm your current retirement contributions</button>
              : <PlanUpdateButton step="Debt" />}
          </div>
        )}
        {ready && valid && needsTiming && !confirmed && (
          <label className="flex items-start gap-2 text-sm text-canvas-text">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-plan-action" checked={timingChecked} onChange={(event) => setTimingChecked(event.target.checked)} />
            I’ve left enough in checking for bills until my next payday.
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {confirmed ? (
            <>
              {chooseFocus && <button type="button" className="plan-action w-full sm:w-auto" onClick={onOpenHome}>Choose my focus</button>}
              {deposit && (
                <button type="button" className="plan-action w-full sm:w-auto" onClick={() => onOpenAccountSetup(deposit)}>
                  {deposit.action} · {formatCents(current.allocations.goal)}/month
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              )}
              <button type="button" className={deposit || chooseFocus ? secondary : 'plan-action w-full sm:w-auto'} onClick={hasGoalTransfer ? onOpenAutomation : () => onChangeView('pay')}>
                {hasGoalTransfer ? 'Review my transfers' : 'View my confirmed plan'}
                {hasGoalTransfer && <ArrowRight className="size-4" aria-hidden="true" />}
              </button>
              <button type="button" className={secondary} onClick={hasGoalTransfer ? () => onChangeView('pay') : onOpenAutomation}>
                {hasGoalTransfer ? 'View my confirmed plan' : total === 0 ? 'Review automation' : 'Set up automation'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button type="submit" className="plan-action w-full disabled:opacity-50 sm:w-auto" disabled={!canConfirm}>Confirm my plan</button>
          )}
        </div>
      </div>
    </form>
  )
}
