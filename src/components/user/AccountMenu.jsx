'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAddPasskey } from '@convex-dev/auth/methods/username-passkey/react'
import { ChevronDown, Fingerprint, LogOut, RotateCcw, Settings, SlidersHorizontal } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { useAuth } from '@/context/AuthContext'

const menuItemClass = 'flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-chrome-hover disabled:opacity-60'

export default function AccountMenu({ user, showName = false, inSidebar = false, onStartOver }) {
  const { signOut } = useAuth()
  const { addPasskey, pending } = useAddPasskey(api.auth)
  const router = useRouter()
  const menu = useRef(null)
  const [status, setStatus] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const name = user.displayName || user.username || 'Account'
  const closeMenu = () => { menu.current.open = false }

  useEffect(() => {
    const closeOutside = (event) => {
      if (menu.current?.open && !menu.current.contains(event.target)) menu.current.open = false
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])

  const handleSignOut = async () => {
    setSigningOut(true)
    setStatus('')
    try {
      await signOut()
      router.replace('/')
    } catch {
      setStatus('Couldn’t sign out. Please try again.')
      setSigningOut(false)
    }
  }

  const handleAddPasskey = async () => {
    setStatus('')
    const result = await addPasskey()
    setStatus(result.success ? 'Passkey added.' : 'Couldn’t add a passkey. Please try again.')
  }

  return (
    <details
      ref={menu}
      className="relative min-w-0"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menu.current.open) {
          event.stopPropagation()
          menu.current.open = false
          menu.current.querySelector('summary').focus()
        }
      }}
    >
      <summary aria-label={showName ? undefined : `Account menu for ${name}`} data-sidebar-label={inSidebar && !showName ? name : undefined} className={`flex min-h-11 min-w-11 cursor-pointer items-center rounded-lg text-canvas-heading hover:bg-chrome-hover ${showName ? 'gap-2 px-2' : 'justify-center'}`}>
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-green-200 text-sm font-semibold text-accent-green-900">
          {Array.from(name)[0].toUpperCase()}
        </span>
        {showName && (
          <>
            <span className={`min-w-0 text-sm font-medium wrap-anywhere ${inSidebar ? '' : 'line-clamp-2 max-w-36 sm:max-w-56'}`}>{name}</span>
            <ChevronDown aria-hidden="true" className="ml-auto size-4 shrink-0 text-canvas-muted" />
          </>
        )}
      </summary>
      <div className={`absolute z-50 w-52 rounded-lg border border-chrome-border bg-chrome p-1.5 text-sm text-canvas-heading shadow-lg ${inSidebar ? 'bottom-full left-0 mb-2' : 'right-0 top-full mt-2'}`}>
        {!showName && <p className="mb-1 border-b border-chrome-border px-2 pb-2 pt-1 font-semibold wrap-anywhere">{name}</p>}
        <Link href="/account" onClick={closeMenu} className={menuItemClass}>
          <Settings className="size-4" aria-hidden="true" /> Account settings
        </Link>
        <Link href="/account?section=preferences" onClick={closeMenu} className={menuItemClass}>
          <SlidersHorizontal className="size-4" aria-hidden="true" /> Preferences
        </Link>
        {user.username && (
          <button type="button" onClick={handleAddPasskey} disabled={pending || signingOut} className={menuItemClass}>
            <Fingerprint className="size-4" aria-hidden="true" /> {pending ? 'Waiting for passkey…' : 'Add a passkey'}
          </button>
        )}
        <button type="button" onClick={handleSignOut} disabled={signingOut} className={menuItemClass}>
          <LogOut className="size-4" aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
        {/* Destructive, so it sits below a rule rather than in the run of
            ordinary items — and it's only offered where there's something
            to reset (Home passes the handler; /account doesn't). */}
        {onStartOver && (
          <>
            <hr className="my-1.5 border-chrome-border" />
            <button
              type="button"
              onClick={() => { closeMenu(); onStartOver() }}
              disabled={signingOut}
              className={`${menuItemClass} text-rust-500 hover:bg-rust-50 hover:text-rust-700`}
            >
              <RotateCcw className="size-4" aria-hidden="true" /> Start over
            </button>
          </>
        )}
        {status && <p role="status" className="px-2 py-1.5 text-canvas-text">{status}</p>}
      </div>
    </details>
  )
}
