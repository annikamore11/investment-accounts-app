import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export default function ScoreIntro({ onStart, href, started = false }) {
  const Action = href ? Link : 'button'
  return (
    <>
      <Action
        {...(href ? { href } : { type: 'button', onClick: onStart })}
        className="mt-6 inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#ffdc91] px-6 py-3 text-sm font-semibold text-[#102e23] transition-colors hover:bg-[#ffe9bb]"
      >
        {started ? 'Continue my budget' : 'Get Started'}
        <ArrowRight aria-hidden="true" className="size-5" />
      </Action>
      <p className="mt-4 max-w-md text-pretty text-sm leading-relaxed text-white/85">
        Complete a few short sections to get your score and a tailored plan you can come back to anytime.
      </p>
    </>
  )
}
