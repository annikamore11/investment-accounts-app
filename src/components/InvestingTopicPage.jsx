'use client'

import { ArrowRight, Compass, Landmark, Target, TrendingUp } from 'lucide-react'
import TopicPageShell, { formatDollars } from './TopicPageShell'
import { EmptyPanel, FactList, FactRow, Panel } from './TopicPanels'
import GoalInvestmentFlow from './GoalInvestmentFlow'
import { formatCents, getConfirmedPaycheckPlan } from '@/utils/paycheckPlan'
import InvestingApproach from './InvestingApproach'
import { getApproachAction, getFocusLabel, getGoalDepositAction, needsInvestingApproach } from '@/utils/planFocus'
import InvestingRecommendations from './InvestingRecommendations'
import { PlanUpdateButton } from './PlanUpdateActions'
import TaskCheckbox from './ui/TaskCheckbox'
import { getSectionPlan } from '@/utils/sectionPlan'
import { getGoalAccountType, getGoalSetupAction, getGoalTimeline } from '@/utils/accountSetup'
import { asksAboutGoalInvestments, FIDELITY_TRANSFER_URL, GOAL_APPROACHES, GOAL_LOCATIONS, getFidelityQuestion, getGoalSetupOptions, hasFidelityChoice } from '@/utils/goalAccount'

// The flightPlan.js tier that belongs to this topic — same tier data the
// main dashboard uses, just filtered down to the one relevant here.
const TOPIC_TIER_IDS = ['invest-beyond-retirement']

const METHODS = {
  managed: 'Managed',
  'self-directed': 'Self-directed',
}

const GoalPanel = ({ goal, accountType, target, timeline }) => {
  const { monthlyTarget, savedCents, remainingCents } = getGoalTimeline(goal)
  if (!goal?.name) {
    return (
      <EmptyPanel title="What you’re saving for" step="Your goal">
        Add a target amount and timeline to see how much to set aside each month.
      </EmptyPanel>
    )
  }

  return (
    <Panel title="What you’re saving for" step="Your goal">
      <FactList>
        <FactRow label="Your goal" value={goal.name} />
        <FactRow label="How you’ll save" value={GOAL_APPROACHES.find(({ value }) => value === accountType)?.label} />
        {target > 0 && <FactRow label="Savings target" value={formatDollars(target)} />}
        <FactRow label="Saved or invested" value={goal.savedCents == null ? 'Not recorded' : formatCents(savedCents)} />
        {remainingCents != null && <FactRow label="Left to save" value={formatCents(remainingCents)} />}
        {timeline && <FactRow label="Time until goal" value={timeline} />}
        {monthlyTarget != null && (
          <FactRow
            label="To get there"
            value={`${formatDollars(monthlyTarget)} a month`}
            caption={monthlyTarget === 0 ? "Target reached" : "Before interest or returns"}
          />
        )}
      </FactList>
    </Panel>
  )
}

function GoalSetupPanel({ journeyData, onUpdate, onOpenGuide, onOpenHome }) {
  const setup = journeyData.goalAccountSetup
  const { cash, managed, fidelityHint, atFidelity } = getGoalSetupOptions(journeyData)
  const question = getFidelityQuestion(journeyData)
  if (question && !hasFidelityChoice(journeyData)) {
    return (
      <Panel title="Which Fidelity account will you use?" step="Goal account">
        <PlanUpdateButton step={question.name} />
      </Panel>
    )
  }
  const fidelity = setup.provider === 'fidelity'
  const account = cash ? 'savings account' : managed ? 'managed account' : 'investment account'
  const title = fidelity && managed ? 'Open a Fidelity Go account' : `Open your ${account}${fidelity ? ' at Fidelity' : ''}`
  const description = fidelity && atFidelity
    ? managed ? fidelityHint : 'You can open a separate account with the same login as your emergency fund.'
    : 'We’ll walk you through opening the account and adding money when you’re ready.'
  const finish = (status) => {
    const location = fidelity ? (cash ? 'fidelity-cash' : 'fidelity') : (cash ? 'savings' : 'brokerage')
    onUpdate('goalAccountSetup', {
      ...setup, status, type: cash ? 'cash' : 'brokerage',
      location: status === 'ready' ? location : setup.location,
    })
    onOpenHome()
  }

  return (
    <Panel
      className="plan-priority"
      title={title}
      step="Goal account"
      description={description}
    >
      <PlanUpdateButton step={cash ? 'Fidelity savings account' : 'Fidelity brokerage account'} />
      <div>
        <button type="button" onClick={() => onOpenGuide('goal-setup')} className="plan-action my-3 w-full sm:w-fit">
          Open the guide <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      <TaskCheckbox onChange={() => finish('ready')} label="My account is ready for this goal" />
      <button type="button" className="mt-2 min-h-11 px-2 text-sm font-medium text-canvas-muted hover:text-canvas-heading" onClick={() => finish('later')}>Decide later</button>
    </Panel>
  )
}

const InvestingTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, sectionState, onStartSetup, onRedoSetup, onReviewStep, viewId, onChangeView, fundingNotice, onOpenGlossary, onOpenPaycheckPlan, cashflow, retirementKnown, onOpenHome, onOpenAutomation }) => {
  const method = journeyData.investmentMethod
  const goal = journeyData.investingGoals?.[0]
  const { monthlyTarget, savedCents } = getGoalTimeline(goal)
  const savedAccount = journeyData.goalAccountSetup
  const accountType = getGoalAccountType(goal, savedAccount)
  const ready = savedAccount?.status === 'ready'
  const stayingAtBank = savedAccount?.moveToFidelity === false
  const provider = savedAccount?.provider
  const location = GOAL_LOCATIONS.find(({ value }) => value === savedAccount?.location)?.label
  const pending = savedAccount?.status === 'pending'
  const reviewApproach = sectionState.done && !pending && needsInvestingApproach(journeyData)
  const setupAction = !sectionState.done ? null : pending ? getGoalSetupAction(journeyData)
    : reviewApproach ? getApproachAction(journeyData) : null
  const target = Number(goal?.amount)
  const timeframe = String(goal?.timeframe ?? '').trim().toLowerCase()
  const years = Number(timeframe)
  const timeline = timeframe === '<1' ? 'Under 1 year' : timeframe === 'none' ? 'Flexible'
    : years > 0 ? `${years} ${years === 1 ? 'year' : 'years'}` : null
  const canLog = asksAboutGoalInvestments(journeyData)
  const logReady = canLog && !!savedAccount.investments?.status
  const confirmedPlan = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
  const deposit = getGoalDepositAction(journeyData, confirmedPlan)
  const planningStep = !getFocusLabel(journeyData.planFocus) ? {
    label: 'Choose my focus', description: 'Choose what matters most on Home. Then use your Paycheck Plan to decide how much to set aside.',
    onClick: onOpenHome,
  } : {
    label: confirmedPlan ? 'Edit Paycheck Plan' : 'Open Paycheck Plan',
    description: confirmedPlan ? 'Your plan sets aside $0 for this goal. You can change that whenever you’re ready.'
      : 'Choose an amount that fits your budget to see your monthly investment guide.',
    onClick: onOpenPaycheckPlan,
  }
  const goalStep = deposit ? {
    label: deposit.action, description: deposit.title, view: deposit.view, hideShortcut: true,
  } : planningStep
  const reviewInvestments = () => onReviewStep(sectionState.steps.findIndex(step => step.name === 'Goal investments'))
  const finishDeposit = () => {
    onUpdate('paycheckPlan', { ...journeyData.paycheckPlan, goalDepositReviewed: true })
    onOpenAutomation()
  }
  const finishApproach = reviewApproach ? () => {
    onUpdate('investingApproachReviewed', true)
    onOpenHome()
  } : null
  const preferencesReady = Boolean(journeyData.riskTolerance && method)
  const accountChosen = Boolean(savedAccount?.status)
  const metrics = !goal?.name ? [
    { label: 'Risk tolerance', value: journeyData.riskTolerance ? `${journeyData.riskTolerance}/10` : null },
    { label: 'Investing approach', value: METHODS[method] },
    { label: 'Savings goal', caption: 'Optional' },
  ] : [
    {
      label: 'Monthly savings needed',
      value: monthlyTarget != null ? formatDollars(monthlyTarget) : null,
      caption: monthlyTarget === 0 ? 'Target reached' : monthlyTarget == null ? 'Add a target and a timeline in years' : 'Before interest or returns',
    },
    { label: 'Savings target', value: target > 0 ? formatDollars(target) : null, caption: goal.savedCents == null ? goal.name : `${goal.name} · ${formatCents(savedCents)} saved` },
    { label: 'Time until goal', value: timeline },
  ]
  const tiers = accountType === 'cash' ? [] : plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id))
  const views = [
    {
      id: 'approach', icon: Compass,
      label: logReady ? 'Investments for your goal' : accountType === 'cash' ? 'Your savings approach' : 'Your investing approach',
      title: logReady ? 'Investments for your goal' : accountType === 'cash' ? 'My savings approach' : 'My investing approach',
      description: logReady ? 'Review your investments and research funds for this goal' : accountType === 'cash' ? 'How to track savings and plan deposits' : 'How you want to invest, and how much risk you’ll take',
      tierIds: TOPIC_TIER_IDS,
      content: logReady ? (
        <GoalInvestmentFlow
          {...{ journeyData, timeline, monthlyTarget, onUpdate }}
          confirmedPlan={deposit ? confirmedPlan : null}
          onReview={reviewInvestments}
          onContinue={finishDeposit}
          planningStep={planningStep}
        />
      ) : canLog ? (
        <Panel title="What do you own for this goal?" description="Record what you already own or get help choosing investments.">
          <button type="button" className="plan-action mt-4" onClick={reviewInvestments}>Check my investments</button>
        </Panel>
      ) : preferencesReady ? (
        <InvestingApproach {...{ journeyData, timeline, monthlyTarget }} onContinue={finishApproach} />
      ) : (
        <Panel title="How you invest" step="How you invest">
          <FactList>
            <FactRow label="Your approach" value={METHODS[method] || 'Not recorded'} />
            <FactRow
              label="Risk tolerance"
              value={journeyData.riskTolerance ? `${journeyData.riskTolerance} out of 10` : 'Not recorded'}
              caption="Higher means more in stocks, which grow more over long stretches and fall harder in bad years"
            />
          </FactList>
        </Panel>
      ),
    },
  ]
  if ((preferencesReady && accountChosen) || goal?.name) {
    views.push({
      id: 'goal', label: 'Your savings goal', title: 'My savings goal', icon: Target,
      description: 'Your target, your timeline, and what to set aside',
      content: <GoalPanel {...{ goal, accountType, target, timeline }} />,
    })
  }
  if (preferencesReady || goal?.name?.trim()) {
    views.push({
      id: 'account-setup', label: 'Account for your goal', title: 'Account for your goal', icon: Landmark,
      description: ready || stayingAtBank ? location || 'Account ready' : provider === 'fidelity' ? 'Your Fidelity setup guide' : 'Where to save and how to get started',
      content: accountChosen && !ready && !stayingAtBank ? (
        <GoalSetupPanel {...{ journeyData, onUpdate, onOpenGuide, onOpenHome }} />
      ) : (
        <Panel
          title={ready || stayingAtBank ? location || 'Your account' : 'Where you’ll save'}
          step="Goal account"
          description={stayingAtBank ? 'You’re keeping this money in cash for now. Update your account choice when you’re ready to invest.' : ready ? 'Account ready' : 'Choose where to save for this goal.'}
        >
          <PlanUpdateButton step={accountType === 'cash' ? 'Fidelity savings account' : 'Fidelity brokerage account'} />
          {ready && savedAccount.moveToFidelity && (
            <a className="block w-fit py-2 text-sm font-medium text-plan-action underline underline-offset-4" href={FIDELITY_TRANSFER_URL} target="_blank" rel="noopener noreferrer">
              How to transfer money from your bank to Fidelity
            </a>
          )}
        </Panel>
      ),
    })
  }
  if (method === 'self-directed') {
    views.push({
      id: 'recommendations', label: 'Investment ideas', title: 'Investment ideas', icon: TrendingUp,
      description: 'Funds worth researching for your approach',
      content: <InvestingRecommendations journeyData={journeyData} />,
    })
  }

  return (
    <TopicPageShell
      onOpenGlossary={onOpenGlossary}
      title="Investing"
      metrics={metrics}
      tiers={tiers}
      journeyData={journeyData}
      onUpdate={onUpdate}
      onOpenGuide={onOpenGuide}
      sectionState={sectionState}
      onStartSetup={onStartSetup}
      onRedoSetup={onRedoSetup}
      onReviewStep={onReviewStep}
      nextStep={setupAction
        ? { label: setupAction.action, description: setupAction.reason, view: setupAction.view, accountSetup: true }
        : logReady && sectionState.done ? goalStep : null}
      views={views}
      viewId={viewId}
      onChangeView={onChangeView}
      fundingNotice={fundingNotice}
      sectionPlan={getSectionPlan('investing', { journeyData, cashflow, retirementKnown })}
      onOpenPaycheckPlan={onOpenPaycheckPlan}
    />
  )
}

export default InvestingTopicPage
