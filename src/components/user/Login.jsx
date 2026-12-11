'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { useOauth, useSignInWithGoogle } from '@convex-dev/auth/methods/google/react'
import { useSignInWithUsernamePasskey } from '@convex-dev/auth/methods/username-passkey/react'
import { Fingerprint } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { useAuth } from '@/context/AuthContext'
import { signInDestination } from '@/utils/signInRedirect'
import PlaneGlyph from '../PlaneGlyph'
import EmailCodeForm from './EmailCodeForm'

const passkeyErrors = {
  CEREMONY_ABORTED: 'The passkey prompt was closed. Try again when you’re ready.',
  CHALLENGE_EXPIRED: 'The passkey prompt expired. Please try again.',
  UNKNOWN_CREDENTIAL: 'Use a device or password manager that has your FundJoi passkey.',
  USERNAME_HAS_INVALID_CHARACTERS: 'That username contains unsupported characters. Try a different username.',
  USERNAME_TAKEN: 'That username was just taken. Try again or choose another.',
  WEBAUTHN_UNSUPPORTED: 'This browser does not support passkeys. Try a recent version of Chrome, Safari, or Firefox.',
}

const googleErrors = {
  ACCESS_DENIED: 'Google sign-in was canceled.',
  EXPIRED: 'Google sign-in expired. Please try again.',
  INVALID_FLOW: 'This Google sign-in link is no longer valid. Please start again.',
}

export default function Login() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const search = useSearchParams()
  const isSignup = search.get('mode') === 'signup'
  const isLegacyPasskey = search.get('method') === 'passkey'
  const next = search.get('next')
  const { signIn: signInWithGoogle } = useSignInWithGoogle(api.auth)
  const { flowError } = useOauth()
  const [emailPending, setEmailPending] = useState(null)
  const [googlePending, setGooglePending] = useState(false)
  const [googleStartError, setGoogleStartError] = useState(false)

  useEffect(() => {
    if (!loading && user) router.replace(signInDestination(next, user.startPage))
  }, [loading, next, user, router])

  const handleGoogleSignIn = async () => {
    setGoogleStartError(false)
    setGooglePending(true)
    try {
      const result = await signInWithGoogle()
      setGoogleStartError(result.status === 'error')
    } catch {
      setGoogleStartError(true)
    } finally {
      setGooglePending(false)
    }
  }

  if (loading || user) {
    return (
      <div className="journey-theme flex min-h-screen items-center justify-center dawn-background">
        <span className="plane-ready-for-takeoff-wrap">
          <PlaneGlyph className="h-9 w-16 text-canvas-muted plane-ready-for-takeoff" />
        </span>
      </div>
    )
  }

  const googleMessage = googleStartError
    ? 'Couldn’t start Google sign-in. Please try again.'
    : flowError && (googleErrors[flowError.error] ?? 'Couldn’t complete Google sign-in. Please try again.')

  return (
    <div className="journey-theme dawn-background flex min-h-screen items-center justify-center px-3 pb-12 pt-24 sm:px-6">
      <div className="w-full max-w-md space-y-5 rounded-2xl bg-primary-50 px-4 py-6 text-primary-900 shadow-xl sm:p-8">
        <div>
          <h1 className="font-display text-2xl font-semibold">{isSignup ? 'Create your free account' : 'Continue your Financial Flight Path'}</h1>
          {isSignup && <p className="mt-2 text-sm text-primary-700">Your account gives you access to everything on FundJoi, for free.</p>}
        </div>
        <div>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={Boolean(emailPending) || googlePending}
            aria-busy={googlePending}
            className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-primary-500 bg-white px-3 font-semibold text-primary-900 transition hover:border-accent-green-600 hover:shadow-sm disabled:opacity-60"
          >
            <Image
              src="/assets/logo/google-g.png"
              alt=""
              width={200}
              height={204}
              className="size-[18px] shrink-0 object-contain"
              unoptimized
            />
            {googlePending ? 'Connecting to Google…' : 'Continue with Google'}
          </button>
          {!googlePending && googleMessage && <p role="alert" className="mt-2 text-sm text-rust-700">{googleMessage}</p>}
        </div>
        {isLegacyPasskey
          ? <LegacyPasskeyForm disabled={googlePending} />
          : <EmailCodeForm pending={emailPending} setPending={setEmailPending} disabled={googlePending} />}
      </div>
    </div>
  )
}

// Existing passkey accounts can still recover their saved journeys at
// /login?method=passkey while the default form uses email verification.
function LegacyPasskeyForm({ disabled }) {
  const { signIn, pending, autofill } = useSignInWithUsernamePasskey(api.auth)
  const [username, setUsername] = useState('')
  const [error, setError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (disabled || pending) return
    setError(null)
    const result = await signIn({ username: username.trim() })
    if (result.status === 'error') setError(result.userError)
  }

  const failure = error ?? autofill.lastError
  let message = failure && (passkeyErrors[failure.error] ?? 'We couldn’t complete passkey sign-in. Please try again.')
  if (failure?.error === 'USERNAME_TOO_SHORT') message = `Use at least ${failure.minimumLength} characters for your username.`
  if (failure?.error === 'USERNAME_TOO_LONG') message = `Use at most ${failure.maximumLength} characters for your username.`

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t border-primary-300 pt-4">
      <div>
        <label htmlFor="username" className="block text-sm font-semibold">Username</label>
        <input id="username" name="username" autoComplete="username webauthn" autoCapitalize="none" spellCheck={false} required disabled={pending || disabled} value={username} onChange={(event) => { setUsername(event.target.value); setError(null) }} className="mt-1.5 min-h-11 w-full rounded-lg border border-primary-400 bg-white px-3 text-primary-900" />
      </div>
      {message && <p role="alert" className="text-sm text-rust-700">{message}</p>}
      <button type="submit" disabled={pending || disabled || !username.trim()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent-green-600 px-4 font-semibold text-white hover:bg-accent-green-700 disabled:opacity-60">
        <Fingerprint className="size-5" aria-hidden="true" />
        {pending ? 'Waiting for your passkey…' : 'Continue with a passkey'}
      </button>
    </form>
  )
}
