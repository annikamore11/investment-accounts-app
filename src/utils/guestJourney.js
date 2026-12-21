// Import progress saved on this device before sign-in was required.
const GUEST_KEY = 'journey_guest'

export function readGuestJourney() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(GUEST_KEY)
    return raw ? JSON.parse(raw) : null
  } catch (err) {
    console.error('Could not read guest journey from localStorage:', err)
    return null
  }
}

// Internal navigation bookkeeping, not answers — always present with
// "empty" defaults (0s, []s) that are never === false/null/'', so they'd
// otherwise always look "answered" to the check below.
const PROGRESS_META_FIELDS = new Set(['lastStepInSection', 'sectionCompletion', 'completedSteps', 'staleSteps', 'skippedSteps', 'celebratedTierIds', 'keystoneUnlockSeen', 'budgetFiguresSeen', 'previousMetrics'])

// True once the user has actually answered something, not just opened the app
export function hasAnswers(data) {
  return Object.entries(data || {}).some(([key, value]) => {
    if (PROGRESS_META_FIELDS.has(key)) return false
    return value && typeof value === 'object'
      ? Object.values(value).some(v => v !== false && v !== null && v !== '')
      : value !== '' && value !== null && value !== false
  })
}

// Writing the guest copy. Until now this key was only ever read — progress
// could be *imported* from a device that had it, but nothing in the app
// could put it there, because answering anything required an account
// first. Opening that gate is what these are for: a guest works through
// the sections against localStorage, and signing in later hands the whole
// record to Convex through migrateGuestJourney (see AuthContext.jsx),
// which is why the shape here has to stay { data, section, stepInSection }.
export function writeGuestJourney(data, section = 'budget', stepInSection = 0) {
  if (typeof window === 'undefined') return false
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify({ data, section, stepInSection }))
    return true
  } catch (err) {
    // A full or blocked localStorage (private windows, strict settings)
    // shouldn't take the app down — the session keeps working in memory
    // and the banner asking them to make an account becomes the honest
    // way to not lose it.
    console.error('Could not save guest journey to localStorage:', err)
    return false
  }
}

export function clearGuestJourney() {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(GUEST_KEY)
  } catch (err) {
    console.error('Could not clear guest journey from localStorage:', err)
  }
}

// Whether this device has a guest session at all — the record exists from
// the moment someone taps into the app, before they've answered anything,
// so that reloading the page doesn't drop them back onto the landing page.
export function hasGuestSession() {
  return readGuestJourney() !== null
}
