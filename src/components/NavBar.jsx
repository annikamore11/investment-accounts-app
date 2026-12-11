'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { Menu, X } from 'lucide-react'
import AccountMenu from './user/AccountMenu'

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false)
  const { user } = useAuth()
  const pathname = usePathname()
  const isHomeDashboard = pathname === '/' && !!user
  if (pathname === '/journey' || isHomeDashboard) return null

  return (
    <nav className="journey-theme bg-chrome z-50 fixed top-0 left-0 right-0 border-b border-chrome-border">
      <div className="w-full mx-auto px-8 pt-2">
        <div className="flex justify-between h-16">
          <div className="flex shrink-0 items-center">
            <Link href="/" className="flex items-center space-x-2">
              <img
                src="/assets/logo/Title.svg"
                alt="FundJoi"
                className="brand-logo h-20 w-auto object-contain"
              />
            </Link>
          </div>

          <div className="flex min-w-0 items-center gap-2 md:gap-4">
            {user ? (
              <AccountMenu user={user} showName />
            ) : (
              <>
                <div className="hidden items-center gap-4 md:flex">
                  <Link
                    href="/login"
                    className="px-5 py-2 rounded-lg text-sm border border-amber-500 text-canvas-accent hover:bg-amber-500 hover:text-primary-900 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/login?mode=signup"
                    className="px-5 py-2 rounded-lg text-sm font-semibold bg-amber-500 text-primary-900 hover:bg-amber-600 transition-colors"
                  >
                    Sign Up Free
                  </Link>
                </div>
                <button
                  onClick={() => setIsOpen(!isOpen)}
                  aria-label={isOpen ? 'Close menu' : 'Open menu'}
                  aria-expanded={isOpen}
                  className="min-h-11 min-w-11 flex items-center justify-center -mr-2 text-canvas-text hover:text-canvas-heading md:hidden"
                >
                  {isOpen ? (
                    <X className="h-6 w-6" />
                  ) : (
                    <Menu className="h-6 w-6" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation (signed-out only) */}
      {isOpen && !user && (
        <div className="md:hidden bg-chrome-panel border-t border-chrome-border">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            <Link
              href="/"
              className="block text-canvas-text hover:text-canvas-heading hover:bg-chrome-hover px-3 py-2 rounded-md font-medium"
              onClick={() => setIsOpen(false)}
            >
              Home
            </Link>
            <Link
              href="/login?mode=signup"
              className="block text-canvas-text hover:text-canvas-heading hover:bg-chrome-hover px-3 py-2 rounded-md font-medium"
              onClick={() => setIsOpen(false)}
            >
              Sign Up Free
            </Link>
            <Link
              href="/login"
              className="block text-canvas-text hover:text-canvas-heading hover:bg-chrome-hover px-3 py-2 rounded-md font-medium"
              onClick={() => setIsOpen(false)}
            >
              Login
            </Link>
          </div>
        </div>
      )}
    </nav>
  )
}

export default Navbar
