import { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatCents } from '@/utils/paycheckPlan'
import RetirementProgress from './RetirementProgress'
import { CurrentStepHero } from './FinancialOverview'

const arrowStyle = 'grid size-11 place-items-center rounded-full border border-white/40 bg-white/5 transition-colors hover:bg-white/20 focus-visible:outline-white!'

function ProgressBar({ label, value, target, description }) {
  const progress = Math.min(value, target)
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={target}
    aria-valuenow={progress} aria-valuetext={description}
    className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/20">
    <div className="h-full rounded-full bg-[#9be3c0]" style={{ width: progress / target * 100 + '%' }} />
  </div>
}

function MilestoneProgress({ item }) {
  const { name, saved, target, section, retirement } = item
  const isRetirement = section === 'retirement'
  return <div className="mt-5 max-w-[31rem]">
    {saved != null && <p className="text-base tabular-nums @xl:text-lg">
      <strong className="text-xl font-semibold @xl:text-2xl">{formatCents(saved)}</strong>
      {isRetirement ? ' saved for retirement' : ' of ' + formatCents(target) + ' saved'}
    </p>}
    {!isRetirement && saved != null && <ProgressBar label={name} value={saved / 100} target={target / 100}
      description={formatCents(saved) + ' saved toward ' + formatCents(target)} />}
    {retirement && <RetirementProgress plan={retirement} hero />}
  </div>
}

function milestoneDetail(item, goalStatus, onAction) {
  const { saved, target, monthly, remaining, section, retirement } = item
  if (section === 'retirement') {
    if (!retirement) return 'Update your balance to keep track of your retirement savings.'
    const { matchCents, ownMonthlyCents } = retirement
    return formatCents(ownMonthlyCents + matchCents) + ' a month planned' +
      (matchCents ? ', including ' + formatCents(matchCents) + ' from your employer.' : '.')
  }
  if (remaining === 0) return <>
    <strong>You reached your target!</strong>
    {monthly > 0 && <span className="block">
      Decide where your {formatCents(monthly)} monthly contribution should go next.{' '}
      <button type="button" className="font-semibold underline underline-offset-4" onClick={() => onAction('paycheck')}>Review my paycheck plan</button>
    </span>}
  </>
  if (saved == null) return 'Enter your balance to see your progress toward ' + formatCents(target) + '.'
  if (section === 'investing' && monthly && goalStatus) return goalStatus
  return formatCents(remaining) + ' to go' + (monthly ? ' · ' + formatCents(monthly) + ' a month planned' : '')
}

export default function MilestoneCarousel({ milestones, index, onChange, onAction, onEditPlan, onShowUpdates, goalStatus }) {
  const touch = useRef(null)
  const viewPlan = () => onAction(null)
  const item = milestones[index]
  if (!item) return <CurrentStepHero completed
    eyebrow="Action plan complete" title="Your plan is in place."
    detail="Come back when your pay changes, you pay off a debt or you have a new goal."
    action="Update my plan" onStart={onShowUpdates} onViewPlan={viewPlan} />

  const count = milestones.length
  const adjacent = delta => milestones[(index + delta + count) % count]
  const move = delta => onChange(adjacent(delta).section)
  const navigation = count > 1 && <div className="flex shrink-0 items-center gap-2 text-white">
    <button type="button" aria-label="Previous milestone" title={adjacent(-1).name} className={arrowStyle} onClick={() => move(-1)}>
      <ChevronLeft className="size-5" aria-hidden="true" />
    </button>
    <span className="min-w-9 text-center tabular-nums">{index + 1} / {count}</span>
    <button type="button" aria-label="Next milestone" title={adjacent(1).name} className={arrowStyle} onClick={() => move(1)}>
      <ChevronRight className="size-5" aria-hidden="true" />
    </button>
  </div>

  return <div role="region" aria-label="Your milestones" aria-roledescription="carousel"
    onKeyDown={event => {
      if (count < 2 || event.altKey || event.metaKey || event.ctrlKey) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        move(event.key === 'ArrowLeft' ? -1 : 1)
      }
    }}
    onTouchStart={event => { touch.current = event.touches.length === 1 ? event.touches[0] : null }}
    onTouchEnd={event => {
      const start = touch.current
      touch.current = null
      if (count < 2 || !start) return
      const end = event.changedTouches[0]
      const dx = end.clientX - start.clientX
      if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(end.clientY - start.clientY)) move(dx < 0 ? 1 : -1)
    }}>
    <CurrentStepHero completed navigation={navigation}
      eyebrow={<>
        <span className="@sm:hidden">Milestones</span>
        <span className="hidden @sm:inline">{index === 0 ? 'Your next milestone' : 'Your milestones'}</span>
      </>}
      title={item.name} detail={milestoneDetail(item, goalStatus, onAction)}
      action="Update my progress"
      onStart={() => onEditPlan(item.section, item.section === 'retirement' ? 'Retirement savings' : 'Your goal')}
      onViewPlan={viewPlan}>
      <MilestoneProgress item={item} />
    </CurrentStepHero>
  </div>
}
