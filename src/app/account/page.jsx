import AccountSettings from '@/components/user/AccountSettings'

export const metadata = { title: 'Account settings | FundJoi' }

export default async function AccountPage({ searchParams }) {
  const { section } = await searchParams
  return <AccountSettings preferences={section === 'preferences'} />
}
