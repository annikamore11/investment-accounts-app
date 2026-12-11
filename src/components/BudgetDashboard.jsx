'use client'

import { Check, TriangleAlert } from 'lucide-react'
import {
  getAnnualBonusMonthlyEquivalent,
  getDebtMinPayments,
  getGrossMonthlyIncome,
  getLeftover,
  getMonthlyIncome,
  getPaychecksPerMonth,
  getTotalExpenses,
  hasTaxesWithheld,
} from '@/utils/budgetMath'
import { EditableMoney } from './InlineFields'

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
const CATEGORIES = {
  rent: { label: 'Housing', color: 'var(--color-chart-housing)', group: 'rent' },
  transportation: { label: 'Transportation', color: 'var(--color-chart-transport)', group: 'transportation' },
  food: { label: 'Food', color: 'var(--color-chart-food)', group: 'food' },
  debt: { label: 'Debt minimums', color: 'var(--color-chart-debt)', group: 'debt' },
  utilities: { label: 'Utilities & bills', color: 'var(--color-chart-rest)', group: 'rest' },
  insurance: { label: 'Insurance', color: 'var(--color-chart-rest)', group: 'rest' },
  other: { label: 'Other', color: 'var(--color-chart-rest)', group: 'rest' },
}

// Block order is fixed, so the bar reads the same way every month.
const GROUP_ORDER = [
  { id: 'rent', label: 'Housing', color: 'var(--color-chart-housing)' },
  { id: 'transportation', label: 'Transportation', color: 'var(--color-chart-transport)' },
  { id: 'food', label: 'Food', color: 'var(--color-chart-food)' },
  { id: 'debt', label: 'Debt minimums', color: 'var(--color-chart-debt)' },
  { id: 'rest', label: 'Everything else', color: 'var(--color-chart-rest)' },
]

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
    <div className="w-24 shrink-0 text-sm font-semibold text-primary-700">{label}</div>
    <div className="order-last h-4 w-full min-w-0 flex-1 overflow-hidden rounded-[4px] bg-chart-track sm:order-none sm:w-auto">
      <div className="flex h-full gap-[2px]">{children}</div>
    </div>
    <div
      className={`shrink-0 text-right text-sm tabular-nums ${
        emphasis ? 'font-bold text-primary-900' : 'font-semibold text-primary-800'
      }`}
    >
      {amount}
    </div>
  </div>
)

const FactRow = ({ label, value, caption }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-primary-100 py-3 last:border-0">
    <div>
      <div className="text-sm font-semibold text-primary-800">{label}</div>
      {caption && <div className="text-xs text-primary-500">{caption}</div>}
    </div>
    <div className="shrink-0 text-right text-base font-bold tabular-nums text-primary-900">{value}</div>
  </div>
)

const buildSpending = (journeyData) => {
  const debtMinPayments = getDebtMinPayments(journeyData)
  const items = Object.entries(journeyData.expenseBreakdown || {})
    .filter(([, amount]) => Number(amount) > 0)
    .map(([key, amount]) => ({
      key,
      // A stored answer, so this row can be edited where it sits. The
      // debt row below deliberately has no editKey — it's the sum of the
      // debts, which are edited as debts, not as an expense line.
      editKey: key,
      label: CATEGORIES[key]?.label || key,
      color: CATEGORIES[key]?.color || 'var(--color-chart-rest)',
      group: CATEGORIES[key]?.group || 'rest',
      amount: Number(amount),
    }))
  if (debtMinPayments > 0) {
    items.push({ key: 'debt', ...CATEGORIES.debt, amount: debtMinPayments })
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
      .filter((item) => item.editKey)
      .reduce((sum, item) => sum + item.amount, 0),
    debtMinPayments,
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

export const CashflowPanel = ({ journeyData, incomeField, onUpdate }) => {
  const income = getMonthlyIncome(journeyData)
  const outgoings = getTotalExpenses(journeyData)
  const leftover = getLeftover(journeyData)
  const debtMinPayments = getDebtMinPayments(journeyData)
  const inTheRed = leftover < 0
  const savingsRate = income > 0 ? Math.round((leftover / income) * 100) : 0

  // One scale for both rows, so a longer "money out" bar genuinely means
  // more money going out than coming in rather than a rescaled track.
  const scale = Math.max(income, outgoings, 1)
  const coveredByIncome = Math.min(outgoings, income)
  const overspend = Math.max(0, outgoings - income)
  // When they built their total out of categories, the total is the sum of
  // them — so it's edited on the category rows below, not here, and
  // offering an edit on the total would just be a lie about what it is.
  const expensesAreItemised = journeyData.needsExpenseHelp === true

  return (
    <>
      <div className="card mb-4">
        {/* Status is stated in words with an icon, never by colour alone —
            and the bars below deliberately don't encode it, so the
            saving/overspending distinction never rests on hue. */}
        <div
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
            inTheRed ? 'bg-rust-50 text-rust-800' : 'bg-accent-green-50 text-accent-green-800'
          }`}
        >
          {inTheRed ? (
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
          )}
          {inTheRed ? 'Spending more than you earn' : 'You have money to save'}
        </div>

        {/* The one hero figure on this page. */}
        <div className="mt-4 text-5xl font-bold leading-none text-primary-900 md:text-6xl">
          {money(Math.abs(leftover))}
        </div>
        <p className="mt-2 text-sm text-primary-700 md:text-base">
          {inTheRed
            ? 'short every month, after expenses and minimum debt payments'
            : `left over every month, after expenses and minimum debt payments${
                income > 0 ? ` — ${savingsRate}% of your take-home pay` : ''
              }`}
        </p>
        {!inTheRed && leftover > 0 && (
          <p className="mt-1 text-sm text-primary-500">
            Keep that up and it&apos;s {money(leftover * 12)} over a year.
          </p>
        )}

        <div className="mt-6 space-y-3 border-t border-primary-100 pt-5">
          <MeterRow
            label="Money in"
            amount={
              <EditableMoney
                value={income}
                label="monthly take-home income"
                onSave={(value) => onUpdate(incomeField, value)}
                valueClassName="tabular-nums"
              />
            }
          >
            <Bar percent={(income / scale) * 100} color="var(--color-chart-in)" />
          </MeterRow>
          <MeterRow label="Money out" amount={money(outgoings)} emphasis={inTheRed}>
            <Bar
              percent={(coveredByIncome / scale) * 100}
              color="var(--color-chart-out)"
              rounded={overspend <= 0}
            />
            {overspend > 0 && <Bar percent={(overspend / scale) * 100} color="var(--color-chart-over)" />}
          </MeterRow>
        </div>

        <p className="mt-4 text-sm text-primary-600">
          Money out is{' '}
          {expensesAreItemised ? (
            <span className="font-semibold text-primary-800 tabular-nums">
              {money(journeyData.monthlyExpenses || 0)}
            </span>
          ) : (
            <EditableMoney
              value={journeyData.monthlyExpenses || 0}
              label="total monthly expenses"
              onSave={(value) => onUpdate('monthlyExpenses', value)}
              valueClassName="font-semibold text-primary-800 tabular-nums"
            />
          )}{' '}
          of expenses
          {debtMinPayments > 0 && (
            <>
              {' '}plus{' '}
              <span className="font-semibold text-primary-800 tabular-nums">{money(debtMinPayments)}</span> of
              minimum debt payments
            </>
          )}
          {expensesAreItemised ? ' — edit it by category below.' : '.'}
        </p>

        {inTheRed && (
          <p className="mt-4 text-sm text-primary-700">
            The darker end of that second bar is the {money(overspend)} a month you don&apos;t have &mdash;
            it has to come from savings or credit. Closing that gap comes before everything else on your path.
          </p>
        )}
      </div>
    </>
  )
}

export const SpendingPanel = ({ journeyData, onUpdate }) => {
  const { items, blocks, total, breakdownSum, debtMinPayments } = buildSpending(journeyData)
  const debts = journeyData.debts || []
  const totalDebtBalance = debts.reduce((sum, debt) => sum + (debt.balance || 0), 0)
  const statedExpenses = Number(journeyData.monthlyExpenses) || 0
  const expensesAreItemised = journeyData.needsExpenseHelp === true
  // Off by more than a dollar is a real difference, not rounding.
  const itemisationGap = !expensesAreItemised && breakdownSum > 0 && Math.abs(breakdownSum - statedExpenses) > 1

  // One write, so the stored categories and the total they add up to can't
  // disagree: when the total was built from these categories it has to
  // move with them. When they typed their own total instead, it stays
  // authoritative and the categories are only the itemisation of it.
  const saveCategory = (key) => (value) => {
    const breakdown = { ...(journeyData.expenseBreakdown || {}) }
    if (value > 0) breakdown[key] = value
    else delete breakdown[key]

    const fields = { expenseBreakdown: breakdown }
    if (expensesAreItemised) {
      fields.monthlyExpenses = Object.values(breakdown).reduce((sum, amount) => sum + (Number(amount) || 0), 0)
    }
    onUpdate(fields)
  }

  if (items.length === 0) {
    return (
      <div className="card">
        <h2 className="font-bold text-primary-900">Where your money goes</h2>
        <p className="mt-1 text-sm text-primary-700">
          Your {money(statedExpenses)} of expenses isn&apos;t split into categories yet &mdash; itemise it in Set
          Up and this fills in with where it goes.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="card mb-4">
        <h2 className="font-bold text-primary-900">Where your money goes</h2>
        <p className="mt-0.5 text-sm text-primary-600">
          {money(total)} a month, largest first &mdash; click any figure to change it.
        </p>

        <div className="mt-5">
          <SegmentedBar blocks={blocks} total={total} />
        </div>

        <ul className="mt-5">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex items-center gap-3 border-b border-primary-100 py-3 last:border-0"
            >
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ background: item.color }}
              />
              <span className="min-w-0 flex-1 text-sm font-semibold text-primary-800">{item.label}</span>
              <span className="flex shrink-0 items-center gap-2 text-sm tabular-nums">
                {item.editKey ? (
                  <EditableMoney
                    value={item.amount}
                    label={`${item.label} spending`}
                    onSave={saveCategory(item.editKey)}
                    valueClassName="font-bold text-primary-900"
                  />
                ) : (
                  <span className="font-bold text-primary-900">{money(item.amount)}</span>
                )}
                <span className="w-9 text-right text-primary-500">{share(item.amount, total)}</span>
              </span>
            </li>
          ))}
        </ul>

        {itemisationGap && (
          <p className="mt-4 border-t border-primary-100 pt-4 text-sm text-primary-600">
            These categories add up to {money(breakdownSum - debtMinPayments)}, but the total you gave is{' '}
            {money(statedExpenses)} &mdash; your total is what the budget above uses.{' '}
            <EditableMoney
              value={statedExpenses}
              label="total monthly expenses"
              onSave={(value) => onUpdate('monthlyExpenses', value)}
              valueClassName="font-semibold text-primary-800 tabular-nums"
            />{' '}
            is that total, if you&apos;d rather change it.
          </p>
        )}
      </div>

      {debts.length > 0 && (
        <div className="card">
          <h2 className="font-bold text-primary-900">What you owe</h2>
          <p className="mt-0.5 text-sm text-primary-600">
            {money(totalDebtBalance)} across {debts.length} {debts.length === 1 ? 'debt' : 'debts'} &mdash;{' '}
            {money(debtMinPayments)} a month in minimums, counted in your money out.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-primary-200 text-left text-xs uppercase tracking-wide text-primary-500">
                  <th scope="col" className="pb-2 font-semibold">Debt</th>
                  <th scope="col" className="pb-2 text-right font-semibold">Rate</th>
                  <th scope="col" className="pb-2 text-right font-semibold">Balance</th>
                  <th scope="col" className="pb-2 text-right font-semibold">Minimum</th>
                </tr>
              </thead>
              <tbody>
                {debts.map((debt, index) => (
                  <tr key={`${debt.name}-${index}`} className="border-b border-primary-100 last:border-0">
                    <td className="py-2.5 font-semibold text-primary-800">{debt.name || 'Debt'}</td>
                    <td className="py-2.5 text-right tabular-nums text-primary-700">
                      {debt.apr ? `${debt.apr}%` : '—'}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-primary-900">{money(debt.balance || 0)}</td>
                    <td className="py-2.5 text-right tabular-nums text-primary-700">{money(debt.minPayment || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}

export const IncomePanel = ({ journeyData, incomeField, onUpdate }) => {
  const takeHome = getMonthlyIncome(journeyData)
  const withheld = hasTaxesWithheld(journeyData)
  const perMonth = getPaychecksPerMonth(journeyData)
  const bonusMonthly = getAnnualBonusMonthlyEquivalent(journeyData)
  const grossWithBonus = getGrossMonthlyIncome(journeyData)
  // Which field actually holds gross: the withheld path asks for it
  // outright, while the self-employed path's monthlyIncome IS gross (their
  // take-home is netIncomeSelfEmployed). So the two never collide.
  const grossField = withheld ? 'grossMonthlyIncome' : 'monthlyIncome'
  const baseGross = Number(journeyData[grossField]) || (withheld ? takeHome : 0)
  const taxPercentage = Number(journeyData.estimatedTaxPercentage) || 0

  // Self-employed take-home is gross minus the tax they set aside, so
  // changing either one has to carry the other two with it — otherwise
  // this page would show a gross and a take-home that can't both be true.
  const saveGross = (value) => {
    if (withheld) return onUpdate(grossField, value)
    const setAside = taxPercentage > 0 ? Math.round((value * taxPercentage) / 100) : Number(journeyData.estimatedTaxDollarAmount) || 0
    onUpdate({
      monthlyIncome: value,
      estimatedTaxDollarAmount: setAside,
      netIncomeSelfEmployed: Math.max(0, value - setAside),
    })
  }

  const saveTaxSetAside = (value) =>
    onUpdate({
      estimatedTaxDollarAmount: value,
      estimatedTaxPercentage: baseGross > 0 ? Math.round((value / baseGross) * 100) : '',
      netIncomeSelfEmployed: Math.max(0, baseGross - value),
    })

  const editable = (value, label, onSave) => (
    <EditableMoney value={value} label={label} onSave={onSave} valueClassName="tabular-nums" />
  )

  return (
    <div className="card">
      <h2 className="font-bold text-primary-900">Your income</h2>
      <p className="mt-0.5 text-sm text-primary-600">
        {withheld
          ? 'Your employer takes taxes out before you’re paid.'
          : 'You set your own taxes aside, so take-home is what’s left after that.'}{' '}
        Click any figure to change it.
      </p>

      <div className="mt-4">
        <FactRow
          label="Take-home each month"
          value={
            withheld
              ? editable(takeHome, 'monthly take-home income', (value) => onUpdate(incomeField, value))
              : money(takeHome)
          }
          caption={
            withheld
              ? 'What the budget is built on'
              : 'What the budget is built on — your gross less the tax you set aside'
          }
        />
        <FactRow
          label="Gross pay each month"
          value={editable(baseGross, 'gross monthly pay', saveGross)}
          caption={
            bonusMonthly > 0
              ? `Before tax — with your bonus averaged in, ${money(grossWithBonus)} a month`
              : 'Before tax — what retirement percentages are set against'
          }
        />
        {journeyData.payFrequency && (
          <FactRow
            label="Paid"
            value={PAY_FREQUENCY_LABELS[journeyData.payFrequency] || journeyData.payFrequency}
            caption={perMonth > 1 ? `About ${perMonth} paychecks a month` : undefined}
          />
        )}
        {!withheld && (
          <FactRow
            label="Set aside for taxes"
            value={editable(
              Number(journeyData.estimatedTaxDollarAmount) || 0,
              'monthly amount set aside for taxes',
              saveTaxSetAside,
            )}
            caption={taxPercentage ? `${taxPercentage}% of gross` : 'Each month, out of gross'}
          />
        )}
        {journeyData.hasBonusIncome === true && (
          <FactRow
            label="Annual bonus"
            value={editable(
              Number(journeyData.annualBonusAmount) || 0,
              'annual bonus',
              (value) => onUpdate('annualBonusAmount', value),
            )}
            caption="A windfall, so it's kept out of the monthly budget — it only counts toward gross"
          />
        )}
        <FactRow label="Take-home over a year" value={money(takeHome * 12)} />
      </div>
    </div>
  )
}
