'use client'

import { getMoneyFlow } from '@/utils/budgetMath'
import { formatCents, getAutomationSchedule, getTakeHomeBreakdown } from '@/utils/paycheckPlan'

const money = (amount) => `$${Math.round(amount || 0).toLocaleString()}`

// Every step between gross pay and money that is genuinely free, in the
// order a payslip and then a budget takes them:
//
//   pay before tax
//     − 401(k)            taken by payroll, before you see it
//     − tax
//   = take-home
//     − living costs
//     − minimum debt payments
//   = left over
//     − Roth IRA          paid out of take-home, not payroll
//   = free to invest
//
// The two kinds of retirement saving sit on opposite sides of take-home,
// and that placement is the point. A 401(k) never reaches the person's
// account, so it cannot be part of their budget; a Roth IRA is funded out
// of money that already has, so it competes with everything else they
// might do with it. Shown as one column, the distinction explains itself.
const FlowRow = ({ label, caption, amount, kind = 'item', format = money }) => {
  // Only the indented deduction rows are subtractions; the opening
  // figure and the running totals are not.
  const negative = kind === 'item'
  const isTotal = kind === 'total'
  const isTakeHome = kind === 'take-home'
  const short = isTotal && amount < 0

  return (
    <div
      className={`flex items-baseline justify-between gap-4 px-3 py-2 ${
        isTotal ? 'mt-2 rounded-lg bg-canvas-heading/[0.07] py-3' : isTakeHome ? 'my-2 border-y border-chrome-border py-3' : kind === 'subtotal' ? 'border-t border-chrome-border' : ''
      } ${negative ? 'pl-6' : ''}`}
    >
      <div className="min-w-0">
        <div className={`text-sm ${isTotal || isTakeHome ? 'font-semibold text-canvas-heading' : 'text-canvas-text'}`}>
          {label}
        </div>
        {caption && <div className="mt-0.5 text-xs text-canvas-muted">{caption}</div>}
      </div>
      <div
        className={`shrink-0 text-right tabular-nums ${
          isTotal
            ? `text-2xl font-semibold tracking-tight ${short ? 'text-plan-warning' : 'text-plan-action'}`
            : isTakeHome
              ? 'text-lg font-semibold text-canvas-heading'
              : 'text-sm text-canvas-muted'
        }`}
      >
        {negative && amount !== 0 ? '−' : ''}{format(Math.abs(amount))}
      </div>
    </div>
  )
}

// Monthly figures divided across paychecks. Offered because "how much of
// this paycheck is already spoken for" is the question people actually
// have, and a monthly total doesn't answer it for anyone paid fortnightly.
// It is an average, not a forecast of any one check — rent leaves once a
// month however often you're paid — so it says so.
const PeriodToggle = ({ perPaycheck, onChange, showAverage = false }) => (
  <div role="group" aria-label="Show amounts per month or per paycheck" className="inline-flex gap-0.5 rounded-lg bg-chrome p-1 text-xs font-medium">
    {[
      { value: false, label: 'Per month' },
      { value: true, label: showAverage ? 'Avg. per paycheck' : 'Per paycheck' },
    ].map((option) => (
      <button
        key={String(option.value)}
        type="button"
        onClick={() => onChange(option.value)}
        aria-pressed={perPaycheck === option.value}
        className={`min-h-9 rounded-md px-3 transition-colors ${
          perPaycheck === option.value
            ? 'bg-chrome-hover text-canvas-heading'
            : 'text-canvas-muted hover:bg-chrome-hover'
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
)

export const TakeHomeBreakdown = ({ cashflow, allocations, goalName, perPaycheck = false, firstShare }) => {
  const periods = perPaycheck ? cashflow.paychecksPerMonth : 1
  const other = Math.round((cashflow.extraIncomeCents ?? 0) / periods)
  const { takeHomeCents, rows, bufferCents } = getTakeHomeBreakdown(
    cashflow, allocations, goalName, periods,
  )
  return (
    <div>
      <FlowRow
        label={cashflow.taxesWithheld === false ? 'Pay received before tax set-aside' : 'Take-home pay'}
        amount={takeHomeCents - other}
        kind="take-home"
        format={formatCents}
      />
      {cashflow.extraIncomeCents > 0 && <FlowRow label="Other regular income" amount={other} kind="start" format={formatCents} />}
      {rows.map(({ id, label, cents }) => {
        const scheduled = firstShare != null && allocations?.[id] > 0
          ? getAutomationSchedule(allocations[id], 'semimonthly', firstShare)
          : null
        return (
          <FlowRow
            key={id}
            label={label}
            caption={scheduled ? `First ${formatCents(scheduled[0])} · Second ${formatCents(scheduled[1])}` : undefined}
            amount={cents}
            format={formatCents}
          />
        )
      })}
      <FlowRow
        label={bufferCents < 0 ? 'Over budget' : 'Left in checking'}
        caption={bufferCents < 0 ? undefined : 'Left in checking after expenses and planned savings'}
        amount={bufferCents}
        kind="total"
        format={formatCents}
      />
    </div>
  )
}

export const MoneyFlow = ({ journeyData, perPaycheck = false, paycheckPlan }) => {
  const cashflow = getMoneyFlow(journeyData)
  const {
    gross, net, tax, deductions, contributionPercent, isRoth,
    expenses, debtMinPayments, iraMonthly, iraPercent, leftover, freeToInvest,
    bonusMonthly, paychecksPerMonth,
  } = cashflow
  const withheld = cashflow.taxesWithheld

  const per = (amount) => (perPaycheck ? amount / paychecksPerMonth : amount)
  // Without a Roth IRA there is nothing between "left over" and "free to
  // invest", so showing both would be the same number twice.
  const hasIra = iraMonthly > 0
  const shortfallLabel = perPaycheck ? 'Short per paycheck' : 'Short each month'
  // Bonus and commission never change "Left over" or "Free to invest" —
  // those stay sized on pay that repeats — but when regular pay alone
  // doesn't cover costs, a caption says whether the average bonus and
  // commission already on record closes that gap, instead of leaving
  // someone who relies on it staring at a shortfall that isn't the real
  // story.
  const shortfallCaption = leftover < 0 && bonusMonthly > 0
    ? (leftover + bonusMonthly >= 0
        ? `Estimated bonus and commission take-home (${money(bonusMonthly)}/mo on average) covers this.`
        : `Estimated bonus and commission take-home narrows the gap to ${money(Math.abs(leftover + bonusMonthly))}/mo.`)
    : undefined

  const payroll = (
    <>
      <FlowRow label="Pay before tax" amount={per(gross)} kind="start" />
      {deductions > 0 && (
        <FlowRow
          label={`${isRoth ? 'Roth ' : ''}401(k) contribution`}
          caption={`${contributionPercent}% of your pay, taken before you see it`}
          amount={per(deductions)}
        />
      )}
      {(withheld || !paycheckPlan) && (
        <FlowRow
          label={withheld ? 'Tax, estimated' : 'Tax set-aside'}
          caption={withheld ? 'Federal, state, Social Security and Medicare' : undefined}
          amount={per(tax)}
        />
      )}
    </>
  )

  if (paycheckPlan) {
    const uneven = perPaycheck && journeyData.payFrequency === 'semimonthly' && paycheckPlan.firstShare !== 50
    return (
      <>
        <TakeHomeBreakdown
          cashflow={cashflow}
          allocations={paycheckPlan.allocations}
          goalName={journeyData.investingGoals?.[0]?.name}
          perPaycheck={perPaycheck}
          firstShare={uneven ? paycheckPlan.firstShare : undefined}
        />
        {(withheld || deductions > 0) && (
          <details className="mt-4 border-t border-chrome-border">
            <summary className="cursor-pointer rounded-md px-2 py-3 text-sm text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading">
              Pay before taxes and payroll deductions
            </summary>
            {payroll}
          </details>
        )}
      </>
    )
  }

  return (
    <div>
      {payroll}
      <FlowRow
        label={withheld ? 'Take-home pay' : 'Yours to budget'}
        amount={per(net)}
        kind="take-home"
      />

      {cashflow.extraIncomeCents > 0 && <FlowRow label="Other regular income" amount={Math.round(per(cashflow.extraIncomeCents))} kind="start" format={formatCents} />}
      {cashflow.occasionalCents > 0 && <FlowRow label="Occasional expenses" amount={Math.round(per(cashflow.occasionalCents))} format={formatCents} />}
      {cashflow.leave && <FlowRow label="Unpaid time off reserve" amount={Math.round(per(cashflow.leave.monthlyCents))} format={formatCents} />}
      {expenses > 0 && <FlowRow label="Living expenses" amount={per(expenses)} />}
      {debtMinPayments > 0 && (
        <FlowRow label="Minimum debt payments" amount={per(debtMinPayments)} />
      )}

      {hasIra ? (
        <>
          <FlowRow label="Left over" caption={shortfallCaption} amount={per(leftover)} kind="subtotal" />
          <FlowRow
            label="Roth IRA"
            caption={`${iraPercent}% of your pay, paid out of your take-home`}
            amount={per(iraMonthly)}
          />
          <FlowRow
            label={freeToInvest < 0 ? shortfallLabel : 'Free to invest'}
            amount={per(freeToInvest)}
            kind="total"
          />
        </>
      ) : (
        <FlowRow
          label={leftover < 0 ? shortfallLabel : 'Free to save and invest'}
          caption={shortfallCaption}
          amount={per(leftover)}
          kind="total"
        />
      )}
    </div>
  )
}

// A card for somewhere that isn't the Budget page — the dashboard, where
// it stands on its own rather than under the income figures it's built on.
export { PeriodToggle }
