'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, LogOut, UserCog } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

const menuItemClass = 'flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-chrome-hover disabled:opacity-60'

// The desktop profile floats over the dashboard. On small screens it
// scrolls away with the page so it stays clear of the content.
export function ProfileBar({ user, children }) {
  return (
    <div className="plan-type relative z-30 my-3 mr-4 ml-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-2xl border border-chrome-border bg-chrome/85 p-1 shadow-sm backdrop-blur-md sm:mr-6 md:sticky md:top-3">
      {children}
      <AccountMenu user={user} showName />
    </div>
  )
}

// Account and log out, and nothing else: your name, appearance, passkeys,
// starting over and deleting the account all live on the account page,
// which Settings and support at the foot of the rail also points at (see
// AppSidebar.jsx).
export default function AccountMenu({ user, showName = false }) {
  const { signOut } = useAuth()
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
      <summary aria-label={showName ? undefined : `Account menu for ${name}`} className={`flex min-h-11 min-w-11 cursor-pointer items-center rounded-lg text-canvas-heading hover:bg-chrome-hover ${showName ? 'gap-2 px-2' : 'justify-center'}`}>
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-green-200 text-sm font-semibold text-accent-green-900">
          {Array.from(name)[0].toUpperCase()}
        </span>
        {showName && (
          <>
            {/* One line beside the avatar: this sits in a bar, and a
                name that wraps makes the bar grow a second row. */}
            <span className="min-w-0 max-w-32 truncate text-sm font-medium sm:max-w-44">{name}</span>
            <ChevronDown aria-hidden="true" className="ml-auto size-4 shrink-0 text-canvas-muted" />
          </>
        )}
      </summary>
      <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-lg border border-chrome-border bg-chrome p-1.5 text-sm text-canvas-heading shadow-lg">
        {!showName && <p className="mb-1 border-b border-chrome-border px-2 pb-2 pt-1 font-semibold wrap-anywhere">{name}</p>}
        <Link href="/account" onClick={closeMenu} className={menuItemClass}>
          <UserCog className="size-4" aria-hidden="true" /> Account
        </Link>
        <button type="button" onClick={handleSignOut} disabled={signingOut} className={menuItemClass}>
          <LogOut className="size-4" aria-hidden="true" /> {signingOut ? 'Logging out…' : 'Log out'}
        </button>
        {status && <p role="status" className="px-2 py-1.5 text-canvas-text">{status}</p>}
      </div>
    </details>
  )
}
