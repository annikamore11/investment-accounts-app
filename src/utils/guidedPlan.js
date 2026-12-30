// Cash flow determines which action plan to show after Budget.
// Use recurring income, never a bonus or the balance of a single paycheck.
export function snapshotPath(budget, flow) {
  if (!budget.done) return 'start'
  if (!flow.hasDebtInfo || flow.status === 'unknown') return 'review'
  return flow.status === 'surplus' ? 'growth' : 'cash'
}

export const chapters = [
  ['budget', 'Budget'],
  ['emergencyFund', 'Emergency fund'],
  ['retirement', 'Retirement'],
  ['investing', 'Investing'],
  ['priorities', 'Priorities'],
]

export const chapterIndex = id => chapters.findIndex(([key]) => key === id)

// The intro is a navigation stop only. Question indices and saved progress
// stay aligned with the underlying section, including conditional questions.
export const INTRO = 'Intro'

export function chapterSteps(section, id) {
  if (id === 'priorities') return ['Your focus']
  return [...section.steps.map(step => step.name), 'Summary']
}

function startingStep(section) {
  return section?.started || section?.resumeStep > 0 ? section.steps[section.resumeStep].name : INTRO
}

// Account setup and choosing investments happen later in the Action plan.
export function guidedChecklist(data, sections) {
  const resume = resumeGuidedPlan(data, sections)
  return chapters.map(([id, label]) => {
    const section = sections.find(item => item.id === id)
    const names = chapterSteps(section, id)
    const done = id === 'priorities' ? Boolean(data.planFocus?.kind) : section.done
    const total = section?.steps.length ?? names.length
    const progress = done ? 100 : Math.round(100 * (section?.settled?.size ?? 0) / total)
    const step = done ? names.at(-1) : startingStep(section)
    const cursor = !done && resume?.id === id ? resume : { id, step }
    return { id, label, done, progress, cursor, started: !!section?.started, revisit: section?.reviewSteps?.length ?? 0 }
  })
}

// Save names rather than positions. The questions can change when an
// employer, provider, or account answer changes in a different session.
function restoreStep(cursor) {
  return cursor?.id === 'investing' && cursor.step === 'Your approach' ? { ...cursor, step: 'Summary' } : cursor
}

export function resumeGuidedPlan(data, sections) {
  const saved = restoreStep(data.guidedPlan)
  const gap = sections.find(section => !section.done)
  const fallback = gap ? { id: gap.id, step: startingStep(gap) }
    : { id: 'priorities', step: data.planFocus?.kind ? 'Your focus' : INTRO }
  // Older sessions may have reached the former paycheck chapter.
  if (saved?.id === 'paycheck' && !gap && data.planFocus?.kind) return null
  if (!saved || chapterIndex(saved.id) < 0) return fallback
  const section = sections.find(s => s.id === saved.id)
  const names = chapterSteps(section, saved.id)
  if (saved.step !== INTRO && !names.includes(saved.step)) return fallback
  // Budget is the only prerequisite. Within the chosen section, still
  // stop at the first unanswered question if its steps have changed.
  if (gap?.id === 'budget' && saved.id !== 'budget') return fallback
  if (section && !section.done && names.indexOf(saved.step) > section.resumeStep) {
    return { id: saved.id, step: startingStep(section) }
  }
  if (gap && section?.done && saved.step !== 'Summary' && chapterIndex(saved.id) > chapterIndex(gap.id)) return fallback
  const cursor = { id: saved.id, step: saved.step }
  const target = restoreStep(saved.returnTo)
  if (target && chapterIndex(target.id) >= 0) {
    const destination = sections.find(s => s.id === target.id)
    if (chapterSteps(destination, target.id).includes(target.step)) {
      cursor.returnTo = { id: target.id, step: target.step }
    }
  }
  return cursor
}
