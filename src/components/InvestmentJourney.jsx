'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, Pencil } from 'lucide-react'
import AccountEditor from './AccountEditor'
import { recordedEmergencyType } from '@/utils/accountEdits'
import { emergencyAccount, emergencyAccountLabel } from './journey/sections/EmergencyFund/accountTypes'
import { formatCents } from '@/utils/paycheckPlan'
import { investmentNextStep, investmentReviewFields, savedInvestmentReview } from '@/utils/actionPlan'
import { asksAboutGoalInvestments, downPaymentReview, GOAL_LOCATIONS, goalTimeLabel } from '@/utils/goalAccount'
import { getGoalTimeline } from '@/utils/accountSetup'
import { investmentChecked, retirementProvider } from '@/utils/retirementInvestments'
import SavingsComparison, { CurrentCashRate } from './SavingsComparison'
import DownPaymentReview from './DownPaymentReview'
import GoalInvestmentFlow from './GoalInvestmentFlow'
import RetirementInvestments from './RetirementInvestments'
import RothReview from './RothReview'
import InvestmentCheck from './journey/sections/InvestmentCheck'
import { StepChromeProvider } from './ui/StepChromeContext'

function InvestmentGuide({ account, journeyData: data, confirmedPlan, onUpdate, next, more, onEdit, onExit, onReturn }) {
  const [checking, setChecking] = useState(() => account.id === 'goal' && data.goalAccountSetup?.investments?.status === 'unsure' && !account.holdings.length)
  const finish = () => {
    onUpdate(investmentReviewFields(data, account.id))
    next()
  }
  const label = more ? 'Next' : 'Finish investment review'
  const button = <button type="button" className="plan-action" onClick={() => finish()}>{label}</button>
  if (checking) return <>
    <StepChromeProvider value={{ nextLabel: 'Save and return to review' }}>
      <InvestmentCheck goal journeyData={data} updateJourneyData={onUpdate} nextStep={onReturn} />
    </StepChromeProvider>
    <button type="button" className="guide-link" onClick={() => setChecking(false)}>Explore investment options</button>
  </>
  if (account.id === 'workplace') return <>
    <RetirementInvestments workplaceOnly journeyData={data} onUpdate={onUpdate} />
    {investmentChecked(data, 'workplace') && button}
  </>
  if (account.id === 'goal' && asksAboutGoalInvestments(data)) {
    const goal = data.investingGoals?.[0]
    return <GoalInvestmentFlow journeyData={data} confirmedPlan={confirmedPlan} onUpdate={onUpdate}
      monthlyTarget={getGoalTimeline(goal).monthlyTarget}
      timeline={goalTimeLabel(goal)}
      onReview={data.goalAccountSetup.investments?.status === 'invested' ? onEdit : () => setChecking(true)} onPause={onExit} continueLabel={label}
      onContinue={() => finish()} />
  }
  return null
}

function EmergencyReview({ data, monthlyCents }) {
  const type = recordedEmergencyType(data)
  const balance = data.emergencyFundCurrentAmount
  const target = Number(data.emergencyFundGoal)
  const balanceCents = balance != null && balance !== '' && Number(balance) >= 0 ? Math.round(Number(balance) * 100) : null
  return <>
    {balanceCents != null && <p className="mt-1">
      {formatCents(balanceCents)} saved{target > 0 && ` toward your ${formatCents(Math.round(target * 100))} goal`}
    </p>}
    <CurrentCashRate key={type} type={type} balanceCents={balanceCents} monthlyCents={monthlyCents} />
    <SavingsComparison key={`compare-${type}`} currentType={type} />
  </>
}

function RecordedInvestments({ account, data, onOpen, confirmedPlan }) {
  if (account.id === 'emergency') return <EmergencyReview data={data} monthlyCents={confirmedPlan.allocations.emergency} />
  if (account.id === 'goal' && !asksAboutGoalInvestments(data)) {
    return <>
      <p className="mt-2 text-sm text-canvas-muted">Keep this money separate from your emergency fund and check that you can withdraw it when you need it.</p>
    </>
  }
  const planned = account.id === 'goal' && data.goalAccountSetup.investments?.status !== 'invested'
  const workplace = account.id === 'workplace'
  const cashOnly = account.holdings.length > 0 && account.holdings.every(row => row.type === 'Cash or money market')
  return <>
    {account.holdings.length > 0 ? (
      <div className="mt-1 space-y-1">
        {planned && <p className="text-sm text-canvas-muted">Planned investments</p>}
        {account.holdings.map(({ name, type, percent }, index) => (
          <div className="flex justify-between gap-3" key={index}>
            <span>{name || type}</span>
            {percent != null && <span className="shrink-0 tabular-nums">{percent}%</span>}
          </div>
        ))}
      </div>
    ) : <p className="mt-1">{workplace ? 'Future contributions checked' : 'Invested · No funds listed'}</p>}
    <p className="mt-2 text-sm text-canvas-muted">
      {cashOnly ? 'You listed only cash or money market holdings. Check whether you meant to keep this money in cash.'
        : workplace ? 'Check that your future contribution elections match the mix you want.'
          : 'If markets fell just before you needed this money, could you still meet your goal?'}
    </p>
    <button type="button" className="guide-link" onClick={onOpen}>{workplace ? 'Review 401(k) elections' : 'Explore investment options'}</button>
  </>
}

function AccountHeading({ account, data, onEdit }) {
  const emergency = account.id === 'emergency'
  const goal = account.id === 'goal'
  const type = emergency && recordedEmergencyType(data)
  const title = emergency ? emergencyAccountLabel(type) || account.label : account.label
  const provider = emergency ? !emergencyAccount(type)?.institution && data.existingEmergencyFundInstitution
    : goal ? GOAL_LOCATIONS.find(item => item.value === data.goalAccountSetup.location)?.label
      : retirementProvider(data, account.id)
  const cash = emergency || (goal && !asksAboutGoalInvestments(data))
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-chrome-border pb-4">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold text-canvas-heading">{title}</h2>
        {provider && <p className="mt-1 text-sm text-canvas-muted">{provider}</p>}
      </div>
      <button type="button" aria-haspopup="dialog" onClick={onEdit}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-plan-action/30 bg-plan-highlight-surface px-4 py-2 text-sm font-semibold text-plan-action hover:border-plan-action">
        <Pencil className="size-4 shrink-0" aria-hidden="true" />
        {cash ? 'Edit account details' : 'Edit account and holdings'}
      </button>
    </div>
  )
}

export default function InvestmentJourney({ account, journeyData, onUpdate, next, more, ...props }) {
  const roth = account.id === 'roth'
  const home = account.id === 'goal' && downPaymentReview(journeyData)
  const task = investmentNextStep(journeyData, account)
  const [guideOpen, setGuideOpen] = useState(() => !home && !!task)
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const onEdit = () => setEditing('account')
  const onPlan = () => setEditing('plan')
  const save = fields => {
    onUpdate(fields)
    setEditing(false)
    setGuideOpen(false)
    setSaved(true)
  }
  const confirm = () => {
    if (!account.done) onUpdate('actionProgress', savedInvestmentReview(journeyData, account.id))
    next()
  }
  return <>
    <section className="rounded-2xl border border-chrome-border bg-chrome-panel p-5 text-canvas-text wrap-anywhere sm:p-6">
      <AccountHeading account={account} data={journeyData} onEdit={onEdit} />
      {saved && <p role="status" className="mb-3 text-sm font-semibold text-plan-action">Changes saved to your plan.</p>}
      {roth ? <RothReview data={journeyData} onPlan={onPlan} />
        : home ? <DownPaymentReview data={journeyData} {...{ home, account, onUpdate, onPlan }} />
        : guideOpen ? (task
          ? <p className="font-medium">{task}</p>
          : <button type="button" className="guide-link" onClick={() => setGuideOpen(false)}>
            <ArrowLeft className="size-4" /> Back to my saved choices
          </button>)
        : task ? <button type="button" className="plan-action" onClick={() => setGuideOpen(true)}>{task}</button>
          : <RecordedInvestments account={account} data={journeyData} confirmedPlan={props.confirmedPlan} onOpen={() => setGuideOpen(true)} />}
    </section>
    {guideOpen && <InvestmentGuide {...props} {...{ account, journeyData, onEdit, onUpdate, next, more }}
      onReturn={() => setGuideOpen(false)} />}
    {!guideOpen && !task && <button type="button" className="plan-action" onClick={confirm}>
      {more ? 'Next' : 'Finish investment review'} <ArrowRight className="size-4" aria-hidden="true" />
    </button>}
    {editing && <AccountEditor planOnly={editing === 'plan'} account={account} data={journeyData} onSave={save} onCancel={() => setEditing(false)} />}
  </>
}
