'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CloudOff } from 'lucide-react'

// Shown when a write didn't land. Until this existed, saveJourneyToDatabase
// returned { success: false } and writeGuestJourney returned false and
// nothing read either one — a user could answer their way through a whole
// section with every write failing and see no sign of it, then reload into
// an empty plan. handleStartOver ignored its result the same way, so a
// failed delete cleared the screen and left the plan in the database.
//
// Deliberately not dismissable: the answers are still in memory, so the
// screen looks correct, and that is exactly what makes a quiet failure
// dangerous here. It clears itself the moment a write succeeds.
//
// Pinned rather than in-flow because a failure is just as likely mid-
// section as on the dashboard, and the in-flow slot scrolls away.
const SaveFailureNotice = ({ kind = 'save', isGuest, onRetry }) => {
  const [retrying, setRetrying] = useState(false)
  const isReset = kind === 'reset'

  const retry = async () => {
    setRetrying(true)
    await onRetry()
    setRetrying(false)
  }

  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-20 z-40 md:inset-x-auto md:bottom-6 md:left-1/2 md:w-[32rem] md:-translate-x-1/2"
    >
      <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-lg">
        <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-amber-900">
            {isReset ? 'Your plan wasn’t cleared' : 'Your last answer didn’t save'}
          </p>
          <p className="mt-1 text-sm text-amber-800">
            {isReset
              ? 'Starting over didn’t go through, so your saved plan is still there — it will come back the next time you reload.'
              : isGuest
                ? 'This browser is blocking storage, so what you’ve answered is only on this screen — reloading would lose it. An account keeps it somewhere safer.'
                : 'What you’ve answered is still on this screen, but it won’t be here if you reload or come back on another device.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={retry}
              disabled={retrying}
              className="inline-flex min-h-9 items-center rounded-lg bg-amber-800 px-3 text-sm font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-60"
            >
              {retrying
                ? (isReset ? 'Clearing…' : 'Saving…')
                : (isReset ? 'Try starting over again' : 'Try saving again')}
            </button>
            {isGuest && !isReset && (
              <Link
                href="/login?mode=signup"
                className="inline-flex min-h-9 items-center rounded-lg border border-amber-300 px-3 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100"
              >
                Create an account
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SaveFailureNotice
