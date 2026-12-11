// Un-marks a step as completed and flags it as stale — call this from
// whatever step invalidated it (e.g. Employment.jsx when employment
// changes), not from the stale step itself. Cleared automatically once the
// step is completed again (see nextStep in JourneyFlow.jsx). Kept as its
// own leaf file (no imports) rather than living in sections/index.js, since
// that barrel eagerly imports every step component and a step component
// importing back from it would be circular.
export const markStepStale = (journeyData, updateJourneyData, sectionId, stepIndex) => {
  const completed = journeyData.completedSteps[sectionId] || []
  if (completed.includes(stepIndex)) {
    updateJourneyData('completedSteps', {
      ...journeyData.completedSteps,
      [sectionId]: completed.filter((i) => i !== stepIndex),
    })
  }
  const stale = journeyData.staleSteps?.[sectionId] || []
  if (!stale.includes(stepIndex)) {
    updateJourneyData('staleSteps', {
      ...journeyData.staleSteps,
      [sectionId]: [...stale, stepIndex],
    })
  }
}
