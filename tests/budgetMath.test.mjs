// budgetMath decides which pay figure is the person's own and which one the
// app worked out, and every number on the Budget page and the dashboard
// comes from it. The invariants worth pinning are: the derived side is
// derived from the given one (never the reverse), the money flow adds up
// at every row, and the "these figures moved" notice fires on a real move
// and stays quiet otherwise.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  annualGrossPay,
  getBonusFigures,
  getIncomeFigures,
  getMonthlyIncome,
  getGrossMonthlyIncome,
  getMoneyFlow,
  getLeftover,
  getFreeToInvest,
  getPayrollDeductions,
  getPaychecksPerMonth,
  getEnteredMonthlyPay,
  getDebtMinPayments,
  getTotalExpenses,
  hasTaxesWithheld,
  getIncomeChangeNotice,
  getIncomeFiguresSnapshot,
  clearedIncomeFields,
} from '@/utils/budgetMath'

// Someone who gave us a salary: gross is theirs, take-home is derived.
const salaryGiven = {
  employment: 'employed-company',
  taxesWithheld: true,
  taxStateCode: 'CA',
  payFrequency: 'biweekly',
  incomeEntryMode: 'salary',
  incomeEntryBasis: 'gross',
  incomeEntryAmount: 73020,
  grossMonthlyIncome: 6085,
  netMonthlyIncome: '',
  incomeEstimatedSide: 'net',
  monthlyExpenses: 3200,
  debts: [{ name: 'Car loan', minPayment: 250, apr: 6.2, balance: 12000 }],
  hasEmployer401k: true,
}

// Someone who read their take-home off a payslip: that figure never moves.
const takeHomeGiven = {
  ...salaryGiven,
  incomeEntryBasis: 'net',
  grossMonthlyIncome: '',
  netMonthlyIncome: 4773,
  incomeEstimatedSide: 'gross',
}

const with401k = (data, percent, isRoth = false) => ({
  ...data,
  hasEmployer401k: true,
  userContribution: percent,
  contributingRothIn401k: isRoth,
})

const withRothIra = (data, percent) => ({
  ...data,
  contributesToOtherRetirementAccount: true,
  otherRetirementAccountPercent: percent,
})

test('the figure the person gave is never the one that moves', () => {
  // Salary given: gross is fixed, take-home falls as deductions appear.
  const before = getIncomeFigures(salaryGiven)
  const after = getIncomeFigures(with401k(salaryGiven, 5))
  assert.equal(after.gross, before.gross, 'gross moved, but they gave us gross')
  assert.ok(after.net < before.net, 'take-home should fall once a 401(k) is known')

  // Take-home given: take-home is fixed, gross rises as deductions appear.
  const netBefore = getIncomeFigures(takeHomeGiven)
  const netAfter = getIncomeFigures(with401k(takeHomeGiven, 5))
  assert.equal(netAfter.net, netBefore.net, 'take-home moved, but they gave us take-home')
  assert.ok(netAfter.gross > netBefore.gross, 'gross should rise once a 401(k) is known')
})

test('a Roth 401(k) costs more take-home than a traditional one at the same percent', () => {
  const traditional = getIncomeFigures(with401k(salaryGiven, 5, false))
  const roth = getIncomeFigures(with401k(salaryGiven, 5, true))
  const plain = getIncomeFigures(salaryGiven)
  const contribution = Math.round(plain.gross * 0.05)

  assert.equal(traditional.gross, roth.gross, 'the percent is of the same gross either way')
  assert.ok(roth.net < traditional.net)

  // Roth comes out of money already taxed, so it costs the whole
  // contribution and nothing more.
  assert.equal(plain.net - roth.net, contribution)
  // Traditional comes out first, so part of its cost is tax not withheld.
  assert.ok(plain.net - traditional.net < contribution)
  // And the gap between the two IS that tax relief.
  assert.equal(traditional.net - roth.net, contribution - (plain.net - traditional.net))

  assert.ok(roth.isRoth)
  assert.ok(!traditional.isRoth)
  assert.equal(roth.deductions, contribution, 'both put the same amount in')
  assert.equal(traditional.deductions, contribution)
})

test('a 401(k) only counts when there is a 401(k) behind it', () => {
  const orphaned = { ...salaryGiven, hasEmployer401k: false, userContribution: 10 }
  assert.equal(getPayrollDeductions(orphaned).contributionPercent, 0)
  assert.equal(getIncomeFigures(orphaned).net, getIncomeFigures(salaryGiven).net)

  const unanswered = { ...salaryGiven, hasEmployer401k: null, userContribution: 10 }
  assert.equal(getPayrollDeductions(unanswered).contributionPercent, 0)
})

test('overrides answer "what would this cost" without anything being saved', () => {
  const asSaved = getIncomeFigures(salaryGiven)
  const asTyped = getIncomeFigures(salaryGiven, { contributionPercent: 5, isRoth: false })
  assert.equal(asTyped.contributionPercent, 5)
  assert.ok(asTyped.net < asSaved.net)
  // Nothing was written: asking again without overrides gives the old answer.
  assert.equal(getIncomeFigures(salaryGiven).net, asSaved.net)
  // And an override matches actually saving the same answer.
  assert.equal(asTyped.net, getIncomeFigures(with401k(salaryGiven, 5)).net)
})

test('the money flow adds up at every row', () => {
  const data = withRothIra(with401k(salaryGiven, 5), 5)
  const f = getMoneyFlow(data)

  // gross - 401(k) - tax = take-home
  assert.equal(f.gross - f.deductions - Math.round(f.tax), f.net)
  // take-home - expenses - debt = left over
  assert.equal(f.net - f.expenses - f.debtMinPayments, f.leftover)
  // left over - Roth IRA = free to invest
  assert.equal(f.leftover - f.iraMonthly, f.freeToInvest)
  // and the exported helpers agree with the flow
  assert.equal(getLeftover(data), f.leftover)
  assert.equal(getFreeToInvest(data), f.freeToInvest)
  assert.equal(getMonthlyIncome(data), f.net)
})

test('a Roth IRA spends what is left, it does not reduce take-home', () => {
  const without = getMoneyFlow(with401k(salaryGiven, 5))
  const with_ = getMoneyFlow(withRothIra(with401k(salaryGiven, 5), 5))
  assert.equal(with_.net, without.net, 'a Roth IRA must not move take-home')
  assert.equal(with_.leftover, without.leftover, 'a Roth IRA must not move leftover')
  assert.ok(with_.freeToInvest < without.freeToInvest, 'it should reduce what is free')
  assert.equal(without.freeToInvest - with_.freeToInvest, with_.iraMonthly)
})

test('a Roth IRA only counts when they said they contribute to one', () => {
  const declined = { ...salaryGiven, contributesToOtherRetirementAccount: false, otherRetirementAccountPercent: 5 }
  assert.equal(getMoneyFlow(declined).iraMonthly, 0)
  const unanswered = { ...salaryGiven, contributesToOtherRetirementAccount: null, otherRetirementAccountPercent: 5 }
  assert.equal(getMoneyFlow(unanswered).iraMonthly, 0)
})

test('a bonus raises annual income and is tracked on cash flow, but never resizes retirement contributions or a surplus', () => {
  for (const income of [salaryGiven, takeHomeGiven]) {
    const base = with401k(withRothIra(income, 5), 6)
    const bonus = { ...base, hasBonusIncome: true, annualBonusAmount: 12000 }
    assert.equal(annualGrossPay(bonus), annualGrossPay(base) + 12000)
    assert.equal(getGrossMonthlyIncome(bonus), getGrossMonthlyIncome(base))
    assert.equal(getMonthlyIncome(bonus), getMonthlyIncome(base))
    assert.equal(getLeftover(bonus), getLeftover(base))
    const baseFlow = getMoneyFlow(base)
    const bonusFlow = getMoneyFlow(bonus)
    // The bonus is tracked...
    assert.equal(bonusFlow.bonus.gross, 12000)
    assert.equal(bonusFlow.bonusMonthly, 663.5)
    assert.equal(baseFlow.bonusMonthly, 0)
    // ...but every figure that sizes an ongoing contribution or investable
    // surplus is untouched — these two are already a surplus, so the
    // bonus has nothing to cover and leftoverWithBonus matches leftover.
    assert.equal(bonusFlow.leftover, baseFlow.leftover)
    assert.equal(bonusFlow.freeToInvest, baseFlow.freeToInvest)
    assert.equal(bonusFlow.leftoverWithBonus, baseFlow.leftover)
    assert.equal(bonusFlow.coveredByBonus, false)
  }
})

test('bonus 401(k) elections follow regular pay only when requested and preserve payroll tax', () => {
  const data = { ...salaryGiven, taxStateCode: 'TX', hasBonusIncome: true, annualBonusAmount: 10000, userContribution: 5 }
  assert.deepEqual(getBonusFigures(data), { gross: 10000, percent: 0, contribution: 0, tax: 2965, net: 7035 })
  const same = { ...data, bonus401kMode: 'same' }
  assert.deepEqual(getBonusFigures(same), { gross: 10000, percent: 5, contribution: 500, tax: 2855, net: 6645 })
  assert.equal(getBonusFigures({ ...same, userContribution: 7 }).contribution, 700)
  const custom = { ...data, bonus401kMode: 'custom', bonus401kPercent: 10 }
  assert.deepEqual(getBonusFigures(custom), { gross: 10000, percent: 10, contribution: 1000, tax: 2745, net: 6255 })
  assert.equal(getMoneyFlow(custom).net, getMoneyFlow(data).net)
  assert.equal(getBonusFigures({ ...custom, contributingRothIn401k: true }).net, 6035)
  assert.equal(getBonusFigures({ ...custom, userContribution: 0 }).contribution, 1000)
  assert.equal(getBonusFigures({ ...custom, hasEmployer401k: false }).contribution, 0)
  assert.equal(getBonusFigures({ ...custom, hasBonusIncome: false }).net, 0)
  assert.equal(getBonusFigures({ ...custom, bonus401kMode: 'none' }).net, 7035)
  assert.equal(getBonusFigures({ ...custom, bonus401kMode: 'unsure' }).net, 7035)
})

test('extra pay uses remaining payroll thresholds or incremental self-employment tax', () => {
  const data = { ...salaryGiven, taxStateCode: 'TX', hasBonusIncome: true, annualBonusAmount: 10000 }
  assert.equal(getBonusFigures({ ...data, incomeEntryAmount: 180000 }).tax, 2200 + 279 + 145)
  assert.equal(getBonusFigures({ ...data, incomeEntryAmount: 195000 }).tax, 2200 + 145 + 45)
  const independent = { ...data, taxesWithheld: false, hasEmployer401k: false, incomeEntryAmount: 0, grossMonthlyIncome: 0 }
  assert.equal(getBonusFigures(independent).tax, 1530)
})

test('a bonus or commission covers costs that regular pay alone falls short of, without inflating an existing surplus', () => {
  const short = { ...salaryGiven, monthlyExpenses: String(getMonthlyIncome(salaryGiven) + 500) }
  const baseFlow = getMoneyFlow(short)
  assert.ok(baseFlow.leftover < 0, 'fixture must actually be short before the bonus')
  const shortfall = Math.abs(baseFlow.leftover)

  // Enough to fully cover the shortfall.
  const coveredBySmallBonus = getMoneyFlow({ ...short, hasBonusIncome: true, annualBonusAmount: 12 * (shortfall + 500) })
  assert.equal(coveredBySmallBonus.leftover, baseFlow.leftover)
  assert.equal(coveredBySmallBonus.leftoverWithBonus, baseFlow.leftover + coveredBySmallBonus.bonus.net / 12)
  assert.ok(coveredBySmallBonus.leftoverWithBonus >= 0)
  assert.equal(coveredBySmallBonus.coveredByBonus, true)

  // Not enough to cover it — narrows the shortfall but doesn't erase it,
  // and never flips to "covered".
  const partialBonus = getMoneyFlow({ ...short, hasBonusIncome: true, annualBonusAmount: 12 * shortfall })
  assert.equal(partialBonus.leftoverWithBonus, baseFlow.leftover + partialBonus.bonus.net / 12)
  assert.ok(partialBonus.leftoverWithBonus < 0)
  assert.equal(partialBonus.coveredByBonus, false)

  // A surplus never grows just because there's also a bonus.
  const surplus = with401k(withRothIra(salaryGiven, 5), 6)
  const surplusWithBonus = getMoneyFlow({ ...surplus, hasBonusIncome: true, annualBonusAmount: 12000 })
  assert.ok(surplusWithBonus.leftover >= 0)
  assert.equal(surplusWithBonus.leftoverWithBonus, surplusWithBonus.leftover)
  assert.equal(surplusWithBonus.coveredByBonus, false)
})

test('pay frequency converts a paycheck into a month', () => {
  assert.equal(getPaychecksPerMonth({ payFrequency: 'biweekly' }), 26 / 12)
  assert.equal(getPaychecksPerMonth({ payFrequency: 'weekly' }), 52 / 12)
  assert.equal(getPaychecksPerMonth({ payFrequency: 'monthly' }), 1)
  // Unknown or unanswered means "treat it as monthly", not NaN.
  assert.equal(getPaychecksPerMonth({}), 1)
  assert.equal(getPaychecksPerMonth({ payFrequency: 'fortnightly' }), 1)

  assert.equal(getEnteredMonthlyPay({ incomeEntryMode: 'salary', incomeEntryAmount: 73020 }), 6085)
  assert.equal(
    getEnteredMonthlyPay({ incomeEntryMode: 'paycheck', incomeEntryAmount: 2804, payFrequency: 'biweekly' }),
    Math.round(2804 * 26 / 12),
  )
})

test('expenses count minimum debt payments as money going out', () => {
  assert.equal(getDebtMinPayments(salaryGiven), 250)
  assert.equal(getDebtMinPayments({}), 0)
  assert.equal(getDebtMinPayments({ debts: [{ minPayment: 100 }, { minPayment: 50 }, {}] }), 150)
  assert.equal(getTotalExpenses(salaryGiven), 3450)
})

test('self-employment is read from the explicit answer, falling back to employment', () => {
  assert.ok(hasTaxesWithheld({ taxesWithheld: true, employment: 'self-employed' }), 'the explicit answer wins')
  assert.ok(!hasTaxesWithheld({ taxesWithheld: false, employment: 'employed-company' }))
  // Journeys saved before the question existed.
  assert.ok(!hasTaxesWithheld({ employment: 'self-employed' }))
  assert.ok(hasTaxesWithheld({ employment: 'employed-company' }))
})

test('a self-employed person is taxed as self-employed', () => {
  const employee = { ...salaryGiven, taxesWithheld: true }
  const own = { ...salaryGiven, taxesWithheld: false, employment: 'self-employed' }
  assert.ok(getIncomeFigures(own).net < getIncomeFigures(employee).net)
})

test('the change notice stays quiet until there is a snapshot to compare against', () => {
  assert.equal(getIncomeChangeNotice(salaryGiven), null)
  assert.equal(getIncomeChangeNotice({ ...salaryGiven, budgetFiguresSeen: null }), null)
  // A snapshot with no figures in it is not a snapshot.
  assert.equal(getIncomeChangeNotice({ ...salaryGiven, budgetFiguresSeen: { net: 0, gross: 0 } }), null)
})

test('the change notice fires when a 401(k) moves take-home, and names the right cause', () => {
  const seen = getIncomeFiguresSnapshot(salaryGiven)
  const after = { ...with401k(salaryGiven, 5), budgetFiguresSeen: seen }
  const notice = getIncomeChangeNotice(after)
  assert.ok(notice, 'expected a notice')
  assert.equal(notice.cause, 'payroll')
  assert.equal(notice.movedFigure, 'net', 'they gave us gross, so take-home is what moved')
  assert.equal(notice.previousNet, seen.net)
  assert.ok(notice.netDelta < 0, 'take-home should have gone down')
  assert.equal(notice.contributionPercent, 5)
})

test('the change notice distinguishes a Roth IRA, which moves no pay figure', () => {
  const seen = getIncomeFiguresSnapshot(with401k(salaryGiven, 5))
  const after = { ...withRothIra(with401k(salaryGiven, 5), 5), budgetFiguresSeen: seen }
  const notice = getIncomeChangeNotice(after)
  assert.ok(notice, 'expected a notice')
  assert.equal(notice.cause, 'ira')
  assert.equal(notice.netDelta, 0, 'a Roth IRA must not move take-home')
  assert.ok(notice.freeDelta < 0, 'it should reduce what is free')
  assert.equal(notice.iraPercent, 5)
})

test('monthly comparison shows both contributions and reconciles money left without deducting payroll twice', () => {
  const seen = getIncomeFiguresSnapshot(salaryGiven)
  const data = { ...withRothIra(with401k(salaryGiven, 6), 4), budgetFiguresSeen: seen }
  const flow = getMoneyFlow(data)
  const { changes } = getIncomeChangeNotice(data)
  assert.deepEqual(changes, [
    { label: '401(k) from pay', before: 0, now: flow.deductions },
    { label: 'Take-home pay', before: seen.net, now: flow.net },
    { label: 'Roth IRA', before: 0, now: flow.iraMonthly },
    { label: 'After expenses and Roth IRA', before: seen.freeToInvest, now: seen.freeToInvest + flow.net - seen.net - flow.iraMonthly },
  ])
  const less = { ...with401k(data, 2), budgetFiguresSeen: getIncomeFiguresSnapshot(data) }
  const last = getIncomeChangeNotice(less).changes.at(-1)
  assert.ok(last.now > last.before)
})

test('take-home entered by the user stays off the list of changes when only estimated gross moves', () => {
  const seen = getIncomeFiguresSnapshot(takeHomeGiven)
  const notice = getIncomeChangeNotice({ ...with401k(takeHomeGiven, 5), budgetFiguresSeen: seen })
  assert.deepEqual(notice.changes.map(row => row.label), ['Gross pay', '401(k) from pay'])
  assert.equal(notice.movedFigure, 'gross')
})

test('fixed IRA dollar edits are visible even when their rounded percentage stays the same', () => {
  const before = { ...withRothIra(salaryGiven, 0), rothIraPerPaycheckCents: 10000 }
  const seen = getIncomeFiguresSnapshot(before)
  const after = { ...before, rothIraPerPaycheckCents: 10100, budgetFiguresSeen: seen }
  assert.equal(getIncomeFiguresSnapshot(after).iraPercent, seen.iraPercent)
  const notice = getIncomeChangeNotice(after)
  assert.equal(notice.cause, 'ira')
  assert.deepEqual(notice.changes.map(row => row.label), ['Roth IRA', 'After expenses and Roth IRA'])
})

test('legacy snapshots do not invent an available balance or report cleared pay as a drop', () => {
  const { net, gross } = getIncomeFiguresSnapshot(salaryGiven)
  const data = { ...with401k(salaryGiven, 5), budgetFiguresSeen: { net, gross } }
  assert.deepEqual(getIncomeChangeNotice(data).changes.map(row => row.label), ['401(k) from pay', 'Take-home pay'])
  assert.equal(getIncomeChangeNotice({ ...data, ...clearedIncomeFields() }), null)
})

test('acknowledging the notice silences it, and editing expenses never raises one', () => {
  const after = with401k(salaryGiven, 5)
  const acknowledged = { ...after, budgetFiguresSeen: getIncomeFiguresSnapshot(after) }
  assert.equal(getIncomeChangeNotice(acknowledged), null)

  // Expenses are edited in this section; nobody needs telling about a
  // change they just made, even though it moves leftover.
  const spentMore = { ...acknowledged, monthlyExpenses: 3600 }
  assert.ok(getLeftover(spentMore) < getLeftover(acknowledged), 'leftover should have moved')
  assert.equal(getIncomeChangeNotice(spentMore), null, 'an expense edit must not raise a notice')
})

test('clearedIncomeFields really clears every income answer', () => {
  const cleared = { ...salaryGiven, ...clearedIncomeFields() }
  assert.equal(getIncomeFigures(cleared).net, 0)
  assert.equal(getIncomeFigures(cleared).gross, 0)
  assert.equal(getIncomeFigures(cleared).estimatedSide, null)
  // It returns fields rather than writing them, so one answer is one write.
  assert.equal(typeof clearedIncomeFields(), 'object')
  assert.ok(Object.keys(clearedIncomeFields()).length > 10)
})

test('an empty journey produces zeroes, not NaN', () => {
  for (const key of ['net', 'gross', 'tax', 'deductions']) {
    assert.equal(Number.isFinite(getIncomeFigures({})[key]), true, `${key} was not finite`)
  }
  assert.equal(getMonthlyIncome({}), 0)
  assert.equal(getGrossMonthlyIncome({}), 0)
  assert.equal(getLeftover({}), 0)
  assert.equal(getFreeToInvest({}), 0)
  const flow = getMoneyFlow({})
  for (const [key, value] of Object.entries(flow)) {
    if (typeof value === 'number') assert.ok(Number.isFinite(value), `${key} was ${value}`)
  }
})

test('figures are flagged provisional exactly while one of them is being worked out', () => {
  assert.ok(getIncomeFigures(salaryGiven).provisional, 'take-home is derived here')
  assert.ok(getIncomeFigures(takeHomeGiven).provisional, 'gross is derived here')
  // Nothing derived: both came from the person.
  const bothGiven = { ...salaryGiven, netMonthlyIncome: 4773, incomeEstimatedSide: null }
  assert.ok(!getIncomeFigures(bothGiven).provisional)
})

// A text input stores what the person typed, so monthlyExpenses can be a
// string — and `'3200' + 0` is '32000', not 3200. That silently multiplied
// every emergency-fund goal by ten and pushed leftover deep into the
// negative, with nothing on screen to say so.
test('expenses typed as text are added, not concatenated', () => {
  const typed = { monthlyExpenses: '3200', hasDebt: false, debts: [] }
  assert.strictEqual(getTotalExpenses(typed), 3200)
  assert.strictEqual(typeof getTotalExpenses(typed), 'number')

  // Same figure, stored either way, has to give the same answer.
  assert.strictEqual(getTotalExpenses({ ...typed, monthlyExpenses: 3200 }), 3200)

  // And the emergency-fund goal built on top of it stays sane.
  assert.strictEqual(getTotalExpenses(typed) * 6, 19200)
})

// The Debt step parses its inputs before saving, so stored debts hold
// numbers — but the sum coerces anyway, because the one field that didn't
// is what broke above.
test('a string figure plus real debt payments still sums', () => {
  const data = {
    monthlyExpenses: '3200',
    hasDebt: true,
    debts: [{ name: 'Card', balance: 2000, apr: 22, minPayment: 150 }],
  }
  assert.strictEqual(getTotalExpenses(data), 3350)
  assert.strictEqual(getTotalExpenses({ ...data, debts: [{ ...data.debts[0], minPayment: '150' }] }), 3350)
})
