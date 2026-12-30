import { monthlyExtraCents } from '@/utils/budgetExtras'
import { getDebtMinPayments, getTotalExpenses, getMoneyFlow } from '@/utils/budgetMath'
import { formatCents } from '@/utils/paycheckPlan'
import { getGoalTimeline } from '@/utils/accountSetup'
import { goalTargetSummary } from '@/utils/goalAccount'
import { getCombinedSavingsRate, getContributionSummary, formatRetirementRate } from '@/utils/retirementMath'

const money = n => n === '' || n == null || !Number.isFinite(Number(n)) ? '—' : formatCents(Math.round(Number(n) * 100))
const jobNames = { 'employed-company': 'Employed', 'self-employed': 'Self-employed', unemployed: 'Not working' }

function figures(id, step, data, flow, score, retirementKnown) {
  const expenses = getTotalExpenses(data)
  const goal = data.investingGoals?.[0]
  const emergency = Number(data.emergencyFundGoal) || 0
  const saved = Number(data.emergencyFundCurrentAmount) || 0
  const cash = flow.status === 'unknown' ? '—' : formatCents(Math.abs(flow.availableCents))
  const regular = [['Monthly spending', money(data.monthlyExpenses)], ['Debt minimums', data.hasDebt == null ? '—' : money(getDebtMinPayments(data))]]
  const occasional = monthlyExtraCents(data.occasionalExpenses)
  const budget = occasional ? [...regular, ['Occasional expenses', formatCents(occasional)]] : regular
  const other = flow.extraIncomeCents ? [['Other regular income', formatCents(flow.extraIncomeCents)]] : []
  const leave = flow.leave ? [['Unpaid time off', formatCents(flow.leave.monthlyCents)]] : []
  const remaining = flow.status === 'shortfall' ? 'Monthly shortfall' : 'Available each month'
  if (step === 'Work and age') {
    return ['Your starting point', 'Your budget', [
      ['Work', jobNames[data.employment] || '—'],
      ...(data.employment === 'employed-company' ? [['Workplace plan', data.hasEmployer401k == null ? '—' : data.hasEmployer401k ? 'Offered' : 'No or unsure']] : []),
      ['Age range', data.age || '—'],
    ], 'Next, we’ll compare your regular expenses with what you take home.']
  }
  if (step === 'Monthly spending' || step === 'Debt') {
    return ['Monthly commitments', money(expenses + occasional / 100), budget, 'Count each bill once. We’ll subtract these regular costs from your take-home pay.']
  }
  if (step === 'Income') {
    const pay = getMoneyFlow(data)
    const entered = data.netMonthlyIncome !== '' || data.grossMonthlyIncome !== ''
    return [pay.estimatedSide === 'net' ? 'Estimated monthly take-home' : 'Monthly take-home', entered ? money(pay.net + pay.extraIncomeCents / 100) : '—', [
      [pay.estimatedSide === 'gross' ? 'Est. gross pay' : 'Gross pay', entered ? money(pay.gross) : '—'],
      [pay.taxesWithheld ? 'Tax & payroll deductions' : 'Tax set-aside', entered ? money(pay.gross - pay.net) : '—'],
      ...(pay.extraIncomeCents ? [['Other regular income', formatCents(pay.extraIncomeCents)]] : []),
      ['Expenses and debt', money(expenses)],
      ...(occasional ? [['Occasional expenses', formatCents(occasional)]] : []),
      ...(pay.leave ? [['Unpaid time off', formatCents(pay.leave.monthlyCents)]] : []),
      [pay.leave ? 'After expenses and reserve' : 'After expenses', entered ? money(pay.leftover) : '—'],
    ], 'We compare regular pay with recurring expenses. Bonuses and commissions are separate.', pay.bonus]
  }
  if (id === 'budget') {
    return ['Starting financial score', score.score + ' / 100', [
      ['Milestones reached', score.reached + ' of ' + score.checkpoints.length],
      ['Monthly take-home', flow.hasIncome ? money(flow.net) : '—'], ...other, ...budget, ...leave,
    ], 'Your score reflects the milestones you’ve reached so far. It updates as you fill in your plan.']
  }
  if (id === 'emergencyFund') {
    if (step === 'Where you bank') return ['One month of expenses', money(expenses), regular, 'We’ll use your bank type to tailor the steps for moving money.']
    const picking = step === 'Your goal'
    return [picking ? 'Your savings target' : 'Still to save', emergency ? money(picking ? emergency : Math.max(0, emergency - saved)) : '—',
      picking ? [['Monthly expenses', money(expenses)], ['Months covered', expenses && emergency ? Number((emergency / expenses).toFixed(1)) : '—']]
        : [['Savings goal', money(emergency)], ['Set aside', money(saved)]],
      'Keep this money separate from everyday spending so it’s there when you need it.']
  }
  if (id === 'retirement') {
    if (step === 'Retirement savings') {
      return ['Already saved', data.retirementBalanceCents == null ? '—' : formatCents(data.retirementBalanceCents),
        [], 'This is your total balance today. Next, we’ll look at what you’re adding to it.']
    }
    const pay = getMoneyFlow(data)
    const match = getContributionSummary(data)
    const known = retirementKnown || (step === '401(k) details' && data.userContribution !== '')
      || (!data.hasEmployer401k && (data.contributesToOtherRetirementAccount === false || (data.contributesToOtherRetirementAccount && data.otherRetirementAccountPercent !== '')))
    return ['Retirement savings rate', known && !match.needsMatchPay ? formatRetirementRate(getCombinedSavingsRate(data).combinedTotal) : '—',
      [['Monthly gross pay', flow.hasIncome ? money(pay.gross) : '—'],
        ...(data.hasEmployer401k ? [['401(k) per month', known && flow.hasIncome ? money(pay.deductions) : '—']] : []),
        ...(match.annualLimitCents ? [
          ['Yearly match limit', formatCents(match.annualLimitCents)],
          ['Est. yearly match', match.annualMatchCents == null ? '—' : formatCents(match.annualMatchCents)],
        ] : []),
        ['Roth IRA per month', data.contributesToOtherRetirementAccount == null || !flow.hasIncome ? '—' : money(pay.iraMonthly)],
        ['Already saved', data.retirementBalanceCents == null ? '—' : formatCents(data.retirementBalanceCents)]],
      data.hasEmployer401k ? 'Your rate includes regular contributions and any employer match.' : 'Your savings rate compares regular retirement contributions with your income before taxes.',
      data.hasEmployer401k && (step === '401(k) details' || step === 'Summary') ? pay.bonus : null]
  }
  if (id === 'investing' && goal?.name) {
    const timeline = getGoalTimeline(goal)
    const { label, value, explanation } = goalTargetSummary(goal)
    return [label, value,
      [['Goal', goal.name], ['Already saved', formatCents(timeline.savedCents)], ['Left to save', timeline.remainingCents == null ? '—' : formatCents(timeline.remainingCents)], [remaining, cash]],
      null, null, explanation]
  }
  return [remaining, cash, [['Monthly take-home', flow.hasIncome ? money(flow.net) : '—'], ...other, ...budget, ...leave, ['Roth IRA', money(flow.iraMonthly)]],
    flow.status === 'unknown' ? 'We need your pay and spending to calculate what’s available.' : 'This is what’s left after spending, debt payments, reserves and current Roth IRA contributions.']
}

export function MonthlyBudgetSummary({ flow }) {
  const known = flow.hasDebtInfo && flow.status !== 'unknown'
  const gap = flow.status === 'shortfall'
  const title = !known ? 'Your monthly budget' : gap ? 'Monthly gap' : 'Left each month'
  const rows = [
    ['Take-home pay', flow.hasIncome ? money(flow.net) : '—'],
    ...(flow.extraIncomeCents ? [['Other regular income', formatCents(flow.extraIncomeCents)]] : []),
    ...(flow.occasionalCents ? [['Occasional expenses', formatCents(-flow.occasionalCents)]] : []),
    ['Regular expenses', flow.hasSpending ? money(-flow.expenses || 0) : '—'],
    ['Debt minimums', flow.hasDebtInfo ? money(-flow.debtMinPayments || 0) : '—'],
  ]
  if (flow.leave) rows.push(['Unpaid time off', formatCents(-flow.leave.monthlyCents)])
  if (flow.iraMonthly > 0) rows.push(['Roth IRA from checking', money(-flow.iraMonthly)])
  return <aside className="guide-numbers" aria-label={title}>
    <p>{title}</p>
    <div className="guide-figure">{known ? formatCents(Math.abs(flow.availableCents)) : 'Incomplete'}</div>
    <dl>{rows.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{amount}</dd></div>)}</dl>
    <p>{!known ? 'Add the missing amounts to see how much your regular pay covers.'
      : flow.occasionalCents ? 'We’ve included a monthly amount for occasional costs. Update Monthly spending to change it.'
      : flow.leave ? 'This includes your planned reserve for unpaid time off. Update your pay to change it.'
      : gap ? 'This is how much more goes out than comes in each month.'
        : 'Your regular costs use all of your take-home pay.'}</p>
  </aside>
}

export default function GuidedSummary({ id, step, data, flow, score, retirementKnown }) {
  if (id === 'budget' && step === 'Summary' && (flow.status !== 'surplus' || !flow.hasDebtInfo)) {
    return <MonthlyBudgetSummary flow={flow} />
  }
  const [label, value, rows, tip, bonus, explanation] = figures(id, step, data, flow, score, retirementKnown)
  return (
    <aside className="guide-numbers" aria-label="Your numbers">
      <p>{label}</p>
      <div className="guide-figure" aria-live="polite">{value}</div>
      {explanation && <p className="-mt-2 mb-5 text-[15px] leading-relaxed text-white/90">{explanation}</p>}
      {rows.length > 0 && <dl>
        {rows.map(([key, amount]) => (
          <div key={key}><dt>{key}</dt><dd>{amount}</dd></div>
        ))}
      </dl>}
      {bonus?.gross > 0 && <>
        <h3 className="mt-5 mb-2 font-semibold text-white">Annual bonus &amp; commission</h3>
        <dl>
          <div><dt>Before tax</dt><dd>{money(bonus.gross)}</dd></div>
          {data.hasEmployer401k && <div>
            <dt>401(k) from extra pay</dt>
            <dd>{!data.bonus401kMode ? '—' : data.bonus401kMode === 'unsure' ? 'Unknown' : money(bonus.contribution)}</dd>
          </div>}
          <div><dt>Estimated taxes</dt><dd>{money(bonus.tax)}</dd></div>
          <div><dt>Estimated take-home</dt><dd>{money(bonus.net)}</dd></div>
        </dl>
      </>}
      {tip && <p>{tip}</p>}
    </aside>
  )
}
