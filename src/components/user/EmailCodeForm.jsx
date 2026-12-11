'use client'

import { useState } from 'react'
import { ConvexHttpClient } from 'convex/browser'
import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useAuthActions } from '@convex-dev/auth/react'
import { Mail } from 'lucide-react'
import { api } from '../../../convex/_generated/api'

const signInClient = new ConvexHttpClient('/auth/signin?path=', { skipConvexDeploymentUrlCheck: true })
const codeFormat = /^[A-Za-z0-9_-]{43}$/
const inputClass = 'mt-1.5 min-h-11 w-full rounded-lg border border-primary-400 bg-white px-3 text-primary-900'

export default function EmailCodeForm({ pending, setPending, disabled }) {
  const { setSession } = useAuthActions()
  const sendEmailCode = useMutation(api.auth.sendEmailMagicLink)
  const [email, setEmail] = useState('')
  const [browserSecret, setBrowserSecret] = useState(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const busy = Boolean(disabled || pending)

  const requestCode = async () => {
    setPending('send')
    setError(null)
    try {
      const result = await sendEmailCode({ email: email.trim() })
      if (result.success) {
        setBrowserSecret(result.browserSecret)
        setCode('')
      } else if (result.userError.error === 'RATE_LIMITED') {
        const seconds = Math.ceil(result.userError.retryAfterMs / 1000)
        setError(`Too many requests. Try again in ${seconds} seconds.`)
      } else {
        setError('Enter a valid email address.')
      }
    } catch (error) {
      setError(error instanceof ConvexError && error.data === 'EMAIL_DELIVERY_UNAVAILABLE'
        ? 'Email sign-in is temporarily unavailable. You can continue with Google.'
        : 'We couldn’t send a code. Please try again.')
    } finally {
      setPending(null)
    }
  }

  const verifyCode = async () => {
    const emailCode = code.trim()
    if (!codeFormat.test(emailCode)) {
      setError('Copy and paste the full verification code from your email.')
      return
    }
    setPending('verify')
    setError(null)
    try {
      const result = await signInClient.mutation(api.auth.signInWithEmailMagicLink, { emailCode, browserSecret })
      if (result.status === 'complete') {
        await setSession(result.tokens)
      } else {
        setError(result.userError.error === 'INCORRECT_CODE'
          ? 'That code didn’t match. Use the code from the latest email.'
          : 'That code has expired or already been used. Request a new one.')
      }
    } catch {
      setError('We couldn’t verify the code. Please try again.')
    } finally {
      setPending(null)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!busy) void (browserSecret ? verifyCode() : requestCode())
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t border-primary-300 pt-4">
      {browserSecret ? (
        <div>
          <p role="status" className="mb-3 break-words text-sm text-primary-700">Copy the verification code sent to {email}.</p>
          <label htmlFor="email-code" className="block text-sm font-semibold">Verification code</label>
          <input id="email-code" name="email-code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required disabled={busy} value={code} onChange={(event) => setCode(event.target.value)} className={`${inputClass} font-mono`} />
        </div>
      ) : (
        <div>
          <label htmlFor="email" className="block text-sm font-semibold">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required disabled={busy} value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rust-700">{error}</p>}
      <button type="submit" disabled={busy || (browserSecret ? !code.trim() : !email.trim())} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent-green-600 px-4 font-semibold text-white hover:bg-accent-green-700 disabled:opacity-60">
        <Mail className="size-5" aria-hidden="true" />
        {pending === 'send' ? 'Sending code…' : pending === 'verify' ? 'Verifying…' : browserSecret ? 'Verify code' : 'Send verification code'}
      </button>
      {browserSecret && (
        <div className="flex flex-wrap justify-between gap-2 text-sm font-medium text-accent-green-700">
          <button type="button" disabled={busy} onClick={() => { setBrowserSecret(null); setCode(''); setError(null) }} className="min-h-10 hover:underline disabled:opacity-60">Change email</button>
          <button type="button" disabled={busy} onClick={requestCode} className="min-h-10 hover:underline disabled:opacity-60">Resend code</button>
        </div>
      )}
    </form>
  )
}
