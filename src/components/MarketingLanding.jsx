import Link from 'next/link'
import ScoreIntro from './ScoreIntro'
import HeroBackdrop from './HeroBackdrop'
import PlanCheckIn from './PlanCheckIn'

const STEPS = [
  {
    title: 'Start your budget',
    body: 'Enter your pay, spending and debt payments to see what’s left each month.',
  },
  {
    title: 'Track your score',
    body: 'Your budget gives you a starting score. Add your savings, retirement and investing details to see which milestones you’ve reached.',
  },
  {
    title: 'Follow your personalized plan',
    body: 'Choose a goal and see how much you can set aside each payday. Step-by-step guides walk you through opening an account and setting up transfers.',
  },
]

export default function MarketingLanding({ appOrigin = '' }) {
  const startHref = `${appOrigin}/?start=budget`
  return (
    <div className="journey-theme plan-type plan-readable bg-(--plan-ground) pt-20 sm:pt-24">
      <section className="@container relative isolate overflow-hidden text-white">
        <HeroBackdrop fullHeight />
        <div className="mx-auto max-w-7xl px-6 py-12 @2xl:px-8 @2xl:py-[clamp(4rem,7vw,8rem)] lg:px-12">
          <div className="max-w-2xl @2xl:w-[54%]">
            <h1 className="leading-[1.04] tracking-[-0.045em]">
              <span className="block text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.04] tracking-[-0.045em]">
                Get Your <span className="font-display block font-normal tracking-[-0.025em] text-[#ffdc91] italic">Financial Score</span>
              </span>
            </h1>
            <ScoreIntro href={startHref} />
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-12 sm:px-8 lg:px-12 lg:py-16">
        <h2 className="mb-8 text-3xl font-semibold tracking-tight text-canvas-heading">How it works</h2>
        <ol className="grid gap-7 md:grid-cols-3 lg:gap-12">
          {STEPS.map(({ title, body }, index) => (
            <li key={title} className="border-t border-chrome-border pt-5">
              <span className="text-xs font-semibold tracking-widest text-plan-action" aria-hidden="true">0{index + 1}</span>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-canvas-heading">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-canvas-muted">{body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12">
          <PlanCheckIn collapsed />
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href={startHref} className="plan-action rounded-full">Get Started</Link>
          <Link href={`${appOrigin}/login`} className="inline-flex min-h-11 items-center text-sm font-medium text-plan-action hover:underline">Sign in to update your plan</Link>
        </div>
      </section>
    </div>
  )
}
