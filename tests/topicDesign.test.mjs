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
  'src/components/AutomationPage.jsx',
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

// "Current state, then how to improve it" — the shell owns that order, so a
// page cannot opt out of it or reorder it locally.
test('every dashboard shows where you stand before what to do about it', () => {
  const shell = read('src/components/TopicPageShell.jsx')
  const body = shell.slice(shell.indexOf('<div className="space-y-7">'))
  const stand = body.indexOf('Where you stand')
  const plan = body.indexOf('sectionPlan && (')
  const action = body.indexOf('primaryAction && (')
  const details = body.indexOf('<TopicActions')
  assert.ok(stand > 0 && plan > 0 && action > 0 && details > 0, 'all four blocks should be present')
  assert.ok(stand < plan, 'the plan block comes after the current figures')
  assert.ok(plan < action, 'the action comes after what the plan already adds')
  assert.ok(action < details, 'the detail shortcuts come last')
})

// A section nobody has answered yet still shows the panel, with its real
// labels and blanks under them. Gating it on `started` left a first-time
// visitor a title and one button, so the page read as a questionnaire rather
// than as a dashboard waiting on its figures.
test('where you stand is not gated on having finished setup', () => {
  const shell = read('src/components/TopicPageShell.jsx')
  const body = shell.slice(shell.indexOf('<div className="space-y-7">'))
  const stand = body.slice(0, body.indexOf('Where you stand'))
  assert.doesNotMatch(stand, /beforeSetup|hideContent/, 'the figures panel should render before setup too')
  // The two blocks that genuinely have nothing to say yet stay gated: the
  // plan has made no allocation, and the shortcuts lead to empty sub-views.
  assert.match(body, /\{!beforeSetup && sectionPlan &&/)
  assert.match(body, /\{!beforeSetup && shortcuts\.length > 0 &&/)
})

// The blanks need something tying them to the questions, or the card is a
// bare "Start setup" floating above a panel of dashes.
test('the setup action says what the questions fill in', () => {
  const shell = read('src/components/TopicPageShell.jsx')
  assert.match(shell, /Answer \$\{sectionState\.total\} questions to fill in the figures above/)
})

// The rail says what state a section's page is in, never "there is a form
// here" — that is the reading the dashboards had to shake off.
test('the sidebar never advertises a section as a form', () => {
  assert.doesNotMatch(read('src/components/AppSidebar.jsx'), /'Setup available'/)
})

// Only the sections a Paycheck Plan actually allocates to. Budget is excluded
// on purpose: the plan is that page's own subject, not an addition to it.
test('the planned block covers every section the plan funds', () => {
  const source = read('src/utils/sectionPlan.js')
  for (const id of ['emergencyFund', 'investing', 'retirement']) {
    assert.match(source, new RegExp(`sectionId === '${id}'`), `${id} should get a planned figure`)
  }
  for (const file of ['EmergencyFundTopicPage', 'InvestingTopicPage', 'RetirementTopicPage']) {
    assert.match(read(`src/components/${file}.jsx`), /sectionPlan=\{getSectionPlan\(/, `${file} should pass sectionPlan`)
  }
})
