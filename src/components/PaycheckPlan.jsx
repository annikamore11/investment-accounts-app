'use client'

import CheckingCushion from './CheckingCushion'
import { useState } from 'react'
import { ArrowRight, Pencil } from 'lucide-react'
import {
  displayPlanAmount, formatCents, getAutomationSchedule, getConfirmedPaycheckPlan, getPaycheckPriorities, getPrioritySplit,
  getGoalPlanChange, getFocusedPaycheckDraft, getPaycheckAmounts, getPaycheckBuckets, getPaycheckPlanBasis, getTakeHomeBreakdown,
  needsPaycheckTimingReview, toMonthlyPlanCents,
} from '@/utils/paycheckPlan'
import { getFocusLabel, getGoalDepositAction, needsGoalFocus, priorityReason } from '@/utils/planFocus'
import { rothLimits } from '@/utils/rothIra'
import { goalMonthLabel, goalPace } from '@/utils/goalAccount'
import GoalPaceSummary from './GoalPaceSummary'
import { getGoalTimeline } from '@/utils/accountSetup'
import { PeriodToggle, TakeHomeBreakdown } from './MoneyFlow'
import RothLimitNote from './RothLimitNote'
import { PlanUpdateButton } from './PlanUpdateActions'
import { formatRetirementRate, getPlannedRetirementContributions } from '@/utils/retirementMath'

const colors = { emergency: '#279676', retirement: '#7886c3', goal: '#c48a40', checking: 'var(--chrome-border)' }

function SplitPreview({ breakdown, valid, goalGap, shortfall, onEdit, editing, reason, perPaycheck, canToggle, onToggle, title }) {
  const { rows, bufferCents } = breakdown
  const amounts = rows.filter(row => colors[row.id]).sort((a, b) => b.cents - a.cents)
  const available = amounts.reduce((sum, row) => sum + row.cents, bufferCents)
  const deductions = rows.filter(row => ['roth', 'tax', 'leave', 'occasional'].includes(row.id) && row.cents > 0)
    .map(row => formatCents(row.cents) + ' for ' + ({ tax: 'taxes', roth: 'your Roth IRA', leave: 'unpaid time off', occasional: 'occasional expenses' })[row.id])
  const split = [...amounts, { id: 'checking', label: shortfall ? 'Over budget' : 'Left in checking', cents: bufferCents }]
  return (
    <section className="overflow-hidden rounded-[18px] border border-chrome-border bg-chrome-panel">
      <div className="flex flex-wrap items-start justify-between gap-4 bg-[var(--section-ink,#0b4035)] px-5 py-5 text-white sm:px-7 sm:py-6">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium text-white/90">{available < 0 ? 'Shortfall' : 'Available to split'} {perPaycheck ? 'per paycheck on average' : 'each month'}</h2>
          <p className="font-display mt-1 text-[clamp(2.25rem,5vw,3rem)] leading-tight font-normal wrap-anywhere">{valid ? formatCents(Math.abs(available)) : '—'}</p>
        </div>
        {canToggle && <PeriodToggle perPaycheck={perPaycheck} onChange={onToggle} showAverage />}
        <p className="w-full text-[14px] text-white/85">
          After {new Intl.ListFormat('en-US').format(['bills', 'debt minimums', ...(valid ? deductions : [])])}.
        </p>
      </div>
      <div className="px-5 pt-3 pb-4 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="text-lg font-semibold text-canvas-heading">{title}</h2>
          <button type="button" className="guide-link" aria-expanded={editing} aria-controls="paycheck-editor" onClick={onEdit}>
            <Pencil className="size-4" aria-hidden="true" /> {editing ? 'Hide editor' : 'Adjust amounts'}
          </button>
        </div>
        {reason && <p className="text-[15px] text-canvas-muted wrap-anywhere">{reason}</p>}
        {!editing && valid && !shortfall && available > 0 && <div className="mt-4 mb-3 flex h-3 gap-1" aria-hidden="true">
          {split.filter(row => row.cents > 0).map(row => <span key={row.id} className="rounded-sm" style={{ flex: row.cents, background: colors[row.id] }} />)}
        </div>}
        <dl aria-live="polite" className="mt-2 divide-y divide-chrome-border/60 text-[15px] text-canvas-text">
          {valid && split.filter(row => !editing || row.id === 'checking').map(({ id, label, cents }) => (
            <div key={id} className={`flex items-baseline justify-between gap-3 py-2.5 ${id === 'checking' ? 'font-semibold text-canvas-heading' : ''}`}>
              <dt className="flex min-w-0 items-center gap-2.5 wrap-anywhere">
                <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: colors[id] }} />
                <span>{label}
                  {id === 'goal' && goalGap > 0 && <span className="block text-[13px] text-canvas-muted">{formatCents(goalGap)} below monthly target</span>}
                </span>
              </dt>
              <dd className="shrink-0 font-semibold tabular-nums">{formatCents(Math.abs(cents))}</dd>
            </div>
          ))}
        </dl>
        {shortfall && <p role="alert" className="text-[15px] text-plan-warning">Reduce the amounts or review your budget before confirming.</p>}
      </div>
    </section>
  )
}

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
    : twiceMonthly ? 'Transfers by paycheck' : weekly ? 'Transfers per payday' : frequency === 'irregular' ? 'Monthly targets' : 'Monthly transfers'

  return (
    <div>
      <h3 className="text-sm font-medium text-canvas-heading">{heading}</h3>
      {allocations && twiceMonthly && <p className="mt-1 text-sm text-canvas-muted">Each amount comes from a different paycheck. For automatic transfers, use a separate monthly schedule for each nonzero amount.</p>}
      {allocations && frequency === 'irregular' && <p className="mt-1 text-sm text-canvas-muted">These are totals for the month. After each deposit, check what you can move toward the remaining targets.</p>}
      {weekly && allocations && (
        <p className="mt-1 text-sm text-canvas-muted">
          We spread each yearly target across {frequency === 'weekly' ? 52 : 26} paydays. You’ll transfer more in months with an extra paycheck.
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

export default function PaycheckPlan({ journeyData, cashflow, retirementKnown, onUpdate, onChangeView, onOpenRetirement, onOpenAutomation, onOpenAccountSetup, onOpenHome, onFinish }) {
  const saved = journeyData.paycheckPlan
  const basis = getPaycheckPlanBasis(journeyData, cashflow)
  const current = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
  const ready = cashflow.hasDebtInfo && retirementKnown
  const buckets = getPaycheckBuckets(cashflow)
  const frequency = journeyData.payFrequency
  const paycheckPeriods = cashflow.paychecksPerMonth
  const canShowPaychecks = paycheckPeriods > 1
  const [perPaycheck, setPerPaycheck] = useState(false)
  const [editing, setEditing] = useState(false)
  const periods = canShowPaychecks && perPaycheck ? paycheckPeriods : 1
  const [draft, setDraft] = useState(() => toDraft(getFocusedPaycheckDraft(journeyData, cashflow, ready)))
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
  const goal = journeyData.investingGoals?.[0]?.name
  const overview = getTakeHomeBreakdown(cashflow, allocations, goal)
  const breakdown = periods === 1 ? overview : getTakeHomeBreakdown(cashflow, allocations, goal, periods)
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
  const goalChange = getGoalPlanChange(journeyData)
  const { monthlyTarget, savedCents } = getGoalTimeline(journeyData.investingGoals?.[0])
  const targetCents = monthlyTarget == null ? null : monthlyTarget * 100
  const pace = goalPace(journeyData.investingGoals?.[0], allocations.goal, journeyData.goalAccountSetup)
  const sameContribution = goalChange && goalChange.priorCents === allocations.goal
  const covered = sameContribution && pace?.behind === false
  const previousPace = goalChange && !sameContribution
    ? goalPace(journeyData.investingGoals?.[0], goalChange.priorCents, journeyData.goalAccountSetup) : null
  const goalGap = targetCents != null && allocations.goal != null ? targetCents - allocations.goal : null
  const hasGoalTransfer = goal && allocations.goal > 0
  const deposit = confirmed && getGoalDepositAction(journeyData, current)
  const chooseFocus = confirmed && hasGoalTransfer && needsGoalFocus(journeyData)
  const priorities = getPaycheckPriorities(journeyData, cashflow, retirementKnown)
  const focus = journeyData.planFocus?.kind
  const examples = [
    ...(priorities.caps.emergency > 0 ? ['security'] : []),
    'retirement',
    ...(priorities.caps.goal > 0 ? ['goal'] : []),
    'auto',
  ]
  const suggested = examples.includes(focus) && !saved && ready && cashflow.status === 'surplus' && priorities.suggested !== 'hold'
    && Object.entries(getPrioritySplit(availableForGoals, focus, priorities)).every(([id, cents]) => allocations[id] === cents)
  const reason = !ready ? 'Confirm your debt payments and retirement contributions to get a suggested split.'
    : !suggested ? null
      : focus === 'auto' ? priorityReason(priorities, goal) : 'You chose “' + getFocusLabel({ kind: focus }, goal) + '” in Priorities.'
  const limits = rothLimits(journeyData, allocations.roth * 12)
  const showRothWarning = allocations.roth > 0 && (limits.checkIncome || limits.difference >= 0)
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
      goalTargetCents: targetCents,
      firstShare: share,
      basis,
      taxesWithheld: cashflow.taxesWithheld,
    })
    onFinish?.()
  }

  return (
    <form className="space-y-4" onSubmit={save}>
      <SplitPreview {...{ breakdown, shortfall, editing, reason, perPaycheck, goalGap }} valid={validAmounts} canToggle={canShowPaychecks}
        onToggle={setPerPaycheck} onEdit={() => setEditing(!editing)}
        title={editing ? 'Adjust your split' : confirmed ? 'Confirmed split' : suggested ? 'Suggested split' : 'Your split'} />
      {valid && total > 0 && frequency === 'semimonthly' && <p className="px-1 text-sm text-canvas-muted">
        {share === 50 ? 'Your plan splits transfers equally between paychecks.' : 'You’ve assigned ' + share + '% of transfers to your first paycheck and ' + (100 - share) + '% to your second.'}
        {' '}If rent takes most of one check, {editing ? 'change the split below.' : 'choose Adjust amounts to change the split.'}
      </p>}
      {valid && total > 0 && frequency === 'irregular' && <p className="px-1 text-sm text-canvas-muted">
        These are targets for the whole month. When pay arrives, cover upcoming bills and your cushion first. You can make a one-time transfer for what fits.
      </p>}
      {cashflow.extraIncomeCents > 0 && <p className="px-1 text-sm text-canvas-muted">
        Includes {formatCents(cashflow.extraIncomeCents)} a month in other income. If it arrives separately, wait for that deposit before transferring its share.
      </p>}
      {cashflow.leave && <p className="px-1 text-sm leading-relaxed text-canvas-muted">
        <strong className="text-canvas-heading">Unpaid time off</strong>
        {' '}· Keep {formatCents(cashflow.leave.monthlyCents)} a month in checking to cover about {formatCents(cashflow.leave.targetCents)} in missed pay.
        {cashflow.leave.by && ' Stop setting it aside in ' + goalMonthLabel(cashflow.leave.by) + '.'}
      </p>}
      {!editing && showRothWarning && <RothLimitNote data={journeyData} amountCents={allocations.roth * 12} recurring />}
      {!editing && !valid && !shortfall && <p role="alert" className="text-plan-warning">Adjust the amounts and paycheck timing before confirming.</p>}

      {saved && !current && (
        <div role="status" className="space-y-1 px-1 text-sm">
          <p className={covered ? 'font-medium text-canvas-heading' : 'font-medium text-plan-warning'}>
            {goalChange?.message ?? 'Your plan details changed.'}
          </p>
          <p className="text-canvas-muted">
            {sameContribution ? `Your planned contribution stays at ${formatCents(allocations.goal)} a month. `
              : goalChange && `Your previous plan set aside ${formatCents(goalChange.priorCents)} a month. `}
            Review and confirm your plan. Transfers at your provider won’t change automatically.
          </p>
          {previousPace?.behind && previousPace.marketNote && !pace?.marketNote && <p className="text-canvas-muted">{previousPace.marketNote}</p>}
        </div>
      )}

      {goal && pace && !editing && <div className="rounded-xl border border-chrome-border bg-chrome-panel p-4 text-canvas-text">
        <p className="mb-2 text-sm font-semibold text-plan-action">{goal}</p>
        <GoalPaceSummary pace={pace} />
      </div>}

      <div id="paycheck-editor" hidden={!editing} className="space-y-3">
        {ready && availableForGoals > 0 && (
          <details className="plan-surface">
            <summary className="cursor-pointer text-[15px] font-semibold text-plan-action">Try a different split</summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {examples.map(kind => {
                const example = getPrioritySplit(availableForGoals, kind, priorities)
                const selected = Object.entries(example).every(([key, value]) => allocations[key] === value)
                return (
                  <button key={kind} type="button" aria-pressed={selected}
                    className="min-h-12 rounded-lg border border-chrome-border px-3 py-2 text-left text-[15px] font-medium text-canvas-heading hover:bg-chrome-hover aria-pressed:border-plan-action aria-pressed:bg-plan-highlight-surface"
                    onClick={() => {
                      setDraft(previous => ({ ...previous, ...toDraft(example) }))
                      setTimingChecked(false)
                    }}>
                    {getFocusLabel({ kind }, goal)}
                  </button>
                )
              })}
            </div>
          </details>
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
          {allocations.retirement > 0 && (
            <p className="text-sm text-canvas-muted">Extra retirement savings are separate from payroll deductions and your Roth IRA. If you plan to put that money in your Roth IRA, enter it only on the Roth IRA line.</p>
          )}
          {allocations.roth > 0 && <RothLimitNote data={journeyData} amountCents={allocations.roth * 12} recurring />}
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
          {editing && pace && <div className="text-canvas-text" aria-live="polite"><GoalPaceSummary pace={pace} /></div>}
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
      </div>

      {validAmounts && (
        <section className="divide-y divide-chrome-border rounded-xl border border-chrome-border/70 px-4">
          <details>
            <summary className="cursor-pointer rounded-md py-3 text-sm font-medium text-canvas-heading">Full pay breakdown</summary>
            <TakeHomeBreakdown cashflow={cashflow} allocations={allocations} goalName={goal} perPaycheck={periods > 1} />
          </details>
        </section>
      )}

      <div className="space-y-3 px-1">
        {editing && validAmounts && <p aria-live="polite" className="font-semibold text-canvas-heading">
          {shortfall ? 'Over budget by ' : 'Left in checking · '}{formatCents(Math.abs(breakdown.bufferCents))}{perPaycheck ? ' per paycheck on average' : ' a month'}
        </p>}
        {!ready && (
          <div>
            {cashflow.hasDebtInfo
              ? <button type="button" className={secondary} onClick={onOpenRetirement}>Confirm your current retirement contributions</button>
              : <PlanUpdateButton step="Debt" />}
          </div>
        )}
        <CheckingCushion saved={journeyData.checkingCushionCents} onSave={cents => {
          onUpdate('checkingCushionCents', cents)
          setTimingChecked(false)
        }} />
        {ready && valid && needsTiming && !confirmed && (
          <label className="flex items-start gap-2 text-sm text-canvas-text">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-plan-action" checked={timingChecked} onChange={(event) => setTimingChecked(event.target.checked)} />
            I’ve left enough in checking for bills until my next payday.
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {confirmed && onFinish ? <button type="button" className="plan-action" onClick={onFinish}>Done reviewing</button> : confirmed ? (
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
            <button type="submit" className="plan-action w-full rounded-full disabled:opacity-50 sm:w-auto" disabled={!canConfirm}>Confirm my plan</button>
          )}
        </div>
      </div>
    </form>
  )
}
