import './globals.css'
import { Suspense } from 'react'
import { cookies, headers } from 'next/headers'
import { Analytics } from '@vercel/analytics/next'
import ClientLayout from '@/components/ClientLayout'
import { SiteHeader } from '@/components/NavBar'
import Footer from '@/components/Footer'
import { ThemeProvider } from '@/context/ThemeContext'
import { ConvexAuthNextjsServerProvider } from '@/utils/convexAuth'
import { siteRoutes } from '@/utils/siteRoutes'
import { THEME_COOKIE } from '@/utils/theme'

export const metadata = {
  title: 'Monjoy - Learn to Invest for Beginners',
  description:
    'A guided, step-by-step path to your first emergency fund, retirement account and brokerage account.',
}

export default async function RootLayout({ children }) {
  const { appOrigin } = siteRoutes((await headers()).get('host'))
  const theme = (await cookies()).get(THEME_COOKIE)?.value === 'dark' ? 'dark' : 'light'

  return (
    <html lang="en" data-theme={theme}>
      <body className="flex flex-col min-h-screen overflow-x-hidden w-full">
        <ThemeProvider initialTheme={theme}>
          <Suspense>
            {appOrigin ? (
              <>
                <SiteHeader landing appOrigin={appOrigin} />
                <main className="grow">{children}</main>
                <Footer appOrigin={appOrigin} />
              </>
            ) : (
              <ConvexAuthNextjsServerProvider>
                <ClientLayout>{children}</ClientLayout>
              </ConvexAuthNextjsServerProvider>
            )}
          </Suspense>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
