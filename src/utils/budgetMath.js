// Shared by BudgetDashboard.jsx and the Income step's leftover preview so
// "how much is left over" is computed the same way everywhere — minimum debt payments count as money going out,
// same as rent or groceries, even though they're collected on their own
// step (see Debt.jsx) rather than typed into the expense breakdown.

// Shared with Income.jsx (converting a per-paycheck amount to a monthly
// one) and Retirement's dollar/percent inputs (the reverse, converting a
// monthly figure back to a per-paycheck one — 401(k) elections are set per
// paycheck, not monthly).
export const PAYCHECKS_PER_MONTH = {
  weekly: 4.33,
  biweekly: 2.17,
  semimonthly: 2,
  monthly: 1,
  irregular: 1,
}

export const getPaychecksPerMonth = (journeyData) =>
  PAYCHECKS_PER_MONTH[journeyData.payFrequency] || 1

// Whether their paycheck already has taxes taken out — drives whether
// monthlyIncome (after-tax) or netIncomeSelfEmployed (their own estimate,
// after applying the % they said they set aside) is the real take-home
// figure. Falls back to the old employment-based guess for journeys saved
// before this was its own explicit question.
export const hasTaxesWithheld = (journeyData) =>
  journeyData.taxesWithheld ?? journeyData.employment !== 'self-employed'

export const getMonthlyIncome = (journeyData) =>
  hasTaxesWithheld(journeyData)
    ? journeyData.monthlyIncome || 0
    : journeyData.netIncomeSelfEmployed || 0

// A bonus is a windfall, not steady pay — it deliberately doesn't touch
// getMonthlyIncome/getLeftover (the budget figures should reflect what's
// reliably there every month, not a number inflated by money that shows up
// once a year). It only counts toward gross, below, since 401(k)/Roth IRA
// contribution percentages are set against total annual comp, not just
// base salary.
export const getAnnualBonusMonthlyEquivalent = (journeyData) =>
  journeyData.hasBonusIncome === true ? (Number(journeyData.annualBonusAmount) || 0) / 12 : 0

// Gross (pre-tax) monthly income — what a 401(k)/Roth IRA contribution
// percentage is actually set against, unlike getMonthlyIncome above (which
// is deliberately take-home, for budgeting). Both paths in Income.jsx
// collect this as a real number now, not an estimate: the self-employed
// path already collects true gross directly (monthlyIncome, before their
// self-estimated tax % is subtracted into netIncomeSelfEmployed) — reuse
// it. The taxes-withheld path asks for gross directly too (grossMonthlyIncome,
// via a salary-or-paycheck entry) — falls back to take-home pay when that
// wasn't answered (old saved data), which understates gross but is still
// better than treating the question as unanswerable.
export const getGrossMonthlyIncome = (journeyData) => {
  const base = !hasTaxesWithheld(journeyData)
    ? journeyData.monthlyIncome || 0
    : journeyData.grossMonthlyIncome || journeyData.monthlyIncome || 0
  return base + getAnnualBonusMonthlyEquivalent(journeyData)
}

// Every field Income.jsx's taxesWithheld branch writes — cleared together
// whenever employment changes, so a stale "taxes withheld: yes" from an
// old "employed at a company" answer can't keep being treated as current
// after switching to self-employed (or back). Forces the Budget & Income
// section back to incomplete until it's actually redone, rather than
// silently carrying forward an answer that may no longer be true. Called
// from About/Employment.jsx, the one place employment can change.
export const clearIncomeFields = (updateJourneyData) => {
  updateJourneyData('payFrequency', '')
  updateJourneyData('paycheckAmount', '')
  updateJourneyData('monthlyIncome', '')
  updateJourneyData('taxesWithheld', null)
  updateJourneyData('estimatedTaxPercentage', '')
  updateJourneyData('estimatedTaxDollarAmount', '')
  updateJourneyData('netIncomeSelfEmployed', '')
  updateJourneyData('grossMonthlyIncome', '')
  updateJourneyData('grossIncomeEntryMode', '')
  updateJourneyData('grossIncomeEntryAmount', '')
}

export const getDebtMinPayments = (journeyData) =>
  (journeyData.debts || []).reduce((sum, d) => sum + (d.minPayment || 0), 0)

// "Expenses" as typed in on the Expenses step, plus minimum debt payments.
export const getTotalExpenses = (journeyData) =>
  (journeyData.monthlyExpenses || 0) + getDebtMinPayments(journeyData)

export const getLeftover = (journeyData) =>
  getMonthlyIncome(journeyData) - getTotalExpenses(journeyData)
