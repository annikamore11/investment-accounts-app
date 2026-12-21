'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useConvex, useMutation, useQuery } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useAddPasskey } from '@convex-dev/auth/methods/username-passkey/react'
import { Check, Fingerprint, Monitor, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { useAuth } from '@/context/AuthContext'
import { useChrome } from '@/context/ChromeContext'
import { useTheme } from '@/context/ThemeContext'
import { deleteJourneyFromDatabase } from '@/utils/JourneyStorage'
import { getPaycheckPlanState } from '@/utils/paycheckPlan'
import { getAllSectionStates } from '@/utils/sectionFlow'
import AppSidebar, { useSidebarPin } from '../AppSidebar'
import { ProfileBar } from './AccountMenu'
import PlaneGlyph from '../PlaneGlyph'

const inputClass = 'min-h-12 w-full rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-base text-canvas-heading'
const secondaryButton = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-chrome-border bg-chrome px-4 text-sm font-medium text-canvas-heading transition-colors hover:bg-chrome-hover disabled:opacity-50'

// One page, not two. Profile and Preferences were a tab bar over four
// controls between them, which is a navigation decision asked of somebody
// who came here to change one thing. Every section is a plan-surface panel
// in the same column, ordered by how often it gets touched: name, then
// appearance, then signing in, then the two that destroy something.
export default function AccountSettings() {
  const { user, loading } = useAuth()
  const { setHideFooter } = useChrome()
  const router = useRouter()
  const { isOpen, toggle } = useSidebarPin()

  // Same reason the app shell does it: this page owns the whole viewport
  // and has its own scroll pane, so the marketing footer below it is height
  // nothing can reach (see ChromeContext.jsx).
  useEffect(() => {
    setHideFooter(true)
    return () => setHideFooter(false)
  }, [setHideFooter])
  // The rail reads the same section notes here as it does inside the app,
  // so moving between the two doesn't change what the menu says.
  const doc = useQuery(api.journey.get, user ? {} : 'skip')
  // No notes rather than wrong ones while the query resolves: an empty list
  // leaves every row showing just its label, where an empty journey would
  // briefly tell them all four sections still need setting up.
  const sectionStates = doc === undefined ? [] : getAllSectionStates(doc?.journeyData ?? {})

  // The rail's rows are app destinations and the app lives at "/", which is
  // a different route from this one — so they navigate rather than setting
  // state. Home reads ?topic= once on mount (see Home.jsx).
  const goToTopic = (topicId) => router.push(topicId ? `/?topic=${topicId}` : '/')

  return (
    <div className="journey-theme plan-shell plan-readable plan-background relative isolate grid h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:grid-cols-[auto_minmax(0,1fr)]">
      <AppSidebar
        currentSection="/account"
        user={user}
        isOpen={isOpen}
        onToggle={toggle}
        sectionStates={sectionStates}
        automationUnlocked={!!getPaycheckPlanState(doc?.journeyData ?? {}, sectionStates).confirmedPlan}
        onGoToTopic={goToTopic}
        onDashboardClick={() => router.push('/')}
      />

      <div className="row-span-2 min-h-0 min-w-0 max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]">
        <div className="h-full scroll-pt-20 overflow-y-auto overscroll-contain">
          {user ? (
            <ProfileBar user={user} />
          ) : (
            <div className="h-4" />
          )}
          <div className="plan-type mx-auto max-w-3xl px-4 pt-1 pb-16 sm:px-6 md:px-8">
            <header className="mb-6">
              <h1 className="text-3xl font-semibold tracking-tight text-canvas-heading md:text-4xl">Account</h1>
              <p className="mt-2 text-sm leading-relaxed text-canvas-muted">
                Your name, how FundJoi looks, and what happens to your data.
              </p>
            </header>

            {loading ? (
              <p role="status" className="flex items-center gap-3 text-sm text-canvas-muted">
                <span className="plane-ready-for-takeoff-wrap">
                  <PlaneGlyph className="h-5 w-9 text-canvas-subtle plane-ready-for-takeoff" />
                </span>
                Loading your account…
              </p>
            ) : user ? (
              <div className="space-y-5">
                <NameSection user={user} />
                <AppearanceSection />
                <PasskeySection user={user} />
                <StartOverSection />
                <DeleteAccountSection />
              </div>
            ) : (
              <Link href="/login" className="plan-action">Sign in to manage your account</Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const Panel = ({ title, description, children, tone }) => (
  <section className={`plan-surface ${tone === 'danger' ? 'border border-plan-warning/35' : ''}`}>
    <h2 className="text-lg font-semibold tracking-tight text-canvas-heading">{title}</h2>
    {description && <p className="mt-1 max-w-prose text-sm leading-relaxed text-canvas-muted">{description}</p>}
    <div className="mt-4">{children}</div>
  </section>
)

const Feedback = ({ feedback }) => feedback && (
  <p role={feedback.error ? 'alert' : 'status'} className={`text-sm ${feedback.error ? 'text-plan-warning' : 'text-plan-action'}`}>
    {feedback.message}
  </p>
)

function NameSection({ user }) {
  const update = useMutation(api.users.updateSettings)
  const saved = user.displayName ?? ''
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const value = draft ?? saved
  const unchanged = value.trim() === saved

  const handleSave = async (event) => {
    event.preventDefault()
    if (saving || !value.trim() || unchanged) return
    setSaving(true)
    setFeedback(null)
    try {
      await update({ displayName: value.trim() })
      setDraft(null)
      setFeedback({ message: 'Saved.' })
    } catch (error) {
      setFeedback({ error: true, message: error instanceof ConvexError ? error.data : 'We couldn’t save your changes. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title="Your name" description="What FundJoi calls you across the app.">
      <form onSubmit={handleSave} className="space-y-3">
        <div>
          <label htmlFor="full-name" className="block text-sm font-medium text-canvas-heading">Full name</label>
          <input
            id="full-name"
            name="name"
            autoComplete="name"
            className={`${inputClass} mt-1.5 max-w-sm`}
            value={value}
            onChange={(event) => { setDraft(event.target.value); setFeedback(null) }}
            maxLength={100}
            required
            disabled={saving}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving || !value.trim() || unchanged} className={secondaryButton}>
            {saving ? 'Saving…' : 'Save name'}
          </button>
          <Feedback feedback={feedback} />
        </div>
      </form>
    </Panel>
  )
}

const APPEARANCES = [
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'light', label: 'Light', Icon: Sun },
]

// Two choices, both worth showing at once, and the change is instant — so
// they are two radios you can see rather than a dropdown you have to open
// to find out what the options are. The selected one is never marked by
// colour alone: it takes a check and a heavier label as well as the fill
// (the same rule OptionGrid.jsx follows for the journey's questions).
function AppearanceSection() {
  const { theme, changeTheme } = useTheme()

  return (
    <Panel title="Appearance" description="Applies straight away and is remembered in this browser.">
      <fieldset>
        <legend className="sr-only">Appearance</legend>
        <div className="flex max-w-sm gap-2">
          {APPEARANCES.map(({ value, label, Icon }) => (
            <label
              key={value}
              className="flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-chrome-border bg-chrome px-3 text-sm text-canvas-heading transition-colors hover:bg-chrome-hover has-checked:border-plan-action has-checked:bg-plan-highlight-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-plan-action"
            >
              <input
                type="radio"
                name="appearance"
                value={value}
                checked={theme === value}
                onChange={() => changeTheme(value)}
                className="peer sr-only"
              />
              <Icon className="size-4 shrink-0 text-canvas-muted peer-checked:text-canvas-heading" aria-hidden="true" />
              <span className="peer-checked:font-semibold">{label}</span>
              {/* Kept in the layout either way, so choosing one doesn't
                  resize both segments. */}
              <Check className="size-4 shrink-0 text-plan-action opacity-0 peer-checked:opacity-100" aria-hidden="true" />
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-canvas-muted">
        <Monitor className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Set per browser, not per account — choose again on another device.
      </p>
    </Panel>
  )
}

// Adding a passkey used to hang off the avatar menu, which is down to
// profile and log out now.
function PasskeySection({ user }) {
  const { addPasskey, pending } = useAddPasskey(api.auth)
  const [feedback, setFeedback] = useState(null)
  if (!user.username) return null

  const handleAddPasskey = async () => {
    setFeedback(null)
    const result = await addPasskey()
    setFeedback(result.success
      ? { message: 'Passkey added.' }
      : { error: true, message: 'We couldn’t add a passkey. Please try again.' })
  }

  return (
    <Panel title="Signing in" description="A passkey lets you sign in with your face, fingerprint or screen lock instead of a password.">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={handleAddPasskey} disabled={pending} className={secondaryButton}>
          <Fingerprint className="size-4" aria-hidden="true" />
          {pending ? 'Waiting for passkey…' : 'Add a passkey'}
        </button>
        <Feedback feedback={feedback} />
      </div>
    </Panel>
  )
}

// Two steps for anything that destroys something: the button arms it, the
// confirm does it. Both of the panels below use it, so neither can be set
// off by a cursor brushing past a single control.
function DestructiveAction({ armLabel, ArmIcon, question, confirmLabel, busyLabel, onConfirm }) {
  const [confirming, setConfirming] = useState(false)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)

  const handleConfirm = async () => {
    setRunning(true)
    setError(null)
    const message = await onConfirm()
    if (message) {
      setError(message)
      setRunning(false)
    }
    // No success branch: a successful run navigates away from this page.
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-plan-warning/50 px-4 text-sm font-medium text-plan-warning transition-colors hover:bg-plan-warning/10"
      >
        <ArmIcon className="size-4" aria-hidden="true" />
        {armLabel}
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-plan-warning/50 bg-chrome p-4">
      <p className="text-sm font-medium text-canvas-heading">{question}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={running}
          className="inline-flex min-h-11 items-center rounded-lg bg-plan-action-warning px-4 text-sm font-semibold text-canvas-heading transition-opacity hover:opacity-85 disabled:opacity-50"
        >
          {running ? busyLabel : confirmLabel}
        </button>
        <button type="button" onClick={() => setConfirming(false)} disabled={running} className={secondaryButton}>
          Cancel
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-plan-warning">{error}</p>}
    </div>
  )
}

function StartOverSection() {
  const convex = useConvex()
  const router = useRouter()

  return (
    <Panel
      title="Start over"
      description="Deletes every answer you’ve given and takes your plan back to the first question. Your account stays."
    >
      <DestructiveAction
        armLabel="Start over"
        ArmIcon={RotateCcw}
        question="Delete all your answers and start again?"
        confirmLabel="Yes, start over"
        busyLabel="Deleting…"
        onConfirm={async () => {
          // Checked, not fired and forgotten: a failed delete would
          // otherwise send them back to a plan that is still all there.
          const { success } = await deleteJourneyFromDatabase(convex)
          if (!success) return 'We couldn’t delete your answers. Please try again.'
          router.replace('/')
          return null
        }}
      />
    </Panel>
  )
}

function DeleteAccountSection() {
  const deleteAccount = useMutation(api.users.deleteAccount)
  const { signOut } = useAuth()
  const router = useRouter()

  return (
    <Panel
      tone="danger"
      title="Delete your account"
      description="Removes your account, your answers and every way you sign in. This can’t be undone, and we can’t get any of it back for you."
    >
      <DestructiveAction
        armLabel="Delete my account"
        ArmIcon={Trash2}
        question="Permanently delete your account and everything in it?"
        confirmLabel="Yes, delete my account"
        busyLabel="Deleting…"
        onConfirm={async () => {
          try {
            await deleteAccount()
          } catch {
            return 'We couldn’t delete your account. Please try again.'
          }
          // The account is gone either way at this point, so a failure to
          // tidy up the local session is not something to stop on — the
          // reload clears it.
          try { await signOut() } catch { /* already revoked server-side */ }
          router.replace('/')
          return null
        }}
      />
    </Panel>
  )
}
