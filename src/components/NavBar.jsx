'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import AccountMenu from './user/AccountMenu'
import GuestSaveBanner from './GuestSaveBanner'

export default function Navbar() {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  // Screens that draw their own chrome: /login has its own wordmark, and
  // /account mounts the app's rail and profile bar (see AccountSettings.jsx).
  // A fixed marketing bar on top of either only competes with them.
  const ownsChrome = pathname === '/' || pathname === '/journey' || pathname === '/login' || pathname === '/account'
  if (loading || ownsChrome) return null
  return <SiteHeader user={user} landing={pathname === '/about'} />
}

export function SiteHeader({ user, landing, appOrigin = '' }) {
  return (
    <nav aria-label="Main" className="journey-theme fixed inset-x-0 top-0 z-50 border-b border-chrome-border bg-chrome">
      <div className={`mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 sm:px-8 lg:px-12 ${landing ? 'h-20 sm:h-24' : 'h-[72px]'}`}>
        <Link href={appOrigin || '/'} aria-label="Monjoy home" className="flex h-full shrink-0 items-center overflow-hidden">
          <Image src="/assets/logo/Title.svg" alt="" width={96} height={96} className="brand-logo size-20 sm:size-24" />
        </Link>
        {user ? <AccountMenu user={user} showName /> : <GuestSaveBanner appOrigin={appOrigin} />}
      </div>
    </nav>
  )
}
