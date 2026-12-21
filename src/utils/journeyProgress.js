// The progress bookkeeping for a step another answer just invalidated —
// call this from whatever step invalidated it (e.g. WorkAndAge.jsx when
// employment changes), not from the stale step itself. Cleared
// automatically once the step is completed again (see settleStepFields in
// sectionFlow.js). Kept as its own leaf file (no imports) rather than
// living in sections/index.js, since that barrel eagerly imports every
// step component and a step component importing back from it would be
// circular.
//
// Returns the fields rather than writing them, so the caller can merge
// them into the one write for the whole answer — see settleStepFields for
// the same pattern, and clearedIncomeFields in budgetMath.js for why
// per-key writes were a correctness problem and not just a slow one.
// Returns an empty object when there is nothing to change.
export const staleStepFields = (journeyData, sectionId, stepIndex) => {
  const completed = journeyData.completedSteps?.[sectionId] || []
  const stale = journeyData.staleSteps?.[sectionId] || []
  const fields = {}

  if (completed.includes(stepIndex)) {
    fields.completedSteps = {
      ...journeyData.completedSteps,
      [sectionId]: completed.filter((i) => i !== stepIndex),
    }
  }
  if (!stale.includes(stepIndex)) {
    fields.staleSteps = {
      ...journeyData.staleSteps,
      [sectionId]: [...stale, stepIndex],
    }
  }
  return fields
}
