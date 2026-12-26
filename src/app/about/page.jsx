import { headers } from 'next/headers'
import MarketingLanding from '@/components/MarketingLanding'
import { siteRoutes } from '@/utils/siteRoutes'

export const metadata = { title: 'How Monjoy works' }

export default async function AboutPage() {
  const { appOrigin } = siteRoutes((await headers()).get('host'))
  return <MarketingLanding appOrigin={appOrigin} />
}
