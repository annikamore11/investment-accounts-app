import Link from 'next/link'

// The same two account actions appear on the landing page and inside a
// guest plan. Device storage is automatic and requires no action.
export default function GuestSaveBanner({ saved = false, appOrigin = '' }) {
  return (
    <div className="plan-type flex items-center gap-1 whitespace-nowrap sm:gap-3">
      {saved && (
        <span className="mr-2 hidden text-[13px] text-canvas-subtle @min-[28rem]:inline">
          Saved on this device
        </span>
      )}
      <Link href={`${appOrigin}/login`} className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-[14px] font-medium text-canvas-heading hover:bg-chrome-hover">
        Sign in
      </Link>
      <Link href={`${appOrigin}/login?mode=signup`} className="inline-flex min-h-10 items-center rounded-full bg-plan-action px-4 text-[14px] font-semibold text-plan-action-text transition-opacity hover:opacity-85">
        <span className="min-[360px]:hidden">Sign up</span>
        <span className="hidden min-[360px]:inline">Create account</span>
      </Link>
    </div>
  )
}
