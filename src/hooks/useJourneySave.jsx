import { useEffect } from 'react'
import { useConvex } from 'convex/react'
import { saveJourneyToDatabase } from '@/utils/JourneyStorage'

const SAVE_DEBOUNCE_MS = 1000

/**
 * Debounced auto-save of the signed-in user's journey to Convex.
 *
 * `enabled` must stay false until the caller has finished loading saved
 * progress — otherwise the initial empty state would overwrite it.
 */
export const useJourneySave = ({ journeyData, currentSection, currentStepInSection, enabled }) => {
  const convex = useConvex()

  useEffect(() => {
    if (!enabled) return

    const save = () => saveJourneyToDatabase(convex, journeyData, currentSection, currentStepInSection)

    let timeoutId = setTimeout(() => {
      timeoutId = null
      save()
    }, SAVE_DEBOUNCE_MS)

    // Don't lose the last change if the tab closes before the debounce fires
    const flush = () => {
      if (timeoutId === null) return
      clearTimeout(timeoutId)
      timeoutId = null
      save()
    }
    window.addEventListener('pagehide', flush)

    return () => {
      if (timeoutId !== null) clearTimeout(timeoutId)
      window.removeEventListener('pagehide', flush)
    }
  }, [convex, enabled, journeyData, currentSection, currentStepInSection])
}
