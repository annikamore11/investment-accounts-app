import assert from 'node:assert/strict'
import test from 'node:test'
import { chapters, chapterSteps, guidedChecklist, resumeGuidedPlan } from '@/utils/guidedPlan'
import { getBudgetCashflow } from '@/utils/budgetMath'
import { getFocusOptions } from '@/utils/planFocus'
import { getFocusedPaycheckDraft, getPaycheckDraft, getPaycheckPriorities, getPrioritySplit } from '@/utils/paycheckPlan'
import { hasAnswers } from '@/utils/guestJourney'

const section = (id, names) => ({ id, steps: names.map(name => ({ name })), done: true, resumeStep: 0 })
const sections = [
  section('budget', ['Work and age', 'Monthly spending', 'Debt', 'Income']),
  section('emergencyFund', ['Where you bank', 'Your goal', 'What you have now']),
  section('retirement', ['Other retirement savings', '401(k) details', 'Where your accounts live']),
  section('investing', ['Your goal', 'Goal account']),
]

test('new sections start with an intro without recording an answer or changing question indices', () => {
  for (const [index, [id]] of chapters.entries()) {
    const states = sections.map((section, i) => ({ ...section, done: i < index, started: i < index }))
    const data = {}
    const current = guidedChecklist(data, states).find(item => !item.done)
    const intro = { id, step: 'Intro' }
    assert.deepEqual(current.cursor, intro)
    assert.equal(current.progress, 0)
    assert.deepEqual(resumeGuidedPlan({ ...data, guidedPlan: intro }, states), intro)
    const first = { id, step: chapterSteps(states[index], id)[0] }
    assert.deepEqual(resumeGuidedPlan({ ...data, guidedPlan: first }, states), first)
  }
  assert.equal(hasAnswers({ guidedPlan: { id: 'budget', step: 'Intro' } }), false)
})

test('progress follows settled questions, including conditional steps, without requiring an investment review', () => {
  const partial = sections.map((section, i) => ({
    ...section, done: false, settled: new Set([[0], [0, 1], [0], [0, 1]][i]),
  }))
  partial[3].done = true
  const progress = (data, states) => guidedChecklist(data, states).map(item => item.progress)
  assert.deepEqual(progress({}, partial), [25, 67, 33, 100, 0])
  assert.deepEqual(progress({ investingApproachReviewed: true }, sections), [100, 100, 100, 100, 0])
  assert.deepEqual(progress({ planFocus: { kind: 'goal' } }, sections), [100, 100, 100, 100, 100])
})

test('the overview resumes an unfinished section and reopens completed sections at their recap', () => {
  const partial = sections.map((s, index) => ({
    ...s, done: index === 0, started: index < 2, resumeStep: index === 1 ? 1 : 0,
    reviewSteps: index === 0 ? [{ name: 'Income' }] : [],
  }))
  const items = guidedChecklist({ guidedPlan: { id: 'budget', step: 'Summary' } }, partial)
  assert.deepEqual(items.map(item => item.done), [true, false, false, false, false])
  assert.equal(items[0].revisit, 1)
  assert.equal(items[0].cursor.step, 'Summary')
  assert.deepEqual(items.find(item => !item.done).cursor, { id: 'emergencyFund', step: 'Your goal' })
})

test('priorities unlock before choosing investments, including for older in-progress snapshots', () => {
  const saved = { guidedPlan: { id: 'investing', step: 'Your approach' } }
  const firstOpen = data => guidedChecklist(data, sections).find(item => !item.done)?.cursor
  assert.deepEqual(resumeGuidedPlan(saved, sections), { id: 'investing', step: 'Summary' })
  assert.deepEqual(firstOpen(saved), { id: 'priorities', step: 'Intro' })
  const reviewed = { ...saved, investingApproachReviewed: true }
  assert.deepEqual(firstOpen(reviewed), { id: 'priorities', step: 'Intro' })
  assert.equal(firstOpen({ ...reviewed, planFocus: { kind: 'security' } }), undefined)
  assert.equal(firstOpen({ planFocus: { kind: 'retirement' } }), undefined)
})

test('chapter navigation reflects conditional questions and ends investing with a summary', () => {
  assert.deepEqual(chapterSteps(sections[2], 'retirement'), ['Other retirement savings', '401(k) details', 'Where your accounts live', 'Summary'])
  assert.deepEqual(chapterSteps(section('retirement', ['Other retirement savings']), 'retirement'), ['Other retirement savings', 'Summary'])
  assert.equal(chapterSteps(sections[3], 'investing').at(-1), 'Summary')
  assert.deepEqual(chapters.map(([id]) => id), ['budget', 'emergencyFund', 'retirement', 'investing', 'priorities'])
  assert.deepEqual(chapterSteps(null, 'priorities'), ['Your focus'])
  assert.equal(hasAnswers({ guidedPlan: { id: 'budget', step: 'Work and age' } }), false)
})

test('resume respects newly required answers and ignores removed questions', () => {
  const pending = sections.map(s => s.id === 'retirement' ? { ...s, done: false, resumeStep: 1 } : s)
  const gap = { id: 'retirement', step: '401(k) details' }
  for (const guidedPlan of [{ id: 'investing', step: 'Goal account' }, { id: 'retirement', step: 'Summary' }, { id: 'retirement', step: 'Roth IRA investments' }, null]) {
    assert.deepEqual(resumeGuidedPlan({ guidedPlan }, pending), gap)
  }
  const edit = { id: 'budget', step: 'Income', returnTo: { id: 'budget', step: 'Summary' } }
  assert.deepEqual(resumeGuidedPlan({ guidedPlan: edit }, sections), edit)
})

test('old paycheck chapter sessions land on the dashboard after choosing a priority', () => {
  for (const step of ['Your allocation', 'Your plan']) {
    const guidedPlan = { id: 'paycheck', step }
    const planFocus = { kind: 'retirement' }
    assert.equal(resumeGuidedPlan({ guidedPlan }, sections).id, 'priorities')
    assert.equal(resumeGuidedPlan({ guidedPlan, planFocus }, sections), null)
    const pending = sections.map(s => s.id === 'budget' ? { ...s, done: false, resumeStep: 3 } : s)
    assert.deepEqual(resumeGuidedPlan({ guidedPlan, planFocus }, pending), { id: 'budget', step: 'Income' })
    const edit = { id: 'budget', step: 'Income' }
    assert.deepEqual(resumeGuidedPlan({ guidedPlan: { ...edit, returnTo: guidedPlan } }, sections), edit)
  }
})

const data = {
  grossMonthlyIncome: 6000, netMonthlyIncome: 5000, monthlyExpenses: 3000, hasDebt: false,
  emergencyFundGoal: 9000, emergencyFundCurrentAmount: 8900,
  investingGoals: [{ name: 'Home', amount: '24000', timeframe: '4', savedCents: 240000 }],
  planFocus: { kind: 'goal' },
}

test('the initial split respects existing savings, monthly targets and available income', () => {
  const flow = getBudgetCashflow(data)
  const draft = getFocusedPaycheckDraft(data, flow, true)
  assert.equal(draft.emergency, 10000)
  assert.equal(draft.goal, 45000)
  assert.ok(draft.goal + draft.emergency + draft.retirement <= flow.availableCents)
  const retirement = getFocusedPaycheckDraft({ ...data, planFocus: { kind: 'retirement' } }, flow, true)
  assert.ok(retirement.retirement > draft.retirement)
  assert.equal(getFocusedPaycheckDraft({ ...data, investingGoals: [] }, flow, true).goal, 0)
})

test('suggestions preserve saved allocations and never allocate a shortfall or unknown income', () => {
  for (const input of [
    { ...data, planFocus: null },
    { ...data, paycheckPlan: { allocations: { retirement: 12345, goal: 450, emergency: 888 } } },
    { ...data, monthlyExpenses: 6200 },
    { ...data, netMonthlyIncome: '', grossMonthlyIncome: '' },
  ]) {
    const flow = getBudgetCashflow(input)
    assert.deepEqual(getFocusedPaycheckDraft(input, flow, true), getPaycheckDraft(input, flow))
  }
})

const snapshot = {
  grossMonthlyIncome: 5000, netMonthlyIncome: 4000, monthlyExpenses: 1800,
  hasDebt: true, debts: [{ minPayment: 200 }], hasEmployer401k: true,
  userContribution: 6, companyMatch: 3, planFocus: { kind: 'auto' },
  emergencyFundGoal: 12000, emergencyFundCurrentAmount: 6000,
  investingGoals: [{ name: 'Home deposit', amount: 72000, timeframe: '5', savedCents: 0 }],
}

test('automatic focus checks emergency coverage before retirement and counts debt and match', () => {
  const input = { ...snapshot, emergencyFundCurrentAmount: 5999 }
  const flow = getBudgetCashflow(input)
  assert.equal(getPaycheckPriorities(input, flow, true).suggested, 'emergency')
  assert.equal(getFocusedPaycheckDraft(input, flow, true).emergency, 120000)
  const atThree = getPaycheckPriorities(snapshot, flow, true)
  assert.equal(atThree.rate, 9)
  assert.equal(atThree.suggested, 'retirement')
  const atTen = getPaycheckPriorities({ ...snapshot, userContribution: 7 }, flow, true)
  assert.equal(atTen.suggested, 'mix')
  assert.deepEqual(getPrioritySplit(30000, 'auto', atTen), { emergency: 9000, goal: 9000, retirement: 9000 })
})

test('priorities compare recorded progress with the goals used for the paycheck plan', () => {
  const input = { ...snapshot, emergencyFundCurrentAmount: 4399,
    investingGoals: [{ name: 'Trip', amount: 5000, savedCents: 200000, timeframe: '1' }] }
  const options = getFocusOptions(input, getBudgetCashflow(input), true)
  const text = Object.fromEntries(options.map(option => [option.value, option.description]))
  assert.match(text.security, /2.1 of 6 months.*\$7,601 to go/)
  assert.match(text.retirement, /9% now.*15% of gross pay.*employer match/)
  assert.match(text.goal, /\$2,000 saved toward \$5,000.*\$250 a month/)
})

test('priorities distinguish unknown coverage and savings from a zero balance', () => {
  const input = { ...snapshot, investingGoals: [{ name: 'Move', amount: 5000, timeframe: 'none' }] }
  const options = getFocusOptions(input, { ...getBudgetCashflow(input), hasDebtInfo: false }, false)
  const text = Object.fromEntries(options.map(option => [option.value, option.description]))
  assert.match(text.security, /\$6,000 saved toward \$12,000/)
  assert.doesNotMatch(text.security, /months/)
  assert.match(text.retirement, /15%/)
  assert.doesNotMatch(text.retirement, /saving 0%/)
  assert.equal(text.goal, 'Your goal is $5,000.')
  const empty = { ...snapshot, emergencyFundCurrentAmount: 0 }
  assert.match(getFocusOptions(empty, getBudgetCashflow(empty), true)[0].description, /^0 of 6 months/)
})

test('the 15% milestone leaves retirement optional and unfinished goals share the draft', () => {
  const input = { ...snapshot, userContribution: 12 }
  const flow = getBudgetCashflow(input)
  const options = getFocusOptions(input, flow, true)
  assert.match(options.find(o => o.value === 'retirement').description, /Looking good.*15%/)
  assert.equal(options.find(o => o.value === 'goal').label, 'Save for Home deposit')
  const auto = getFocusedPaycheckDraft(input, flow, true)
  assert.equal(auto.retirement, 0)
  assert.equal(auto.goal, 90000)
  assert.equal(auto.emergency, 90000)
  assert.equal(getFocusedPaycheckDraft({ ...input, planFocus: { kind: 'retirement' } }, flow, true).retirement, 120000)
})

test('auto respects a custom fund target, a completed goal and the gap to 15%', () => {
  const input = { ...snapshot, emergencyFundGoal: 3000, emergencyFundCurrentAmount: 3000,
    investingGoals: [{ name: 'Trip', amount: 100, savedCents: 10000 }] }
  const flow = getBudgetCashflow(input)
  assert.deepEqual(getFocusOptions(input, flow, true).map(o => o.value), ['retirement', 'auto'])
  const draft = getFocusedPaycheckDraft(input, flow, true)
  assert.equal(draft.emergency, 0)
  assert.equal(draft.goal, 0)
  assert.equal(draft.retirement, 30000)
  const done = { ...input, userContribution: 12, investingGoals: [] }
  assert.deepEqual(getFocusedPaycheckDraft(done, flow, true), getPaycheckDraft(done, flow))
})

test('missing retirement or emergency answers never create an automatic split', () => {
  const flow = getBudgetCashflow(snapshot)
  assert.equal(getPaycheckPriorities(snapshot, flow, false).suggested, 'hold')
  const blank = { ...snapshot, emergencyFundCurrentAmount: '' }
  assert.deepEqual(getFocusedPaycheckDraft(blank, flow, true), getPaycheckDraft(blank, flow))
  assert.deepEqual(getFocusedPaycheckDraft(snapshot, flow, false), getPaycheckDraft(snapshot, flow))
})
