import { monthlyExtraCents } from '@/utils/budgetExtras'
import { calendarMonth, goalMonths, isGoalMonth } from '@/utils/accountSetup'
import { estimateBonusTax, estimateGrossMonthly, estimateNetMonthly } from '@/utils/taxEstimate'

// Shared by BudgetDashboard.jsx and the Income step's leftover preview so
// "how much is left over" is computed the same way everywhere — minimum debt payments count as money going out,
// same as rent or groceries, even though they're collected on their own
// step (see Debt.jsx) rather than typed into the expense breakdown.

// Shared with Income.jsx (converting a per-paycheck amount to a monthly
// one) and Retirement's dollar/percent inputs (the reverse, converting a
// monthly figure back to a per-paycheck one — 401(k) elections are set per
// paycheck, not monthly).
export const PAYCHECKS_PER_MONTH = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  semimonthly: 2,
  monthly: 1,
  irregular: 1,
}

export const getPaychecksPerMonth = (journeyData) =>
  PAYCHECKS_PER_MONTH[journeyData.payFrequency] || 1

// Irregular pay is entered as a monthly amount.
export const getPaychecksPerYear = ({ payFrequency }) =>
  ({ weekly: 52, biweekly: 26, semimonthly: 24 })[payFrequency] || 12

export const getEnteredMonthlyPay = (journeyData) => {
  const amount = Number(journeyData.incomeEntryAmount) || 0
  return Math.round(journeyData.incomeEntryMode === 'salary' ? amount / 12 : amount * getPaychecksPerMonth(journeyData))
}

// Whether their paycheck already has taxes taken out — drives whether
// monthlyIncome (after-tax) or netIncomeSelfEmployed (their own estimate,
// after applying the % they said they set aside) is the real take-home
// figure. Falls back to the old employment-based guess for journeys saved
// before this was its own explicit question.
export const hasTaxesWithheld = (journeyData) =>
  journeyData.taxesWithheld ?? journeyData.employment !== 'self-employed'

// --- Payroll deductions ----------------------------------------------
// What comes out of a paycheck besides tax. Only payroll items belong
// here: a Roth IRA or brokerage contribution is paid out of money that
// has already landed in an account, so it spends leftover rather than
// reducing take-home. Putting one of those here would double-count it.
//
// The 401(k) percentage is collected in the Retirement section, which runs
// after Income — that's the whole reason the income figures are derived
// live rather than frozen at entry (see getIncomeFigures).
//
// Deliberately reads the raw fields rather than importing retirementMath,
// which imports this file. Same guard it applies: these fields only mean
// anything when there's actually a 401(k) behind them.
export const getPayrollDeductions = (journeyData) => {
  const contributionPercent = journeyData.hasEmployer401k === true
    ? Number(journeyData.userContribution) || 0
    : 0
  // Roth money is taken after tax, so it costs the full amount; traditional
  // is taken before income tax, so part of its cost is a smaller tax bill.
  const isRoth = journeyData.contributingRothIn401k === true
  return {
    contributionPercent,
    isRoth,
    preTaxRate: isRoth ? 0 : contributionPercent,
    postTaxRate: isRoth ? contributionPercent : 0,
    hasDeductions: contributionPercent > 0,
  }
}

export const getTaxEstimateOptions = (journeyData) => {
  const { preTaxRate, postTaxRate } = getPayrollDeductions(journeyData)
  return {
    stateCode: journeyData.taxStateCode,
    selfEmployed: !hasTaxesWithheld(journeyData),
    preTaxRate,
    postTaxRate,
  }
}

// The one place the two income figures are settled, so every page agrees.
//
// Only one of them was ever given — the Income step asks for whichever
// one the person knows (see utils/taxEstimate.js). The other is worked out
// here, on every read, from the figure they gave *plus whatever the
// journey has learned since*. That's what makes the estimate improve as
// someone answers more: it isn't a number frozen when they typed it in.
//
// Which figure moves depends on which one was given, and the asymmetry
// matters:
//   gave take-home — that's a real number off a real paycheck, already
//     net of tax, 401(k), insurance, everything. It never moves. What
//     improves is the gross worked back from it, which was understated
//     while we were only adding tax back.
//   gave salary — then take-home is the estimate, and it drops as
//     deductions come to light. It was running high before.
// Pass { contributionPercent, isRoth } to preview a different deduction.
export const getIncomeFigures = (journeyData, overrides = null) => {
  const deductions = overrides
    ? {
        contributionPercent: Number(overrides.contributionPercent) || 0,
        isRoth: overrides.isRoth === true,
        preTaxRate: overrides.isRoth === true ? 0 : Number(overrides.contributionPercent) || 0,
        postTaxRate: overrides.isRoth === true ? Number(overrides.contributionPercent) || 0 : 0,
        hasDeductions: (Number(overrides.contributionPercent) || 0) > 0,
      }
    : getPayrollDeductions(journeyData)
  const options = {
    ...getTaxEstimateOptions(journeyData),
    preTaxRate: deductions.preTaxRate,
    postTaxRate: deductions.postTaxRate,
  }
  const estimatedSide = journeyData.incomeEstimatedSide || null

  const storedNet = Number(journeyData.netMonthlyIncome) || 0
  const storedGross = Number(journeyData.grossMonthlyIncome) || 0
  const netBeforeRetirement = journeyData.incomeEntryBasis === 'net' && journeyData.incomeRetirementTreatment === 'excluded'
    ? getEnteredMonthlyPay(journeyData)
    : null

  let net = storedNet
  let gross = storedGross

  if (netBeforeRetirement !== null) {
    const withoutRetirement = { ...options, preTaxRate: 0, postTaxRate: 0 }
    if (estimatedSide === 'gross') gross = estimateGrossMonthly(netBeforeRetirement, withoutRetirement)
    // Apply the modeled change in payroll to the amount the user gave us.
    // This preserves other paycheck deductions and accounts for pretax tax savings.
    const payrollCost = estimateNetMonthly(gross, withoutRetirement) - estimateNetMonthly(gross, options)
    net = Math.max(0, netBeforeRetirement - payrollCost)
  } else if (estimatedSide === 'net' && storedGross > 0) {
    net = estimateNetMonthly(storedGross, options)
  } else if (estimatedSide === 'gross' && storedNet > 0) {
    gross = estimateGrossMonthly(storedNet, options)
  }

  // Journeys saved before one figure was asked for and the other derived.
  // `monthlyIncome` meant take-home on the withheld path and gross on the
  // self-employed one — the ambiguity this all replaced.
  if (netBeforeRetirement === null && !net && journeyData.netMonthlyIncome !== 0 && !(estimatedSide === 'net' && storedGross > 0)) {
    net = hasTaxesWithheld(journeyData)
      ? Number(journeyData.monthlyIncome) || 0
      : Number(journeyData.netIncomeSelfEmployed) || 0
  }
  if (!gross && journeyData.grossMonthlyIncome !== 0) gross = Number(journeyData.monthlyIncome) || net

  return {
    net,
    gross,
    netBeforeRetirement,
    // What the estimate reckons is being taken out, split the way a pay
    // stub splits it.
    tax: Math.max(0, gross - net - (gross * ((deductions.preTaxRate + deductions.postTaxRate) / 100))),
    deductions: Math.round(gross * ((deductions.preTaxRate + deductions.postTaxRate) / 100)),
    estimatedSide,
    ...deductions,
    // True while one of the two is still being worked out — so a page
    // can say the figure isn't final rather than presenting it as fact.
    provisional: estimatedSide !== null || (netBeforeRetirement !== null && deductions.hasDeductions),
  }
}

// Take-home: what the budget is built on.
export const getMonthlyIncome = (journeyData) => getIncomeFigures(journeyData).net

// Recurring contributions use regular pay before taxes and payroll deductions.
export const getGrossMonthlyIncome = (journeyData) => getIncomeFigures(journeyData).gross

// Use an original gross salary or paycheck when available. Annualizing the
// budget's rounded monthly pay can move a contribution across a limit.
export function annualBasePay(data) {
  const entered = Number(data.incomeEntryAmount)
  if (data.incomeEntryBasis === 'gross' && entered > 0) {
    const periods = data.incomeEntryMode === 'salary' ? 1 : getPaychecksPerYear(data)
    return entered * periods
  }
  return Math.round(getGrossMonthlyIncome(data) * 12)
}

// Annual income checks include irregular pay even though contributions exclude it.
export function annualGrossPay(data) {
  const bonus = data.hasBonusIncome === true ? Number(data.annualBonusAmount) || 0 : 0
  return annualBasePay(data) + bonus
}

// A fixed dollar election stays fixed when income changes. Recompute
// its displayed percentage against the updated pay.
export function getRothRate(data) {
  if (data.rothIraPerPaycheckCents == null) return Number(data.otherRetirementAccountPercent) || 0
  const gross = annualBasePay(data)
  if (!gross) return 0
  return Math.round(data.rothIraPerPaycheckCents * getPaychecksPerYear(data) * 10 / gross) / 10
}

// Every field Income.jsx's taxesWithheld branch writes — cleared together
// whenever employment changes, so a stale "taxes withheld: yes" from an
// old "employed at a company" answer can't keep being treated as current
// after switching to self-employed (or back). Forces the Budget & Income
// section back to incomplete until it's actually redone, rather than
// silently carrying forward an answer that may no longer be true. Called
// from WorkAndAge.jsx, the one place employment can change.
//
// Returns the fields rather than writing them: every updateJourneyData
// call is its own database write, so clearing these one at a time cost 17
// non-atomic round trips — a tab closed midway through persisted a journey
// where employment had changed but the income answers it invalidated had
// not. The caller merges this into the single write for the whole answer.
export const clearedIncomeFields = () => ({
  unpaidLeave: null,
  hasBonusIncome: null,
  annualBonusAmount: '',
  incomeEntryMode: '',
  incomeEntryBasis: '',
  incomeEntryAmount: '',
  incomeRetirementTreatment: null,
  taxStateCode: '',
  netMonthlyIncome: '',
  incomeEstimatedSide: null,
  payFrequency: '',
  paycheckAmount: '',
  monthlyIncome: '',
  taxesWithheld: null,
  estimatedTaxPercentage: '',
  estimatedTaxDollarAmount: '',
  netIncomeSelfEmployed: '',
  grossMonthlyIncome: '',
  grossIncomeEntryMode: '',
  grossIncomeEntryAmount: '',
})

export const getDebtMinPayments = (journeyData) =>
  (journeyData.debts || []).reduce((sum, d) => sum + (Number(d.minPayment) || 0), 0)

// Keep irregular pay separate from recurring payroll, IRA and match math.
// Rates are applied to current gross amounts so edits update both previews.
export function getBonusFigures(data) {
  const gross = data.hasBonusIncome === true ? Math.max(0, Number(data.annualBonusAmount) || 0) : 0
  const mode = gross && data.hasEmployer401k === true ? data.bonus401kMode : null
  const rate = mode === 'same' ? data.userContribution : mode === 'custom' ? data.bonus401kPercent : 0
  const percent = Math.max(0, Math.min(100, Number(rate) || 0))
  const contribution = Math.round(gross * percent) / 100
  const pretax = data.contributingRothIn401k === true ? 0 : contribution
  const tax = gross ? Math.round(estimateBonusTax(annualBasePay(data), gross, pretax, getTaxEstimateOptions(data)) * 100) / 100 : 0
  const net = Math.max(0, Math.round((gross - tax - contribution) * 100) / 100)
  return { gross, percent, contribution, tax, net }
}

// "Expenses" as typed in on the Expenses step, plus minimum debt payments.
// Number(), not `|| 0`: monthlyExpenses arrives from a text input and is
// stored as a string on the "I know my total" path, so `'3200' + 0` was
// giving the string '32000' — a ten-times-too-big emergency-fund goal for
// everyone who typed their own figure, and a wildly negative leftover.
// Every other reader of the field already coerced; this one and Income's
// local copy did not.
export const getTotalExpenses = (journeyData) =>
  (Number(journeyData.monthlyExpenses) || 0) + getDebtMinPayments(journeyData)

// Budget the missing take-home as a separate reserve. Regular pay, payroll
// deductions and the cost of a month of emergency coverage stay unchanged.
export function canPlanUnpaidLeave(data) {
  return data.employment === 'employed-company' && hasTaxesWithheld(data)
    && ['monthly', 'semimonthly', 'weekly', 'biweekly'].includes(data.payFrequency)
}

export function getLeaveReserve(data, net, today = calendarMonth()) {
  const leave = data.unpaidLeave
  if (!canPlanUnpaidLeave(data) || !leave?.days || !(net > 0)) return null
  const { days, workdays = 5, by, start } = leave
  const annualDays = workdays * 52
  if (!Number.isInteger(workdays) || workdays < 1 || workdays > 7
    || !Number.isInteger(days) || days < 1 || days > annualDays) return null

  // A dated break is a one-time plan. Keep its original pace on later
  // visits rather than assuming a missed deposit and increasing the amount.
  let months = 12
  if (by) {
    if (!isGoalMonth(by) || !isGoalMonth(start) || today >= by) return null
    months = goalMonths({ timeframe: by }, start)
    if (!months || months > 12) return null
  }
  const targetCents = Math.round(net * 1200 * days / annualDays)
  if (!Number.isSafeInteger(targetCents) || targetCents <= 0) return null
  return { days, targetCents, monthlyCents: Math.ceil(targetCents / months), by: by || null }
}

export const getLeftover = journeyData => getMoneyFlow(journeyData).leftover

// Retirement saving that comes out of take-home rather than out of payroll.
// A Roth IRA is funded from an account the money has already landed in, so
// unlike a 401(k) it doesn't reduce take-home — it spends what's left of
// it. Keeping the two apart is what stops the same dollars being counted
// twice (see getPayrollDeductions, which deliberately excludes this).
export const getRetirementFromTakeHome = (journeyData) => {
  if (journeyData.contributesToOtherRetirementAccount !== true) return 0
  if (journeyData.rothIraPerPaycheckCents != null) {
    return Math.round(journeyData.rothIraPerPaycheckCents * getPaychecksPerYear(journeyData) / 1200)
  }
  const percent = Number(journeyData.otherRetirementAccountPercent) || 0
  if (!(percent > 0)) return 0
  return Math.round(getGrossMonthlyIncome(journeyData) * (percent / 100))
}

// What's actually unspoken for: left over after living costs *and* after
// the retirement saving already being paid out of it. This is the figure
// that answers "what could I put into a brokerage account", and the one
// affordability should be judged against — money already going into a
// Roth IRA can't also fund a bigger 401(k) contribution.
export const getFreeToInvest = (journeyData) =>
  getLeftover(journeyData) - getRetirementFromTakeHome(journeyData)

// Every step between gross pay and the money that is genuinely free, in
// the order a payslip and then a budget takes them. Shared by the Budget
// page and the dashboard so both tell the same story.
export const getMoneyFlow = (journeyData) => {
  const figures = getIncomeFigures(journeyData)
  const expenses = Number(journeyData.monthlyExpenses) || 0
  const debtMinPayments = getDebtMinPayments(journeyData)
  const iraMonthly = getRetirementFromTakeHome(journeyData)
  const bonus = getBonusFigures(journeyData)
  const bonusMonthly = bonus.net / 12
  const leave = getLeaveReserve(journeyData, figures.net)
  const extraIncomeCents = monthlyExtraCents(journeyData.additionalIncome)
  const occasionalCents = monthlyExtraCents(journeyData.occasionalExpenses)
  const leftover = (Math.round(figures.net * 100) + extraIncomeCents - Math.round(expenses * 100)
    - Math.round(debtMinPayments * 100) - occasionalCents - (leave?.monthlyCents ?? 0)) / 100
  // Bonus and commission only enter the picture once regular pay alone
  // falls short of costs — never piled on top of a leftover that's
  // already positive, so a windfall can't make a surplus look bigger than
  // it is. `leftover` and `freeToInvest` stay bonus-free throughout: those
  // size what someone can commit to investing, which should run on pay
  // that repeats. `leftoverWithBonus` is the honest answer to "are my
  // costs actually covered" — the one that matters most to someone who
  // relies on commission or a bonus to make ends meet.
  const leftoverWithBonus = leftover < 0 ? leftover + bonusMonthly : leftover
  const coveredByBonus = leftover < 0 && leftoverWithBonus >= 0
  return {
    ...figures,
    leave,
    extraIncomeCents,
    occasionalCents,
    taxesWithheld: hasTaxesWithheld(journeyData),
    expenses,
    debtMinPayments,
    iraMonthly,
    iraPercent: getRothRate(journeyData),
    bonus,
    bonusMonthly,
    leftover,
    leftoverWithBonus,
    coveredByBonus,
    freeToInvest: leftover - iraMonthly,
    paychecksPerMonth: getPaychecksPerMonth(journeyData),
  }
}

export const getBudgetCashflow = (journeyData, budget) => {
  const flow = getMoneyFlow(journeyData)
  // Both halves guarded: a section state built by hand (a caller that only
  // needed its answers, a test fixture) carries no reviewSteps, and the
  // half-optional chain threw on it rather than reading as "nothing to
  // review". Same falsy answer either way for a real section state.
  const needsReview = (name) => budget?.reviewSteps?.some((step) => step.name === name)
  const hasIncome = !needsReview('Income') && (flow.extraIncomeCents > 0 || flow.net > 0 || flow.gross > 0 || journeyData.netMonthlyIncome === 0)
  const hasSpending = !needsReview('Monthly spending') && journeyData.monthlyExpenses != null && journeyData.monthlyExpenses !== ''
  const hasDebtInfo = !needsReview('Debt') && (journeyData.hasDebt === false || (journeyData.hasDebt === true && journeyData.debts?.length > 0))
  const availableCents = Math.round(flow.leftover * 100) - Math.round(flow.iraMonthly * 100)
  const known = hasIncome && hasSpending && Number.isSafeInteger(availableCents)
  const status = !known ? 'unknown' : availableCents < 0 ? 'shortfall' : availableCents === 0 ? 'balanced' : 'surplus'
  return { ...flow, status, availableCents, hasIncome, hasSpending, hasDebtInfo }
}

// --- "These numbers moved" -------------------------------------------
// Because the two income figures are now derived live (see
// getIncomeFigures), answering a question in a *later* section can change
// a number shown on the Budget page. That's the point — the estimate
// should improve — but a figure that quietly changes behind someone's back
// is worse than one that was never refined. So the figures are snapshotted
// whenever the person has seen them, and the Budget page says what moved
// and why until they acknowledge it.
//
// Deliberately keyed on the *inputs* that come from outside this section,
// not on the figures themselves: editing expenses here moves leftover too,
// and nobody needs telling about a change they just made. New payroll
// deductions, when there are any, join the comparison here.
export const getIncomeFiguresSnapshot = (journeyData) => {
  const { net, gross, contributionPercent, isRoth, leftover, freeToInvest, iraPercent, leave, extraIncomeCents, occasionalCents } =
    getMoneyFlow(journeyData)
  return { net, gross, leftover, freeToInvest, contributionPercent, isRoth, iraPercent, extraIncomeCents, occasionalCents, leaveCents: leave?.monthlyCents ?? 0 }
}

export const getIncomeChangeNotice = (journeyData) => {
  const seen = journeyData.budgetFiguresSeen
  // No snapshot means they haven't been shown a figure to be surprised by.
  if (!seen || !(Number(seen.net) > 0 || Number(seen.gross) > 0)) return null

  const flow = getMoneyFlow(journeyData)
  if (!flow.net && !flow.gross && journeyData.netMonthlyIncome !== 0) return null
  const seenPercent = Number(seen.contributionPercent) || 0
  const seenRoth = seen.isRoth === true
  const seenIraPercent = Number(seen.iraPercent) || 0

  const payrollChanged = flow.contributionPercent !== seenPercent || flow.isRoth !== seenRoth
  // A fixed-dollar IRA change can leave the rounded percentage unchanged.
  // Older snapshots may lack an available balance. Never invent a $0 baseline.
  const previousIra = Number.isFinite(seen.leftover) && Number.isFinite(seen.freeToInvest)
    ? Math.round(seen.leftover - seen.freeToInvest) : null
  const iraChanged = previousIra == null ? flow.iraPercent !== seenIraPercent : previousIra !== flow.iraMonthly
  if (!payrollChanged && !iraChanged) return null

  const previousNet = Number.isFinite(seen.net) ? seen.net : null
  const previousGross = Number.isFinite(seen.gross) ? seen.gross : null
  const previousFree = Number.isFinite(seen.freeToInvest) ? seen.freeToInvest : null
  const netDelta = previousNet == null ? 0 : flow.net - previousNet
  const grossDelta = previousGross == null ? 0 : flow.gross - previousGross
  const freeDelta = previousFree == null ? 0 : flow.freeToInvest - previousFree
  const payMoved = payrollChanged && (Math.abs(netDelta) >= 1 || Math.abs(grossDelta) >= 1)
  if (!payMoved && !(iraChanged && Math.abs(freeDelta) >= 1)) return null

  // Use the same monthly rounding as getIncomeFigures. Include any cost
  // edits since the last snapshot so the available balance reconciles.
  const previousPayroll = previousGross == null ? null : Math.round(previousGross * (seenPercent / 100))
  const previousCosts = previousNet != null && Number.isFinite(seen.leftover) ? previousNet - seen.leftover + ((seen.extraIncomeCents ?? 0) - (seen.occasionalCents ?? 0) - (seen.leaveCents ?? 0)) / 100 : null
  const changes = [
    { label: 'Gross pay', before: previousGross, now: flow.gross },
    { label: '401(k) from pay', before: previousPayroll, now: flow.deductions },
    { label: 'Take-home pay', before: previousNet, now: flow.net },
    { label: 'Expenses and debt minimums', before: previousCosts, now: flow.expenses + flow.debtMinPayments },
    { label: 'Other regular income', before: (seen.extraIncomeCents ?? 0) / 100, now: flow.extraIncomeCents / 100 },
    { label: 'Occasional expenses', before: (seen.occasionalCents ?? 0) / 100, now: flow.occasionalCents / 100 },
    { label: 'Unpaid time off', before: (seen.leaveCents ?? 0) / 100, now: (flow.leave?.monthlyCents ?? 0) / 100 },
    { label: 'Roth IRA', before: previousIra, now: flow.iraMonthly },
    { label: 'After expenses and Roth IRA', before: previousFree, now: flow.freeToInvest },
  ].filter(({ before, now }) => before != null && Math.abs(now - before) >= 1)

  return {
    // A Roth IRA is paid out of take-home, so it never moves the pay
    // figures — only what's free at the end. A 401(k) is taken by payroll,
    // so it moves whichever pay figure was the derived one. Two different
    // things happened, and saying so is the only way the numbers make sense.
    changes,
    iraChanged,
    cause: payMoved ? 'payroll' : 'ira',
    movedFigure: Math.abs(netDelta) >= 1 ? 'net' : 'gross',
    netBeforeRetirement: flow.netBeforeRetirement,
    previousNet,
    net: flow.net,
    netDelta,
    previousGross,
    gross: flow.gross,
    grossDelta,
    previousLeftover: Number(seen.leftover) || 0,
    leftover: flow.leftover,
    previousFreeToInvest: previousFree,
    freeToInvest: flow.freeToInvest,
    freeDelta,
    contributionPercent: flow.contributionPercent,
    previousContributionPercent: seenPercent,
    contributionDollars: flow.deductions,
    isRoth: flow.isRoth,
    iraPercent: flow.iraPercent,
    previousIraPercent: seenIraPercent,
    iraMonthly: flow.iraMonthly,
  }
}
