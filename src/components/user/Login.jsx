'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useOauth, useSignInWithGoogle } from '@convex-dev/auth/methods/google/react'
import { useSignInWithUsernamePasskey } from '@convex-dev/auth/methods/username-passkey/react'
import { Fingerprint } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { useAuth } from '@/context/AuthContext'
import { useChrome } from '@/context/ChromeContext'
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

// Same shell for the loading state and the form, so nothing shifts when the
// auth check settles. Navbar hides itself on /login; the wordmark here is the
// only way back to the marketing page, so it stays in both states.
const AuthScreen = ({ children }) => (
  <div className="journey-theme plan-type plan-readable plan-background flex min-h-dvh flex-col items-center justify-center px-5 py-12">
    <Link href="/" aria-label="FundJoi home" className="mb-5 inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plan-action">
      <Image src="/assets/logo/Title.svg" alt="" width={96} height={96} className="brand-logo size-20" />
    </Link>
    {children}
  </div>
)

export default function Login() {
  const { user, loading } = useAuth()
  const { setHideFooter } = useChrome()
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

  // The marketing footer below a full-height, centred sign-in card is just
  // extra scroll under a screen that is meant to be self-contained.
  useEffect(() => {
    setHideFooter(true)
    return () => setHideFooter(false)
  }, [setHideFooter])

  useEffect(() => {
    if (!loading && user) router.replace(signInDestination(next))
  }, [loading, next, user, router])

  const handleGoogleSignIn = async () => {
    setGoogleStartError(false)
    setGooglePending(true)
    try {
      const result = await signInWithGoogle()
      // Starting the flow only ever fails on a developer or environment
      // error — an origin missing from allowedRedirectOrigins, credentials
      // absent — so the cause is the one thing that can lead to a fix. The
      // visitor can't act on it, so it goes to the console, not the page.
      if (result.status === 'error') console.error('Google sign-in could not start.', result.userError?.cause ?? result.userError)
      setGoogleStartError(result.status === 'error')
    } catch (cause) {
      console.error('Google sign-in could not start.', cause)
      setGoogleStartError(true)
    } finally {
      setGooglePending(false)
    }
  }

  if (loading || user) {
    return (
      <AuthScreen>
        <span className="plane-ready-for-takeoff-wrap">
          <PlaneGlyph className="h-9 w-16 text-canvas-subtle plane-ready-for-takeoff" />
        </span>
      </AuthScreen>
    )
  }

  const googleMessage = googleStartError
    ? 'Couldn’t start Google sign-in. Please try again.'
    : flowError && (googleErrors[flowError.error] ?? 'Couldn’t complete Google sign-in. Please try again.')

  return (
    <AuthScreen>
      <div className="plan-surface w-full max-w-md space-y-6 border border-chrome-border text-canvas-text">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-canvas-heading">
            {isSignup ? 'Create your free account' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-canvas-muted">
            {isSignup
              ? 'Your account gives you access to everything on FundJoi, for free.'
              : 'Sign in to pick up your Financial Flight Path where you left off.'}
          </p>
        </div>

        <div>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={Boolean(emailPending) || googlePending}
            aria-busy={googlePending}
            className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-chrome-border bg-chrome px-4 text-base font-semibold text-canvas-heading transition-colors hover:bg-chrome-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plan-action disabled:opacity-50"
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
          {!googlePending && googleMessage && <p role="alert" className="mt-2 text-sm text-plan-warning">{googleMessage}</p>}
        </div>

        <div aria-hidden="true" className="flex items-center gap-3 text-xs font-medium tracking-widest text-canvas-subtle uppercase">
          <span className="h-px flex-1 bg-chrome-border" />
          or
          <span className="h-px flex-1 bg-chrome-border" />
        </div>

        {isLegacyPasskey
          ? <LegacyPasskeyForm disabled={googlePending} />
          : <EmailCodeForm pending={emailPending} setPending={setEmailPending} disabled={googlePending} />}
      </div>
    </AuthScreen>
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="username" className="block text-sm font-medium text-canvas-heading">Username</label>
        <input id="username" name="username" autoComplete="username webauthn" autoCapitalize="none" spellCheck={false} required disabled={pending || disabled} value={username} onChange={(event) => { setUsername(event.target.value); setError(null) }} className="mt-1.5 min-h-12 w-full rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-base text-canvas-heading" />
      </div>
      {message && <p role="alert" className="text-sm text-plan-warning">{message}</p>}
      <button type="submit" disabled={pending || disabled || !username.trim()} className="plan-action w-full rounded-full disabled:opacity-50" >
        <Fingerprint className="size-5" aria-hidden="true" />
        {pending ? 'Waiting for your passkey…' : 'Continue with a passkey'}
      </button>
    </form>
  )
}
