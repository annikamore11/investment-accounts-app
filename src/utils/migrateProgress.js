// Progress saved before the onboarding was split by section records which
// *index* of a section was done — and those indices no longer mean what
// they used to. The Budget section went from three steps to four (work
// and age moved in front of monthly spending), Emergency Fund, Retirement
// and Investing each lost an intro, and the About You and Welcome
// sections stopped existing. Replaying old indices against new lists
// marks the wrong questions answered: somebody who filled in their
// expenses gets told their expenses are still missing and that their work
// details are done.
//
// So don't remap indices at all — rebuild completion from the answers
// themselves. Every step now declares `isAnswered(journeyData)` (see each
// section's index.jsx), which is the only thing that can't drift: it
// reads the saved answers, which never moved.

import { SECTION_CONFIGS, getSectionSteps } from '@/components/journey/sections'

// Saved data from before the split still carries these keys. Their
// presence is what marks a document as needing the rebuild; absence means
// it was written by the current code and must be left alone, since a
// deliberately skipped step would otherwise be "rebuilt" into either
// answered or unanswered on every single load.
const LEGACY_SECTION_KEYS = ['welcome', 'aboutYou']

export const hasLegacyProgress = (journeyData) => {
  const maps = [journeyData?.completedSteps, journeyData?.lastStepInSection, journeyData?.sectionCompletion]
  return maps.some((map) => map && LEGACY_SECTION_KEYS.some((key) => key in map))
}

export const rebuildProgressFromAnswers = (journeyData) => {
  const completedSteps = {}
  const sectionCompletion = {}
  const lastStepInSection = {}

  SECTION_CONFIGS.forEach((section) => {
    const steps = getSectionSteps(section, journeyData)
    const completed = steps
      .map((step, index) => (step.isAnswered?.(journeyData) ? index : -1))
      .filter((index) => index >= 0)

    completedSteps[section.id] = completed.map((index) => steps[index].progressIndex ?? index)
    sectionCompletion[section.id] = steps.length > 0 && completed.length === steps.length
    // Resume at the first gap rather than wherever they happened to stop
    // in the old flow, which was a position in a list that's gone.
    const firstGap = steps.findIndex((_, index) => !completed.includes(index))
    const resume = firstGap >= 0 ? firstGap : Math.max(0, steps.length - 1)
    lastStepInSection[section.id] = steps[resume]?.progressIndex ?? resume
  })

  return {
    completedSteps,
    sectionCompletion,
    lastStepInSection,
    // Both of these were keyed by the old sections too, and neither
    // survives the move: a step flagged stale was flagged against a list
    // that no longer exists, and nobody had skipped anything yet because
    // skipping didn't exist.
    staleSteps: Object.fromEntries(SECTION_CONFIGS.map((s) => [s.id, []])),
    skippedSteps: Object.fromEntries(SECTION_CONFIGS.map((s) => [s.id, []])),
  }
}
