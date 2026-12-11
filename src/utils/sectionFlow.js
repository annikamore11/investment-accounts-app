// The onboarding is no longer a separate 22-screen wizard that runs before
// the app — each section *is* its own onboarding, and a section's page
// shows its questions until they're answered and its dashboard afterwards.
// This file holds the rules that shape that: what order sections open in,
// what state each one is in, and what counts as "answered".

import { SECTION_CONFIGS, getSectionSteps } from '@/components/journey/sections'

// Budget & Income is the keystone, and the only gate. The emergency-fund
// goal is sized from monthly expenses, retirement percentages are set
// against gross pay, and the investing tier is computed from what's left
// over — so those three sections would be answering questions about
// nothing until this one exists. Everything after it opens at once and can
// be done in any order; a strict five-part chain was never a real
// dependency, just a wizard.
export const KEYSTONE_SECTION_ID = 'budget'

export const SECTION_META = {
  budget: {
    label: 'Budget & Income',
    short: 'Budget',
    lead: 'What you earn and what you spend. Everything else on your path is built from these answers.',
    unlockReason: null,
  },
  emergencyFund: {
    label: 'Emergency Fund',
    short: 'Emergency',
    lead: 'Cash you can reach the same day, for the surprises that would otherwise go on a credit card.',
    unlockReason: 'We can size your cushion now we know what you spend',
  },
  retirement: {
    label: 'Retirement',
    short: 'Retirement',
    lead: 'Your 401(k), your Roth IRA, and how much of your pay is going into them.',
    unlockReason: 'Your contribution percentages have a real salary behind them',
  },
  investing: {
    label: 'Investing',
    short: 'Investing',
    lead: 'Money you want before retirement — a house, a sabbatical, anything with a date on it.',
    unlockReason: 'There is a leftover figure to invest from',
  },
}

export const getSection = (sectionId) => SECTION_CONFIGS.find((s) => s.id === sectionId)

const indicesIn = (map, sectionId) => (map?.[sectionId] || [])

// A step is settled once it's been answered OR deliberately skipped. The
// difference matters everywhere it's shown — a skipped step is a question
// we still want an answer to — but for "can this person move on", both
// count. Blocking the whole product on an APR nobody has to hand is how
// the old flow lost people.
export const getSectionState = (sectionId, journeyData) => {
  const section = getSection(sectionId)
  if (!section) return null

  const steps = getSectionSteps(section, journeyData)
  const total = steps.length
  // Steps can disappear when an earlier answer changes (e.g. the 401(k)
  // questions after switching to self-employed), so indices past the
  // current step count are ignored rather than counted.
  const answered = indicesIn(journeyData.completedSteps, sectionId).filter((i) => i < total)
  const skipped = indicesIn(journeyData.skippedSteps, sectionId).filter((i) => i < total)
  const stale = indicesIn(journeyData.staleSteps, sectionId).filter((i) => i < total)
  const settled = new Set([...answered, ...skipped])

  const started = settled.size > 0
  const done = total > 0 && settled.size === total
  // "Done" and "complete" are not the same thing: a section finished with
  // a skipped question still has a hole in it, and anything computed from
  // that hole is an estimate. Kept separate so the UI can say so.
  const complete = done && skipped.length === 0

  // The first step that still needs an answer — where "resume" lands.
  // Skipped steps come after the never-visited ones: they were a
  // deliberate "not now", so don't lead with them.
  const firstUnanswered = steps.findIndex((_, i) => !settled.has(i))
  const resumeStep = firstUnanswered >= 0 ? firstUnanswered : (skipped[0] ?? 0)

  return {
    section, steps, total, answered, skipped, stale, settled,
    started, done, complete, resumeStep,
    remaining: total - settled.size,
  }
}

export const isSectionDone = (sectionId, journeyData) => !!getSectionState(sectionId, journeyData)?.done

export const isSectionUnlocked = (sectionId, journeyData) =>
  sectionId === KEYSTONE_SECTION_ID || isSectionDone(KEYSTONE_SECTION_ID, journeyData)

// Every section, in order, with the state the sidebar and dashboard both
// need — computed once per render rather than four times in four places.
export const getAllSectionStates = (journeyData) =>
  SECTION_CONFIGS.map((section) => {
    const state = getSectionState(section.id, journeyData)
    return { ...state, id: section.id, ...SECTION_META[section.id], unlocked: isSectionUnlocked(section.id, journeyData) }
  })

// Which section to point someone at next: the keystone until it's done,
// then the first unlocked one with questions left. Null once everything
// has been answered — at which point the dashboard leads with a real
// money action instead of a question.
export const getNextSection = (journeyData) => {
  const states = getAllSectionStates(journeyData)
  const keystone = states.find((s) => s.id === KEYSTONE_SECTION_ID)
  if (keystone && !keystone.done) return keystone
  return states.find((s) => s.unlocked && !s.done) || null
}

// Writes the whole progress bookkeeping for finishing one step, as a single
// object — see Home.jsx's updateJourneyData for why separate per-key calls
// would drop all but the last.
export const settleStepFields = (journeyData, sectionId, stepIndex, { skipped = false } = {}) => {
  const completed = indicesIn(journeyData.completedSteps, sectionId)
  const skippedNow = indicesIn(journeyData.skippedSteps, sectionId)
  const stale = indicesIn(journeyData.staleSteps, sectionId)

  return {
    completedSteps: {
      ...journeyData.completedSteps,
      [sectionId]: skipped
        ? completed.filter((i) => i !== stepIndex)
        : completed.includes(stepIndex) ? completed : [...completed, stepIndex],
    },
    // Answering a step it had skipped clears the skip, and vice versa —
    // a step is in exactly one of the two lists, never both.
    skippedSteps: {
      ...journeyData.skippedSteps,
      [sectionId]: skipped
        ? (skippedNow.includes(stepIndex) ? skippedNow : [...skippedNow, stepIndex])
        : skippedNow.filter((i) => i !== stepIndex),
    },
    // Redoing a step resolves whatever made it stale, same as completing
    // it for the first time. Skipping doesn't: the answer is still wrong.
    staleSteps: {
      ...journeyData.staleSteps,
      [sectionId]: skipped ? stale : stale.filter((i) => i !== stepIndex),
    },
    lastStepInSection: { ...journeyData.lastStepInSection, [sectionId]: stepIndex },
  }
}
