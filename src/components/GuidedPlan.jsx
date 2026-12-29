'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, Check, ChevronDown, Flag, PiggyBank, ShieldCheck, Wallet } from 'lucide-react'
import { getSectionState, settleStepFields } from '@/utils/sectionFlow'
import { chapters, chapterIndex, chapterSteps, INTRO } from '@/utils/guidedPlan'
import { getTotalExpenses } from '@/utils/budgetMath'
import { getFinancialProgress } from '@/utils/financialProgress'
import { getGoalAccountType, getGoalTimeline } from '@/utils/accountSetup'
import { formatCents } from '@/utils/paycheckPlan'
import { getMatchBeforeRothSuggestion } from '@/utils/retirementMath'
import { StepChromeProvider } from './ui/StepChromeContext'
import { FocusChooser } from './PlanFocusCard'
import GuidedSummary from './GuidedSummary'
import HeroBackdrop from './HeroBackdrop'

const chapterIcons = { budget: Wallet, emergencyFund: ShieldCheck, retirement: PiggyBank, investing: ChartNoAxesCombined, priorities: Flag }

const shortName = {
  'Retirement savings': 'Savings',
  'Other retirement savings': 'Roth IRA',
  'Roth IRA investments': 'Roth investments',
  'What you have now': 'Your savings',
  'Where you bank': 'Your bank',
}

function Navigation({ id, section, names, position, go, leave }) {
  const current = chapterIndex(id)
  const Icon = chapterIcons[id]
  const [expanded, setExpanded] = useState(false)
  const slides = [INTRO, ...names].map((name, index) => {
    const i = index - 1
    const skipped = section?.skipped.includes(i)
    const done = name === INTRO ? position >= 0 : section?.answered.includes(i)
    const status = i === position ? 'current' : skipped ? 'skipped' : done ? 'complete' : 'upcoming'
    const enabled = i !== position && (!section || section.done || i <= section.resumeStep)
    return { name, status, enabled, skipped }
  })
  return (
    <header className="guide-header">
      <div className="flex items-center justify-between gap-2">
        <h1 tabIndex={-1} className="text-sm font-semibold text-canvas-heading outline-none">
          <Icon className="size-5 shrink-0" aria-hidden="true" />
          <span className="sr-only">Section {current + 1} of {chapters.length}</span>
          {chapters[current][1]}
        </h1>
        <button type="button" onClick={leave} className="guide-link shrink-0">Back to overview</button>
      </div>
      <nav aria-label="Steps in this chapter" className="guide-steps">
        <button type="button" className="guide-disclosure" aria-expanded={expanded} aria-controls="chapter-steps" onClick={() => setExpanded(!expanded)}>
          <span className="guide-track" aria-hidden="true">
            {slides.map(({ name, status }) => <span key={name} data-status={status} />)}
          </span>
          Steps
          <span className="sr-only">Current step {position + 2} of {slides.length}, {slides[position + 1].name}</span>
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
        <ol id="chapter-steps" data-expanded={expanded}>
          {slides.map(({ name, status, enabled, skipped }) => (
            <li key={name} data-status={status}>
              <button type="button" aria-current={status === 'current' ? 'step' : undefined}
                disabled={!enabled} onClick={() => go(id, name)}>
                <span>{shortName[name] || name}{skipped && ' (skipped)'}</span>
                {status === 'complete' && <Check className="size-4 shrink-0" strokeWidth={2.5} aria-label="Complete" />}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </header>
  )
}

function introduction(id, data) {
  switch (id) {
    case 'budget':
      return ['Let’s start with your budget.',
        'We’ll look at what you earn, what you spend and what you owe.',
        'That will show us how much you have left each month and give you your starting financial score.']
    case 'emergencyFund': {
      const monthly = getTotalExpenses(data)
      return ['What if a surprise bill came up?',
        'An emergency fund is money you keep within reach for unexpected costs, like a car repair or a few weeks without a paycheck.',
        monthly > 0
          ? `Your monthly expenses add up to ${formatCents(Math.round(monthly * 100))}. We’ll use that to help you pick a savings goal and count what you’ve already set aside.`
          : 'We’ll help you pick a savings goal and count what you’ve already set aside.']
    }
    case 'retirement':
      return ['How will you pay yourself in retirement?',
        'When you stop working, the money you’ve saved can help cover everyday expenses.',
        data.hasEmployer401k
          ? 'We’ll look at what you’ve saved on your own, then check your 401(k) and any money your employer adds.'
          : 'We’ll look at what you’ve saved and introduce the Roth IRA, a retirement account you can open on your own.']
    case 'investing':
      return ['What would you like to save for next?',
        'Investing means buying things like stocks or bonds. Your money has a chance to grow, but it can lose value too.',
        'Tell us how much you need, when you’ll need it and where you’re saving now. We’ll use that to work out a monthly target.']
    case 'priorities':
      return ['Let’s choose what comes first.',
        'You might want to build your emergency fund and save for retirement at the same time.',
        'Pick one goal to give a little extra attention. We’ll use it to suggest how to split your next paycheck.']
  }
}

function ChapterIntro({ id, data, onContinue }) {
  const [title, explanation, next] = introduction(id, data)
  return (
    <section className="relative isolate overflow-hidden rounded-[18px] p-6 text-white sm:p-10 lg:p-14">
      <HeroBackdrop fullHeight section />
      <h2 className="font-display max-w-[22ch] text-3xl leading-tight font-normal text-balance text-white sm:text-4xl lg:text-5xl">{title}</h2>
      <div className="mt-5 max-w-[52ch] space-y-3 leading-relaxed text-white/90 sm:text-lg">
        <p>{explanation}</p>
        <p>{next}</p>
      </div>
      <button type="button" onClick={onContinue}
        className="mt-7 inline-flex min-h-12 items-center gap-5 rounded-full bg-white px-6 font-semibold text-[color:var(--section-ink)] hover:bg-[#eff6f2] focus-visible:outline-white!">
        Continue <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </section>
  )
}

function GuidedQuestion({ section, position, data, go, back, onUpdate, summary, returnTo }) {
  const step = section.steps[position]
  const Component = step.Component
  const id = section.id
  // Buffer the form's field writes until its transition ends. The answers,
  // completion indices and next position are persisted together.
  const changes = useRef({})
  const record = (fields, value) => {
    Object.assign(changes.current, typeof fields === 'string' ? { [fields]: value } : fields)
  }
  const advance = (skipped = false) => {
    const updated = onUpdate(skipped ? {} : changes.current)
    const progress = settleStepFields(updated, id, position, { skipped })
    const merged = onUpdate(progress)
    const fresh = getSectionState(id, merged)
    if (returnTo && fresh.done) {
      go(returnTo.id, returnTo.step)
      return
    }
    let next = position + 1
    if (id === 'investing') while (fresh.settled.has(next)) next++
    if (next >= fresh.total && !fresh.done) next = fresh.resumeStep
    if (id === 'budget' && next === fresh.total) onUpdate('keystoneUnlockSeen', true)
    go(id, chapterSteps(fresh, id)[next], { returnTo })
  }
  const chrome = {
    renderSummary: summary,
    onBack: back,
    canGoBack: !!back,
    nextLabel: returnTo ? 'Save and return' : id === 'budget' && step.name === 'Income' ? 'See my starting score'
      : id === 'investing' ? 'Continue' : undefined,
    onSkip: !returnTo && step.skippable && !section.answered.includes(position) ? () => advance(true) : undefined,
    skipNote: step.skipNote,
  }
  return (
    <StepChromeProvider value={chrome}>
      <Component journeyData={data} updateJourneyData={record} nextStep={() => advance()} prevStep={back}
        reviewing={!!returnTo} guided
        getStepIndexInSection={(_, name) => section.steps.findIndex(item => item.name === name)} />
    </StepChromeProvider>
  )
}

const Forward = ({ children, onClick }) => (
  <button className="plan-action" type="button" onClick={onClick}>{children}<ArrowRight className="size-4" aria-hidden="true" /></button>
)

function chapterReport(id, data, flow) {
  if (id === 'budget') {
    if (flow.status === 'unknown') return ['Your first milestones', 'Add your pay when you have it. For now, we can use your spending to set a savings goal.']
    if (flow.status === 'shortfall') return ['Your expenses are above your pay', 'Your monthly shortfall is ' + formatCents(-flow.availableCents) + '. Review your budget or continue to record your goals.']
    return ['Here’s where you stand.', 'You have ' + formatCents(flow.availableCents) + ' left each month after the expenses you shared. We’ll use your budget to size your emergency fund.']
  }
  if (id === 'emergencyFund') {
    const gap = Math.max(0, Number(data.emergencyFundGoal) - Number(data.emergencyFundCurrentAmount || 0))
    return [gap ? 'Your safety net is taking shape.' : 'You’ve reached your savings target.',
      gap ? 'You have ' + formatCents(Math.round(gap * 100)) + ' left to save. You can choose a comfortable amount per paycheck from your dashboard.' : 'We’ll keep this money separate when planning for other goals.']
  }
  if (id === 'retirement') {
    const suggestion = getMatchBeforeRothSuggestion(data)
    return [suggestion?.title || 'Your retirement picture', suggestion?.detail || 'We’ll factor in what you already contribute when you plan your paycheck. We can also look at goals you’d like to reach sooner.']
  }
  const goal = data.investingGoals?.[0]
  if (!goal?.name) return ['Your investing goal', 'You can add a savings goal whenever you’re ready. Your Action plan will help you decide how to use each paycheck.']
  if (getGoalTimeline(goal).remainingCents === 0) return ['You’ve reached your goal.', 'You can update your target or timeline in Your goal before planning any more deposits.']
  if (data.actionProgress?.investments?.goal) return ['Your savings goal', 'You can review your deposits and investment choices in your Action plan. If your timeline changes, we’ll ask you to review your approach again.']
  return ['Your savings goal', getGoalAccountType(goal, data.goalAccountSetup) === 'cash'
    ? 'In your Action plan, you’ll decide how much of each paycheck to save and where to keep it.'
    : 'In your Action plan, you’ll decide how much of each paycheck to set aside. Then we’ll help you choose investments for this goal.']
}

export default function GuidedPlan({ cursor, journeyData: data, onUpdate, sections, cashflow, retirementKnown, plan, go, leave, finish }) {
  const { id, step, returnTo } = cursor
  const section = sections.find(s => s.id === id)
  const names = chapterSteps(section, id)
  const position = step === INTRO ? -1 : Math.max(0, names.indexOf(step))
  const start = useRef(null)
  useLayoutEffect(() => {
    start.current?.querySelector('h1')?.focus({ preventScroll: true })
    start.current?.scrollIntoView({ block: 'start' })
  }, [])
  const score = getFinancialProgress(data, plan, sections, { cashflow, retirementKnown })
  const summary = preview => <GuidedSummary {...{ id, step, score, retirementKnown }} data={{ ...data, ...preview }} flow={cashflow} />
  const back = returnTo ? () => go(returnTo.id, returnTo.step)
    : position > 0 ? () => go(id, names[position - 1])
      : () => go(id, INTRO)
  const backButton = back && <button className="guide-link" type="button" onClick={back}><ArrowLeft className="size-4" /> Back</button>
  const edit = (chapter, name) => go(chapter, name, { returnTo: { id, step } })
  function content() {
    if (step === INTRO) return <ChapterIntro id={id} data={data} onContinue={() => go(id, names[0])} />
    if (section && position < section.total) return (
      <GuidedQuestion {...{ section, position, data, go, back, onUpdate, summary, returnTo }} />
    )
    if (section) {
      const [title, detail] = chapterReport(id, data, cashflow)
      return (
        <div className="guide-columns">
          <div className="space-y-5">
            <h2 className="guide-title">{title}</h2>
            <p className="text-canvas-muted">{detail}</p>
            {section.reviewSteps.map(item => (
              <button type="button" className="guide-link" key={item.name} onClick={() => edit(id, item.name)}>
                {item.needsUpdate ? 'Update' : 'Add'} {item.name.toLowerCase()}
              </button>
            ))}
            <div className="guide-actions">
              {backButton}
              <Forward onClick={() => finish(id)}>
                Finish {chapters[chapterIndex(id)][1].toLowerCase()}
              </Forward>
            </div>
          </div>
          {summary()}
        </div>
      )
    }

    return (
      <div className="guide-columns">
        <FocusChooser guided {...{ data, cashflow, retirementKnown }} onCancel={back} onSave={fields => finish(id, fields)} />
        {summary()}
      </div>
    )
  }

  return (
    <div className="guided-plan plan-type" data-section={id} ref={start}>
      <Navigation {...{ id, section, names, position, go, leave }} />
      {content()}
    </div>
  )
}
