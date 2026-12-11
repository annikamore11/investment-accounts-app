'use client'

import { AuthProvider } from '@/context/AuthContext'
import { ChromeProvider, useChrome } from '@/context/ChromeContext'
import Navbar from './NavBar'
import Footer from './Footer'

const Chrome = ({ children }) => {
  const { hideFooter } = useChrome()
  return (
    <>
      <Navbar />
      <main className="grow">{children}</main>
      {!hideFooter && <Footer />}
    </>
  )
}

export default function ClientLayout({ children }) {
  return (
    <AuthProvider>
      <ChromeProvider>
        <Chrome>{children}</Chrome>
      </ChromeProvider>
    </AuthProvider>
  )
}
