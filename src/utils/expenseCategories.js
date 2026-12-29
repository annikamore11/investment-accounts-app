// Keep the original keys so existing plans and their chart colors still work.
const categories = {
  rent: 'Rent or mortgage',
  utilities: 'Utilities & bills',
  food: 'Food & groceries',
  transportation: 'Transportation',
  insurance: 'Insurance',
  healthcare: 'Healthcare',
  childcare: 'Childcare',
  pets: 'Pets',
  subscriptions: 'Subscriptions',
  shopping: 'Shopping',
  entertainment: 'Entertainment',
  other: 'Other',
}

const starterCategories = new Set(['rent', 'utilities', 'food', 'transportation', 'insurance', 'other'])

export function expenseLabel(key, customLabels) {
  if (Object.hasOwn(categories, key)) return categories[key]
  return customLabels && Object.hasOwn(customLabels, key) ? customLabels[key] : key
}

export function expenseOptions({ expenseBreakdown: saved, expenseCategoryLabels } = {}) {
  const expenseBreakdown = saved ?? {}
  const savedKeys = Object.keys(expenseBreakdown)
  const keys = new Set([...Object.keys(categories), ...savedKeys])
  return Array.from(keys, key => ({
    key,
    label: expenseLabel(key, expenseCategoryLabels),
    selected: savedKeys.length ? Object.hasOwn(expenseBreakdown, key) : starterCategories.has(key),
    amount: expenseBreakdown[key] ?? '',
  }))
}

export function addExpenseCategory(options, name) {
  const label = name.trim().replace(/\s+/g, ' ')
  if (!label) return options
  const match = options.find(item => item.label.toLowerCase() === label.toLowerCase())
  if (match) return options.map(item => item === match ? { ...item, selected: true } : item)

  // Names can contain punctuation, spaces and non-ASCII characters. Store
  // them as values, never as database field names or HTML IDs.
  const keys = new Set(options.map(item => item.key))
  let n = 1
  while (keys.has(`custom_${n}`)) n++
  return [...options, { key: `custom_${n}`, label, selected: true, amount: '' }]
}

export function expenseFields(options, needsExpenseHelp, statedTotal) {
  // A total on its own shouldn't create an empty breakdown from the starter rows.
  const selected = options.filter(item => item.selected && (needsExpenseHelp || item.amount !== ''))
  const expenseBreakdown = Object.fromEntries(selected.map(({ key, amount }) => [key, Number(amount) || 0]))
  const expenseCategoryLabels = Object.fromEntries(
    selected.filter(({ key }) => !Object.hasOwn(categories, key)).map(({ key, label }) => [key, label])
  )
  return {
    expenseBreakdown,
    expenseCategoryLabels,
    needsExpenseHelp,
    monthlyExpenses: needsExpenseHelp
      ? Object.values(expenseBreakdown).reduce((sum, amount) => sum + amount, 0)
      : Number(statedTotal) || 0,
  }
}
