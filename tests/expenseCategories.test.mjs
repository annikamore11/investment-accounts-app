import assert from 'node:assert/strict'
import test from 'node:test'
import { addExpenseCategory, expenseFields, expenseLabel, expenseOptions } from '@/utils/expenseCategories'
import { getTotalExpenses } from '@/utils/budgetMath'

test('new category budgets start with editable everyday expenses, while a single total stays unitemized', () => {
  const options = expenseOptions({ expenseBreakdown: {} })
  const starters = options.filter(item => item.selected)
  assert.deepEqual(starters.map(item => item.key), ['rent', 'utilities', 'food', 'transportation', 'insurance', 'other'])
  assert.ok(starters.every(item => item.amount === ''))
  assert.deepEqual(expenseFields(options, false, 2100).expenseBreakdown, {})
  starters[0].amount = 1200
  starters[1].selected = false
  const saved = expenseFields(addExpenseCategory(options, 'Pets'), true, '')
  assert.equal(saved.monthlyExpenses, 1200)
  const restored = expenseOptions(saved)
  assert.equal(restored.find(item => item.key === 'utilities').selected, false)
  assert.equal(restored.find(item => item.key === 'pets').selected, true)
})

test('prior category amounts reopen selected', () => {
  const expenseBreakdown = { rent: 1500, transportation: 250, food: 450, utilities: 100, insurance: 90, other: 20 }
  const options = expenseOptions({ expenseBreakdown })
  assert.deepEqual(expenseFields(options, true, '').expenseBreakdown, expenseBreakdown)
  assert.equal(expenseFields(options, true, '').monthlyExpenses, 2410)
})

test('custom names and zero amounts survive saving, and debt stays separate', () => {
  const options = addExpenseCategory(expenseOptions({ expenseBreakdown: { rent: 950, childcare: 0 } }), '  Café   & snacks  ')
  options.at(-1).amount = 125
  const saved = expenseFields(options, true, 3000)
  assert.deepEqual(saved.expenseBreakdown, { rent: 950, childcare: 0, custom_1: 125 })
  assert.equal(expenseLabel('custom_1', saved.expenseCategoryLabels), 'Café & snacks')
  assert.deepEqual(expenseOptions(saved), options)
  assert.equal(getTotalExpenses({ ...saved, hasDebt: true, debts: [{ minPayment: 100 }] }), 1175)
})

test('removing categories excludes their amounts and labels, and reselecting restores the draft', () => {
  const options = addExpenseCategory(expenseOptions({ expenseBreakdown: { food: 200 } }), 'Gym')
  options.at(-1).amount = 35
  options.at(-1).selected = false
  const saved = expenseFields(options, true, '')
  assert.equal(saved.monthlyExpenses, 200)
  assert.deepEqual(saved.expenseCategoryLabels, {})
  assert.deepEqual(saved.expenseBreakdown, { food: 200 })
  const restored = addExpenseCategory(options, ' gym ')
  assert.equal(restored.length, options.length)
  assert.equal(expenseFields(restored, true, '').monthlyExpenses, 235)
  assert.equal(expenseFields(restored, false, 2100).monthlyExpenses, 2100)
})

test('custom category identifiers stay unique when earlier entries are removed', () => {
  const options = expenseOptions({ expenseBreakdown: { custom_2: 70 }, expenseCategoryLabels: { custom_2: 'Lessons' } })
  const added = addExpenseCategory(options, 'Trips')
  assert.equal(added.at(-1).key, 'custom_1')
  assert.equal(addExpenseCategory(added, ' pets ').length, added.length)
  assert.equal(addExpenseCategory(added, '   ').length, added.length)
})
