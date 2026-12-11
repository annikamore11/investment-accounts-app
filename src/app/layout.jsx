import './globals.css'
import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { Analytics } from '@vercel/analytics/next'
import ClientLayout from '@/components/ClientLayout'
import { ThemeProvider } from '@/context/ThemeContext'
import { ConvexAuthNextjsServerProvider } from '@/utils/convexAuth'
import { THEME_COOKIE } from '@/utils/theme'

export const metadata = {
  title: 'FundJoi - Learn to Invest for Beginners',
  description:
    'A guided, step-by-step path to your first emergency fund, retirement account and brokerage account.',
}

export default async function RootLayout({ children }) {
  const theme = (await cookies()).get(THEME_COOKIE)?.value === 'light' ? 'light' : 'dark'

  return (
    <html lang="en" data-theme={theme}>
      <body className="flex flex-col min-h-screen overflow-x-hidden w-full">
        <ThemeProvider initialTheme={theme}>
          <Suspense>
            <ConvexAuthNextjsServerProvider>
              <ClientLayout>{children}</ClientLayout>
            </ConvexAuthNextjsServerProvider>
          </Suspense>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
