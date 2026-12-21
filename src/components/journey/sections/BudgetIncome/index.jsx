import WorkAndAge from './WorkAndAge'
import MonthlyExpensesEstimate from './MonthlyExpensesEstimate'
import Income from './Income'
import Debt from './Debt'

// The keystone section — see utils/sectionFlow.js. Four questions, and
// the only gate in the product: the emergency-fund goal is sized from
// monthly expenses, retirement percentages are set against gross pay, and
// the investing tier is computed from what's left over, so none of those
// three sections can ask anything real until these four are answered.
//
// "Work and age" was three separate screens in the old About You section
// (employment, employer 401(k), age) — none of them needs looking up and
// all three only exist to shape later questions, so they're one screen
// now and About You is gone. No "Summary" step either: the full
// income/expense picture lives on the Budget topic page, as a live read of
// whatever's on file rather than a snapshot of the answers just given.
export const budgetConfig = {
  id: 'budget',
  title: 'Budget & Income',
  multipleSteps: true,

  getSteps: () => [
    { name: 'Work and age', updateLabel: 'Update work details', Component: WorkAndAge, isAnswered: (d) => !!d.employment && !!d.age },
    {
      name: 'Monthly spending',
      updateLabel: 'Update spending',
      Component: MonthlyExpensesEstimate,
      isAnswered: (d) => d.needsExpenseHelp !== null && d.monthlyExpenses !== '' && d.monthlyExpenses !== undefined,
    },
    {
      name: 'Debt',
      updateLabel: 'Update debts',
      Component: Debt,
      isAnswered: (d) => d.hasDebt !== null && d.hasDebt !== undefined,
      skippable: true,
      skipNote: 'Skip for now and your plan won’t include debt payments.',
    },
    {
      name: 'Income',
      updateLabel: 'Update pay and bonus',
      Component: Income,
      isAnswered: (d) => (d.netMonthlyIncome === 0 || !!(d.netMonthlyIncome || d.monthlyIncome || d.netIncomeSelfEmployed)) && d.hasBonusIncome !== null,
      skippable: true,
      skipNote: 'Add your pay later to see what’s left each month.',
    },
  ],
}
