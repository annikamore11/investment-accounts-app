'use client'

import { ArrowLeftRight, ArrowRight, Landmark, PiggyBank } from 'lucide-react'
import TopicPageShell, { formatDollars } from './TopicPageShell'
import TaskCheckbox from './ui/TaskCheckbox'
import { FactList, FactRow, Meter, Panel } from './TopicPanels'
import { getSectionPlan } from '@/utils/sectionPlan'
import { needsEmergencyAccount } from '@/utils/accountSetup'
import { emergencyFundNeedsFidelityMove } from '@/utils/flightPlan'
import FidelityTransfers from './journey/sections/EmergencyFund/FidelityTransfers'
import { FIDELITY, emergencyAccount, emergencyAccountLabel, hasFidelityEmergencyFund, offerFidelityMove } from './journey/sections/EmergencyFund/accountTypes'

// The flightPlan.js tiers that belong to this topic — same tier data the
// main dashboard uses, just filtered down to the ones relevant here.
const TOPIC_TIER_IDS = ['starter-cushion', 'fully-fund-emergency-savings']

const FundPanel = ({ percent, saved, goal, toGo }) => (
  <Panel title="Your cushion" step="Your goal" description="Money set aside for unexpected costs.">
    {percent != null && <Meter percent={percent} label={`${percent}% of your savings goal reached`} />}
    <FactList>
      <FactRow label="Available for emergencies" value={formatDollars(saved)} />
      <FactRow label="Your goal" value={formatDollars(goal)} caption="Three to six months of what you spend in a month" />
      {toGo != null && <FactRow label="Still to save" value={formatDollars(toGo)} caption={toGo === 0 ? 'Goal reached' : undefined} />}
    </FactList>
  </Panel>
)

const OpenAccountCard = ({ isMoving, onOpenGuide, onConfirm, onDefer }) => (
  <Panel className="plan-priority" title={isMoving ? 'Move your emergency fund to Fidelity' : 'Open your emergency fund account'}>
    <button
      type="button"
      onClick={() => onOpenGuide?.('fidelity-setup')}
      className="plan-action my-3 w-full sm:w-fit"
    >
      Open the Fidelity guide <ArrowRight className="size-4" aria-hidden="true" />
    </button>
    <TaskCheckbox onChange={onConfirm} label={isMoving ? "I've moved it to Fidelity" : "I've opened my Fidelity account"} />
    <button type="button" className="mt-2 min-h-11 px-2 text-sm font-medium text-canvas-muted hover:text-canvas-heading" onClick={onDefer}>
      {isMoving ? 'Keep my current account' : 'Decide later'}
    </button>
  </Panel>
)

const EmergencyFundTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, sectionState, onStartSetup, onRedoSetup, onReviewStep, viewId, onChangeView, fundingNotice, onOpenGlossary, cashflow, retirementKnown, onOpenPaycheckPlan, onOpenHome }) => {
  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0
  const hasAccount = journeyData.hasEmergencyFund === true
  const type = hasAccount ? journeyData.existingEmergencyFundType : null
  const provider = hasAccount ? journeyData.existingEmergencyFundInstitution : null
  const atFidelity = hasFidelityEmergencyFund(journeyData)
  const needsMove = emergencyFundNeedsFidelityMove(journeyData)
  const tiers = plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id))
  const hasBalance = journeyData.emergencyFundCurrentAmount != null && journeyData.emergencyFundCurrentAmount !== ''
  const toGo = hasBalance && goal > 0 ? Math.max(0, goal - current) : null
  const percent = toGo != null ? Math.min(100, Math.max(0, Math.floor((current / goal) * 100))) : null
  const metrics = [
    { label: 'Available for emergencies', value: hasBalance ? formatDollars(current) : null },
    { label: 'Emergency fund goal', value: goal > 0 ? formatDollars(goal) : null },
    { label: 'Still to save', value: toGo != null ? formatDollars(toGo) : null, caption: toGo === 0 ? 'Goal reached' : 'To reach your savings goal' },
  ]

  // Opening a Fidelity account doesn't tell us which cash option they selected.
  const markOpened = () => {
    onUpdate({
      hasEmergencyFund: true,
      existingEmergencyFundInstitution: FIDELITY,
      existingEmergencyFundType: '',
      emergencyAccountSetupDeferred: false,
    })
    onOpenHome()
  }
  const defer = () => {
    onUpdate('emergencyAccountSetupDeferred', true)
    onOpenHome()
  }
  const markMoved = () => onUpdate({ existingEmergencyFundInstitution: FIDELITY, existingEmergencyFundType: '', moveToFidelity: null })

  const needsAccount = journeyData.hasEmergencyFund === false
  const views = [
    {
      id: 'savings', label: 'Your savings and goal', title: 'My emergency savings', icon: PiggyBank,
      description: 'Your balance, your target, and what is left to save',
      content: <FundPanel percent={percent} saved={current} goal={goal} toGo={toGo} />, tierIds: TOPIC_TIER_IDS,
    },
    {
      id: 'account', label: 'Your account', title: 'Emergency fund account', icon: Landmark,
      description: 'Where the money is kept, and the bank you use',
      content: <>
        {(needsAccount || needsMove) && (
          <OpenAccountCard isMoving={needsMove} onOpenGuide={onOpenGuide} onConfirm={needsMove ? markMoved : markOpened} onDefer={needsMove ? () => onUpdate('moveToFidelity', false) : defer} />
        )}
        <Panel title="Where you keep your savings" step="What you have now">
          <FactList>
            <FactRow label="Account type" value={emergencyAccountLabel(type) || (needsAccount ? 'Not opened yet' : 'Not recorded')} />
            {provider && <FactRow label="Provider" value={provider} />}
            <FactRow
              label="The bank you use"
              value={{ large: 'National bank', regional: 'Regional bank or credit union' }[journeyData.bankType] || 'Not recorded'}
            />
          </FactList>
          {hasAccount && (
            <p className="mt-3 text-sm text-canvas-muted">
              {emergencyAccount(type)?.tip || 'Update your account type to see what to check for interest, fees and access to your money.'}
            </p>
          )}
          {atFidelity && (
            <button type="button" onClick={() => onChangeView('transfers')} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-plan-action hover:underline">
              How to transfer money in or out <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          )}
          {hasAccount && !needsMove && !atFidelity && (
            <button type="button" onClick={() => onOpenGuide('fidelity-setup')} className="mt-2 min-h-11 text-sm font-medium text-plan-action hover:underline">
              Explore Fidelity’s setup guide
            </button>
          )}
        </Panel>
      </>,
    },
  ]
  if (atFidelity) {
    views.push({
      id: 'transfers', label: 'Fidelity transfer guides', title: 'Fidelity emergency fund transfers', icon: ArrowLeftRight,
      description: 'Add to your emergency fund or move money back to your bank',
      content: <FidelityTransfers />,
    })
  }
  let nextStep = null
  if (needsEmergencyAccount(journeyData) || needsMove) {
    nextStep = {
      label: needsMove ? 'Move your emergency savings to Fidelity' : 'Set up your emergency fund account',
      view: 'account', accountSetup: true,
    }
  } else if (!atFidelity && journeyData.moveToFidelity == null && (offerFidelityMove(type) || type === 'bank')) {
    // Older plans recorded the bank account without asking about a move.
    const index = sectionState.steps.findIndex(({ name }) => name === 'What you have now')
    if (index >= 0) {
      nextStep = {
        label: 'Could your emergency savings earn more?',
        description: 'Compare your bank account with Fidelity and decide where to keep your money.',
        onClick: () => onReviewStep(index),
      }
    }
  }

  return (
    <TopicPageShell
      onOpenGlossary={onOpenGlossary}
      title="Emergency Fund"
      metrics={metrics}
      tiers={tiers}
      journeyData={journeyData}
      onUpdate={onUpdate}
      onOpenGuide={onOpenGuide}
      sectionState={sectionState}
      onStartSetup={onStartSetup}
      onRedoSetup={onRedoSetup}
      onReviewStep={onReviewStep}
      views={views}
      viewId={viewId}
      onChangeView={onChangeView}
      fundingNotice={fundingNotice}
      nextStep={nextStep}
      sectionPlan={getSectionPlan('emergencyFund', { journeyData, cashflow, retirementKnown })}
      onOpenPaycheckPlan={onOpenPaycheckPlan}
    />
  )
}

export default EmergencyFundTopicPage
