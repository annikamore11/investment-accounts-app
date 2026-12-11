'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { api } from '../../../convex/_generated/api'
import { useAuth } from '@/context/AuthContext'
import AppearancePreference from './AppearancePreference'

const inputClass = 'min-h-11 w-full rounded-lg border border-primary-400 bg-white px-3 text-primary-900'

export default function AccountSettings({ preferences }) {
  const { user, loading } = useAuth()

  return (
    <div className="journey-theme dawn-background min-h-screen px-4 pb-12 pt-28 sm:px-6">
      <div className="mx-auto max-w-xl overflow-hidden rounded-2xl bg-primary-50 p-5 text-primary-900 shadow-xl sm:p-8">
        <h1 className="font-display text-3xl font-semibold">{preferences ? 'Preferences' : 'Account settings'}</h1>
        {loading ? (
          <p role="status" className="mt-5 text-primary-700">Loading your account…</p>
        ) : user ? (
          <>
            <nav aria-label="Account pages" className="mt-5 flex flex-wrap gap-2 border-b border-primary-300 pb-3 text-sm font-medium">
              <Link href="/account" aria-current={preferences ? undefined : 'page'} className="rounded-lg px-3 py-2 hover:bg-primary-100 aria-[current=page]:bg-accent-green-100 aria-[current=page]:text-accent-green-900">Profile</Link>
              <Link href="/account?section=preferences" aria-current={preferences ? 'page' : undefined} className="rounded-lg px-3 py-2 hover:bg-primary-100 aria-[current=page]:bg-accent-green-100 aria-[current=page]:text-accent-green-900">Preferences</Link>
            </nav>
            <SettingsForm key={`${user.id}-${preferences}`} user={user} preferences={preferences} />
            {preferences && <AppearancePreference />}
          </>
        ) : (
          <Link href="/login" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-accent-green-600 px-4 font-medium text-white hover:bg-accent-green-700">Sign in to manage your account</Link>
        )}
      </div>
    </div>
  )
}

function SettingsForm({ user, preferences }) {
  const update = useMutation(api.users.updateSettings)
  const currentValue = preferences ? user.startPage : (user.displayName ?? '')
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const value = draft ?? currentValue

  const handleSave = async (event) => {
    event.preventDefault()
    if (saving || !value.trim() || value.trim() === currentValue) return
    setSaving(true)
    setFeedback(null)
    try {
      await update(preferences ? { startPage: value } : { displayName: value.trim() })
      setDraft(null)
      setFeedback({ message: 'Saved.' })
    } catch (error) {
      setFeedback({ error: true, message: error instanceof ConvexError ? error.data : 'We couldn’t save your changes. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  const handleChange = (event) => {
    setDraft(event.target.value)
    setFeedback(null)
  }

  return (
    <form onSubmit={handleSave} className="mt-5 space-y-4">
      {preferences ? (
        <div className="space-y-1.5">
          <label htmlFor="start-page" className="block text-sm font-semibold">Open after sign-in</label>
          <select id="start-page" className={inputClass} value={value} onChange={handleChange} disabled={saving}>
            <option value="journey">Journey</option>
            <option value="home">Home</option>
          </select>
        </div>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor="full-name" className="block text-sm font-semibold">Full name</label>
          <input id="full-name" name="name" autoComplete="name" className={inputClass} value={value} onChange={handleChange} maxLength={100} required disabled={saving} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving || !value.trim() || value.trim() === currentValue} className="min-h-11 rounded-lg bg-accent-green-600 px-4 font-semibold text-white hover:bg-accent-green-700 disabled:opacity-60">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {feedback && <p role={feedback.error ? 'alert' : 'status'} className={`text-sm ${feedback.error ? 'text-rust-700' : 'text-accent-green-700'}`}>{feedback.message}</p>}
      </div>
    </form>
  )
}
