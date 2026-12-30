'use client'

import { useState } from 'react'
import {
  getDebtMinPayments,
  getMoneyFlow,
  getPaychecksPerMonth,
} from '@/utils/budgetMath'
import { Panel } from './TopicPanels'
import { PlanCardHeading } from './PlanUpdateActions'
import { MoneyFlow, PeriodToggle } from './MoneyFlow'
import { expenseLabel } from '@/utils/expenseCategories'
import { getPayAfterTaxSetAside } from '@/utils/paycheckPlan'

const PAY_FREQUENCY_LABELS = {
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  semimonthly: 'Twice a month',
  monthly: 'Once a month',
  irregular: 'Irregular',
}

// Hue belongs to the category, never to its size — so a category keeps its
// colour as the amounts move. Only five colours carry meaning here (the
// margins in globals.css hold at five), so the smaller, more variable tail
// shares the neutral "rest" grey in the bar; the list below still names
// and prices each one separately, so nothing is lost by grouping.
// Block order is fixed, so the bar reads the same way every month.
const GROUP_ORDER = [
  { id: 'rent', label: 'Housing', color: 'var(--color-chart-housing)' },
  { id: 'transportation', label: 'Transportation', color: 'var(--color-chart-transport)' },
  { id: 'food', label: 'Food', color: 'var(--color-chart-food)' },
  { id: 'debt', label: 'Debt minimums', color: 'var(--color-chart-debt)' },
  { id: 'rest', label: 'Everything else', color: 'var(--color-chart-rest)' },
]

const chartGroup = (key) => GROUP_ORDER.find(group => group.id === key) ?? GROUP_ORDER.at(-1)

const money = (amount) => `$${Math.round(amount).toLocaleString()}`
const share = (amount, total) => (total > 0 ? `${Math.round((amount / total) * 100)}%` : '—')

// Bars are drawn in HTML. Each is capped well under the 24px mark ceiling,
// square where it grows from the baseline and 4px-rounded at the data end;
// touching segments are separated by a 2px gap in the surface colour
// rather than by a stroke.
const Bar = ({ percent, color, rounded = true }) => (
  <div
    className={`h-full ${rounded ? 'rounded-r-[4px]' : ''}`}
    style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: color }}
  />
)

// Name, bar and figure per row, both rows sharing one scale so the two
// lengths can be compared directly — the whole point of the pair.
const MeterRow = ({ label, amount, children, emphasis }) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:flex-nowrap">
    <div className="w-24 shrink-0 text-sm font-semibold text-canvas-text">{label}</div>
    <div className="order-last h-4 w-full min-w-0 flex-1 overflow-hidden rounded-[4px] bg-chart-track sm:order-none sm:w-auto">
      <div className="flex h-full gap-[2px]">{children}</div>
    </div>
    <div
      className={`shrink-0 text-right text-sm tabular-nums ${
        emphasis ? 'font-bold text-canvas-heading' : 'font-semibold text-canvas-text'
      }`}
    >
      {amount}
    </div>
  </div>
)

const FactRow = ({ label, value, caption }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-chrome-border py-2.5 last:border-0">
    <dt className="text-sm text-canvas-text">
      {label}
      {caption && <span className="mt-0.5 block text-xs text-canvas-muted">{caption}</span>}
    </dt>
    <dd className="shrink-0 text-right text-sm font-medium tabular-nums text-canvas-heading">{value}</dd>
  </div>
)

const buildSpending = (journeyData) => {
  const debtMinPayments = getDebtMinPayments(journeyData)
  const items = Object.entries(journeyData.expenseBreakdown || {})
    .filter(([, amount]) => Number(amount) > 0)
    .map(([key, amount]) => {
      const { id, color } = chartGroup(key)
      return {
        key, color, group: id, amount: Number(amount),
        label: expenseLabel(key, journeyData.expenseCategoryLabels),
      }
    })
  // Someone who gave a single monthly figure rather than itemising has no
  // breakdown at all. Without this their spending is the debt minimums
  // alone — so a person spending $3,200 a month plus a $250 car payment
  // was shown "$250 a month", with debt filling the whole bar.
  const statedExpenses = Number(journeyData.monthlyExpenses) || 0
  if (items.length === 0 && statedExpenses > 0) {
    items.push({
      key: 'stated',
      label: 'Living expenses',
      color: 'var(--color-chart-rest)',
      group: 'rest',
      amount: statedExpenses,
    })
  }
  if (debtMinPayments > 0) {
    items.push({ key: 'debt', group: 'debt', ...chartGroup('debt'), amount: debtMinPayments })
  }

  const blocks = GROUP_ORDER.map((group) => ({
    ...group,
    amount: items.filter((item) => item.group === group.id).reduce((sum, item) => sum + item.amount, 0),
  })).filter((block) => block.amount > 0)

  return {
    items: [...items].sort((a, b) => b.amount - a.amount),
    blocks,
    total: items.reduce((sum, item) => sum + item.amount, 0),
    breakdownSum: items
      .filter((item) => item.key !== 'debt' && item.key !== 'stated')
      .reduce((sum, item) => sum + item.amount, 0),
  }
}

// What the donut used to do, in the form that does it better at this many
// parts: one whole split into blocks you can take in at a glance, with the
// figures carried by the list underneath rather than crammed onto the bar.
// A swatch on each row replaces a separate legend.
const SegmentedBar = ({ blocks, total }) => (
  <div className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full">
    {blocks.map((block) => (
      <div
        key={block.id}
        className="h-full first:rounded-l-full last:rounded-r-full"
        style={{ width: `${total > 0 ? (block.amount / total) * 100 : 0}%`, background: block.color }}
      />
    ))}
  </div>
)

export const CashflowPanel = ({ journeyData, paycheckPlan }) => {
  const cashflow = getMoneyFlow(journeyData)
  const { expenses, debtMinPayments } = cashflow
  const iraMonthly = paycheckPlan ? paycheckPlan.allocations.roth / 100 : cashflow.iraMonthly
  const income = getPayAfterTaxSetAside(cashflow, paycheckPlan?.allocations) + cashflow.extraIncomeCents / 100
  const outgoings = expenses + debtMinPayments + iraMonthly + ((cashflow.leave?.monthlyCents ?? 0) + cashflow.occasionalCents) / 100
  const outgoingLabel = iraMonthly > 0 || cashflow.leave || cashflow.occasionalCents > 0 ? 'Committed' : 'Bills and debt'
  const scale = Math.max(income, outgoings, 1)
  const overspend = Math.max(0, outgoings - income)
  // Bonus and commission don't move the bars — the meter compares regular
  // pay with regular bills — but they're real money a person may already
  // be counting on to cover the gap, so the note underneath says so
  // instead of just flashing a shortfall it isn't telling the whole truth about.
  const bonusMonthly = overspend > 0 ? cashflow.bonusMonthly : 0
  const overspendAfterBonus = Math.max(0, overspend - bonusMonthly)
  const coveredByBonus = overspend > 0 && overspendAfterBonus === 0

  return (
    <Panel title="Income compared with bills">
      <div className="mt-4 space-y-3">
        <MeterRow label="Take-home" amount={money(income)}>
          <Bar percent={(income / scale) * 100} color="var(--color-chart-in)" />
        </MeterRow>
        <MeterRow label={outgoingLabel} amount={money(outgoings)} emphasis={overspend > 0}>
          <Bar
            percent={(Math.min(income, outgoings) / scale) * 100}
            color="var(--color-chart-out)"
            rounded={overspend === 0}
          />
          {overspend > 0 && <Bar percent={(overspend / scale) * 100} color="var(--color-chart-over)" />}
        </MeterRow>
      </div>
      {(iraMonthly > 0 || cashflow.leave || cashflow.occasionalCents > 0) && (
        <p className="mt-3 text-sm text-canvas-muted">Committed money includes bills and debt minimums{iraMonthly > 0 && ', Roth IRA contributions'}{cashflow.occasionalCents > 0 && ', occasional expenses'}{cashflow.leave && ' and your unpaid time off reserve'}.</p>
      )}
      {overspend > 0 && (
        <p className="mt-3 text-sm text-canvas-text">
          Your monthly commitments exceed your take-home pay by {money(overspend)}.
          {coveredByBonus && ` Estimated bonus and commission take-home (${money(bonusMonthly)}/mo on average) covers the difference.`}
          {!coveredByBonus && bonusMonthly > 0 && ` Even with estimated bonus and commission take-home, you're short ${money(overspendAfterBonus)}/mo.`}
        </p>
      )}
    </Panel>
  )
}

export const SpendingPanel = ({ journeyData }) => {
  const { items, blocks, total, breakdownSum } = buildSpending(journeyData)
  const statedExpenses = Number(journeyData.monthlyExpenses) || 0
  const expensesAreItemised = journeyData.needsExpenseHelp === true
  // Off by more than a dollar is a real difference, not rounding.
  const itemisationGap = !expensesAreItemised && breakdownSum > 0 && Math.abs(breakdownSum - statedExpenses) > 1

  return (
    <Panel
      title="Where your money goes"
      step="Monthly spending"
      description={items.length > 0 ? `${money(total)} a month, including debt minimums.` : `${money(statedExpenses)} a month in expenses.`}
    >

      {items.length > 0 && (
        <div className="mt-5">
          <SegmentedBar blocks={blocks} total={total} />
        </div>
      )}

      <ul className="mt-5">
        {items.map((item) => (
          <li
            key={item.key}
            className="flex items-center gap-3 border-b border-chrome-border py-3 last:border-0"
          >
            <span
              aria-hidden="true"
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ background: item.color }}
            />
            <span className="min-w-0 flex-1 wrap-anywhere text-sm font-semibold text-canvas-text">{item.label}</span>
            <span className="flex shrink-0 items-center gap-2 text-sm tabular-nums">
              <span className="font-bold text-canvas-heading">{money(item.amount)}</span>
              <span className="w-9 text-right text-canvas-muted">{share(item.amount, total)}</span>
            </span>
          </li>
        ))}
      </ul>

      {itemisationGap && (
        <p className="mt-4 border-t border-chrome-border pt-4 text-sm text-canvas-muted">
          These categories add up to {money(breakdownSum)}, but the total you gave is{' '}
          {money(statedExpenses)} &mdash; your total is what the budget above uses.
        </p>
      )}
    </Panel>
  )
}

export const DebtPanel = ({ journeyData }) => {
  const debts = journeyData.debts || []
  const totalDebtBalance = debts.reduce((sum, debt) => sum + (debt.balance || 0), 0)
  const debtMinPayments = getDebtMinPayments(journeyData)

  return (
    <Panel title="What you owe" step="Debt">
      {debts.length > 0 ? (
        <>
          <p className="mt-0.5 text-sm text-canvas-muted">
            {money(totalDebtBalance)} across {debts.length} {debts.length === 1 ? 'debt' : 'debts'} &mdash;{' '}
            {money(debtMinPayments)} a month in minimums, counted in your money out.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-chrome-border text-left text-xs uppercase tracking-wide text-canvas-muted">
                  <th scope="col" className="pb-2 font-semibold">Debt</th>
                  <th scope="col" className="pb-2 text-right font-semibold">Rate</th>
                  <th scope="col" className="pb-2 text-right font-semibold">Balance</th>
                  <th scope="col" className="pb-2 text-right font-semibold">Minimum</th>
                </tr>
              </thead>
              <tbody>
                {debts.map((debt, index) => (
                  <tr key={`${debt.name}-${index}`} className="border-b border-chrome-border last:border-0">
                    <td className="py-2.5 font-semibold text-canvas-text">{debt.name || 'Debt'}</td>
                    <td className="py-2.5 text-right tabular-nums text-canvas-text">
                      {debt.apr ? `${debt.apr}%` : '—'}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-canvas-heading">{money(debt.balance || 0)}</td>
                    <td className="py-2.5 text-right tabular-nums text-canvas-text">{money(debt.minPayment || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-canvas-muted">{journeyData.hasDebt === false ? 'No outstanding debt.' : 'No debts recorded yet.'}</p>
      )}
    </Panel>
  )
}

export const IncomePanel = ({ journeyData, paycheckPlan, onOpenPaycheckPlan }) => {
  const cashflow = getMoneyFlow(journeyData)
  const {
    deductions,
    netBeforeRetirement,
    estimatedSide,
    provisional,
    paychecksPerMonth,
  } = cashflow
  const withheld = cashflow.taxesWithheld
  const takeHome = getPayAfterTaxSetAside(cashflow, paycheckPlan?.allocations)
  const includesEstimate = provisional && (withheld || !paycheckPlan || paycheckPlan.allocations.tax === Math.round(cashflow.tax * 100))
  const perMonth = getPaychecksPerMonth(journeyData)
  const [perPaycheck, setPerPaycheck] = useState(false)

  return (
    <div className="plan-surface">
      <PlanCardHeading title={paycheckPlan ? 'Your confirmed paycheck plan' : "From your pay to what's left"} step="Income" />
      {journeyData.paycheckPlan && !paycheckPlan && (
        <p className="mt-2 text-sm text-canvas-muted">Your budget or goals changed. Review your Paycheck Plan to see an updated split.</p>
      )}
      {(paychecksPerMonth > 1 || includesEstimate) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-canvas-muted">{includesEstimate && 'Includes estimated figures'}</p>
          {paychecksPerMonth > 1 && <PeriodToggle perPaycheck={perPaycheck} onChange={setPerPaycheck} showAverage={Boolean(paycheckPlan)} />}
        </div>
      )}

      {/* Gross down to what's actually free, in the order it leaves. Four
          figures on a flat list left the relationship between them for the
          reader to work out; stacked as subtractions, the arithmetic is
          the explanation. The 401(k) sits above take-home and the Roth IRA
          below it, because that is literally where each one happens. */}
      <div className="mt-3">
        <MoneyFlow journeyData={journeyData} perPaycheck={perPaycheck} paycheckPlan={paycheckPlan} />
      </div>

      {perPaycheck && (
        <p className="mt-3 text-xs text-canvas-muted">
          Average per paycheck, based on {Math.round(paychecksPerMonth * 12)} paychecks a year. Individual paychecks and bills may vary.
        </p>
      )}

      <button type="button" onClick={onOpenPaycheckPlan} className="plan-action mt-4 w-full sm:w-auto">
        {paycheckPlan ? 'Edit my Paycheck Plan' : 'Open Paycheck Plan'}
      </button>

      {/* The honest limits of the estimate, stated where the estimate is,
          not in a footnote nobody reads. */}
      {includesEstimate && (
        <p className="mt-4 border-t border-chrome-border pt-3 text-xs leading-relaxed text-canvas-muted">
          {netBeforeRetirement !== null
            ? 'You entered pay after taxes and before retirement contributions. Your budget uses the estimated take-home after any workplace contributions you’ve entered.'
            : estimatedSide === 'net'
            ? (withheld
                ? `Your take-home is our arithmetic, not a figure off a payslip. It accounts for tax${
                    deductions > 0 ? ' and your 401(k)' : ''
                  }, but not health insurance, an HSA, or anything else your employer takes out \u2014 so the real number is probably a little lower.`
                : 'Your tax set-aside is estimated from your income and tax inputs.')
            : `Your pay before tax is worked back from your take-home by adding tax${
                deductions > 0 ? ' and your 401(k) contribution' : ''
              } on. Anything else that comes out of your pay would make it higher still.`}{' '}
          {withheld ? 'Use Update pay and bonus to enter the figure from your payslip.' : 'Review your inputs under Update pay and bonus.'}
        </p>
      )}

      <details className="mt-4 border-t border-chrome-border">
        <summary className="cursor-pointer rounded-md px-2 py-3 text-sm text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading">
          Pay schedule and annual totals
        </summary>
        <dl className="px-2">
          {journeyData.payFrequency && (
            <FactRow
              label="Paid"
              value={PAY_FREQUENCY_LABELS[journeyData.payFrequency] || journeyData.payFrequency}
              caption={perMonth > 1 ? `About ${perMonth} paychecks a month` : undefined}
            />
          )}
          <FactRow label={withheld ? 'Regular annual take-home' : 'Regular annual pay after tax set-aside'} value={money(takeHome * 12)} />
          {cashflow.bonus.gross > 0 && <>
            <FactRow label="Annual bonus & commission" value={money(cashflow.bonus.gross)} caption="Before deductions" />
            <FactRow label="Estimated taxes on extra pay" value={money(cashflow.bonus.tax)} />
            {cashflow.bonus.contribution > 0 && <FactRow label="401(k) from extra pay" value={money(cashflow.bonus.contribution)} />}
            <FactRow label="Estimated extra take-home" value={money(cashflow.bonus.net)} caption="Separate from your regular paycheck plan." />
          </>}
        </dl>
      </details>
    </div>
  )
}
