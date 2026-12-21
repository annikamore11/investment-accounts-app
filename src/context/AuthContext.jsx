'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { useAuthActions } from '@convex-dev/auth/react'
import { useConvex, useConvexAuth, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { loadJourneyFromDatabase, saveJourneyToDatabase } from '@/utils/JourneyStorage'
import { KEYSTONE_SECTION_ID } from '@/utils/sectionFlow'
import { readGuestJourney, writeGuestJourney, hasAnswers, hasGuestSession } from '@/utils/guestJourney'

const AuthContext = createContext(null)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

// A guest's in-progress journey lives in localStorage; the first time this
// browser sees a signed-in user, move it into their account — but only if
// they don't already have a saved journey.
//
// If the account DOES already have a saved journey, the guest progress is
// a real conflict, not something to silently throw away: this returns it
// as `conflict` instead, and the caller is responsible for asking the user
// which copy to keep (see resolveConflict* below).
//
// Only clears the local guest copy once it's actually confirmed saved (or
// the user has explicitly chosen to discard it) — otherwise a failed write
// (e.g. Convex wasn't authenticated yet) would silently and permanently
// lose the only copy of the user's progress.
const migrateGuestJourney = async (convex, isCurrent) => {
  const guest = readGuestJourney()
  if (!guest || !hasAnswers(guest.data)) {
    localStorage.removeItem('journey_guest')
    return { conflict: null }
  }

  const { success: loaded, data: existing } = await loadJourneyFromDatabase(convex)
  if (!loaded || !isCurrent()) return { conflict: null }
  if (existing) {
    return {
      conflict: {
        guest,
        existingLastUpdated: existing.last_updated,
      },
    }
  }

  const { success } = await saveJourneyToDatabase(convex, guest.data, guest.section || KEYSTONE_SECTION_ID, guest.stepInSection || 0)
  if (success && isCurrent()) {
    localStorage.removeItem('journey_guest')
  }
  // else: leave journey_guest in place so the next sign-in retries instead
  // of the progress just vanishing.
  return { conflict: null }
}

export const AuthProvider = ({ children }) => {
  const convex = useConvex()
  const { signOut: clearSession } = useAuthActions()
  const { isLoading, isAuthenticated } = useConvexAuth()
  const currentUser = useQuery(api.users.current, isAuthenticated ? {} : 'skip')
  const user = currentUser ?? null
  const userId = user?.id
  const [migration, setMigration] = useState(null)
  const conflict = userId && migration?.userId === userId ? migration.conflict : null
  const migrating = Boolean(userId && (migration?.userId !== userId || conflict))
  // Whether a signed-out visitor is working in the app rather than looking
  // at the landing page. It lives here, not in Home, because the global
  // Navbar needs the same answer: it hides itself over the app shell, and
  // "the app shell is showing" no longer means "there's a user".
  //
  // Read lazily instead of in an effect, which is safe only because every
  // consumer waits on `loading` first — true both server-side and on the
  // first client render — so nothing reads this until after hydration.
  const [guestStarted, setGuestStarted] = useState(
    () => typeof window !== 'undefined' && hasGuestSession()
  )

  // Entering the app without an account. The record is written before the
  // flag flips so a reload lands back in the app rather than on the
  // landing page: on this device, the record's existence *is* the session.
  const startGuestSession = (initialData) => {
    writeGuestJourney(initialData)
    setGuestStarted(true)
  }

  const signOut = async () => {
    await convex.mutation(api.auth.revokeCurrentSession, {})
    await clearSession()
    // Signing in consumed the guest record (see migrateGuestJourney), so
    // without this the flag outlives the data it stood for and signing out
    // would drop them into an empty guest session instead of the landing
    // page.
    setGuestStarted(hasGuestSession())
  }

  useEffect(() => {
    if (!userId) return
    let isCurrent = true
    migrateGuestJourney(convex, () => isCurrent).then(({ conflict }) => {
      if (isCurrent) setMigration({ userId, conflict })
    })
    return () => { isCurrent = false }
  }, [convex, userId])

  // User chose to keep the answers they just gave as a guest: overwrite
  // the account's existing saved journey with them.
  const resolveConflictKeepGuest = async () => {
    if (!conflict) return
    const { data, section, stepInSection } = conflict.guest
    const { success } = await saveJourneyToDatabase(convex, data, section || KEYSTONE_SECTION_ID, stepInSection || 0)
    if (success) {
      localStorage.removeItem('journey_guest')
      setMigration({ userId, conflict: null })
    }
    // else: leave the conflict up so the user can retry rather than losing
    // either copy to a transient error.
  }

  // User chose to keep what was already saved on their account: the guest
  // copy is discarded, matching the old (silent) behavior.
  const resolveConflictKeepExisting = () => {
    if (!conflict) return
    localStorage.removeItem('journey_guest')
    setMigration({ userId, conflict: null })
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading: isLoading || (isAuthenticated && currentUser === undefined),
        signOut,
        migrating,
        guestStarted,
        startGuestSession,
      }}
    >
      {children}
      {conflict && (
        <GuestConflictModal
          existingLastUpdated={conflict.existingLastUpdated}
          onKeepGuest={resolveConflictKeepGuest}
          onKeepExisting={resolveConflictKeepExisting}
        />
      )}
    </AuthContext.Provider>
  )
}

// Shown when signing in finds unsaved guest progress AND an existing saved
// account journey — the two are irreconcilable (this app has no per-field
// merge), so the user picks which one survives rather than one silently
// clobbering the other.
const GuestConflictModal = ({ existingLastUpdated, onKeepGuest, onKeepExisting }) => {
  const [resolving, setResolving] = useState(null)

  const handle = async (which, action) => {
    setResolving(which)
    await action()
    setResolving(null)
  }

  const savedWhen = existingLastUpdated
    ? new Date(existingLastUpdated).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : null

  return (
    <div className="journey-theme fixed inset-0 bg-primary-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-primary-50 rounded-2xl shadow-xl max-w-md w-full p-6">
        <h3 className="text-xl font-bold text-primary-900 mb-2">Keep which progress?</h3>
        <p className="text-primary-600 mb-6">
          You answered some questions on this device before signing in, but this account
          already has a saved plan{savedWhen ? ` from ${savedWhen}` : ''}. Keeping your saved
          plan will discard what you just answered; using your new answers will replace your
          saved plan with them.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => handle('existing', onKeepExisting)}
            disabled={resolving !== null}
            className="flex-1 px-4 py-2 border border-primary-300 text-primary-700 rounded-lg hover:bg-primary-100 transition-colors disabled:opacity-60"
          >
            {resolving === 'existing' ? 'Keeping…' : 'Keep my saved plan'}
          </button>
          <button
            onClick={() => handle('guest', onKeepGuest)}
            disabled={resolving !== null}
            className="flex-1 px-4 py-2 bg-accent-green-600 text-white rounded-lg hover:bg-accent-green-700 transition-colors disabled:opacity-60"
          >
            {resolving === 'guest' ? 'Saving…' : 'Use my new answers'}
          </button>
        </div>
      </div>
    </div>
  )
}
