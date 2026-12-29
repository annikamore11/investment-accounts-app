import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

// The topic dashboards are one design system, held here because nothing else
// would notice them drifting apart. They used to mix two: `.card` with the
// fixed `primary-*`/`accent-green-*` ramp (no dark mode) alongside
// `plan-surface` with the canvas tokens — and which one you saw depended on
// which sub-view you opened, so a single section looked like two products.

const TOPIC_FILES = [
  'src/components/TopicPageShell.jsx',
  'src/components/TopicPanels.jsx',
  'src/components/BudgetTopicPage.jsx',
  'src/components/EmergencyFundTopicPage.jsx',
  'src/components/journey/sections/EmergencyFund/FidelityTransfers.jsx',
  'src/components/RetirementTopicPage.jsx',
  'src/components/InvestingTopicPage.jsx',
  'src/components/BudgetDashboard.jsx',
  'src/components/PlanUpdateActions.jsx',
  // Rendered inside a topic page's views, so they are part of the same
  // surface even though they are not topic pages themselves.
  'src/components/TierCard.jsx',
  'src/components/InvestingRecommendations.jsx',
  'src/components/SelfEmployedRetirementGuide.jsx',
  'src/components/SectionDetails.jsx',
]

const read = (file) => readFileSync(file, 'utf8')

test('no topic surface falls back to the legacy white card', () => {
  for (const file of TOPIC_FILES) {
    assert.doesNotMatch(read(file), /className="[^"]*\bcard\b/, `${file} still uses .card — use <Panel> from TopicPanels.jsx`)
  }
})

test('no topic surface uses the fixed ramps that have no dark mode', () => {
  // These have no dark-mode variant, so anything wearing them is invisible
  // or glaring once the theme flips.
  const banned = /\b(?:text|bg|border)-(?:primary|accent-green|amber)-\d{2,3}\b/
  for (const file of TOPIC_FILES) {
    const offenders = read(file).split('\n')
      .map((line, i) => [i + 1, line])
      .filter(([, line]) => banned.test(line))
    assert.deepEqual(offenders, [], `${file} uses a fixed colour ramp: ${JSON.stringify(offenders)}`)
  }
})

test('the two-style switch is gone, not just unused', () => {
  for (const file of readdirSync('src/components').filter((f) => f.endsWith('.jsx'))) {
    const source = read(`src/components/${file}`)
    const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    assert.doesNotMatch(code, /\bonCanvas\b/, `${file} still carries the onCanvas prop`)
  }
})

test('Home opens one dismissible detail panel per section without dashboard navigation', () => {
  const details = read('src/components/SectionDetails.jsx')
  assert.match(details, /<dialog .*aria-labelledby="detail-title" onCancel=\{onClose\}/)
  for (const id of ['budget', 'emergencyFund', 'investing', 'retirement']) {
    assert.ok(details.includes("id === '" + id + "' && <"), id)
  }
  const shell = read('src/components/TopicPageShell.jsx')
  assert.doesNotMatch(details + shell, /TopicActions|TierCard|PlanActionCard|Where you stand|Flight Path milestones/)
  assert.match(shell, /view\.content/)
})

test('card details keep estimated finish dates separate from balances', () => {
  const details = read('src/components/SectionDetails.jsx')
  assert.match(details, /monthsLeft > 0 && goalMonthLabel\(monthAfter\(calendarMonth\(\), monthsLeft\)\)/)
  assert.match(details, /estimate=\{pace\?\.estimate\}/)
  assert.match(details, /<Balance saved=\{balance\} target=\{target\}>/)
  assert.match(details, /<Balance saved=\{saved\} target=\{target\}>/)
})

test('panels link directly to the relevant snapshot answers', () => {
  const details = read('src/components/SectionDetails.jsx')
  for (const step of ['Your goal', 'Goal account', 'What you have now', 'Retirement savings',
    '401(k) details', 'Other retirement savings', 'Income', 'Monthly spending', 'Debt']) {
    assert.ok(details.includes("edit('" + step + "')"), step)
  }
  assert.match(details, /<IncomeChangeNotice /)
})

// The rail says what state a section's page is in, never "there is a form
// here" — that is the reading the dashboards had to shake off.
test('the sidebar never advertises a section as a form', () => {
  assert.doesNotMatch(read('src/components/AppSidebar.jsx'), /'Setup available'/)
})

test('only known monthly plans appear alongside balances and recorded retirement progress', () => {
  const details = read('src/components/SectionDetails.jsx')
  assert.match(details, /if \(monthly == null\) return null/)
  assert.match(details, /<MonthlyPlan monthly=\{monthly\}/)
  assert.match(details, /<MonthlyPlan monthly=\{monthlyCents\}/)
  assert.match(details, /<RetirementProgress plan=\{plan\} planned=\{planned\}/)
  assert.match(details, /planned && plan && <Row label="Monthly plan"/)
})
