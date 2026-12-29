'use client'

import { Banknote, CalendarDays, CreditCard, Pencil, Wallet } from 'lucide-react'
import { formatCents, getConfirmedPaycheckPlan, getPayAfterTaxSetAside, getTakeHomeBreakdown } from '@/utils/paycheckPlan'
import TopicPageShell, { formatDollars } from './TopicPageShell'
import { PlanUpdateButton } from './PlanUpdateActions'
import { Panel } from './TopicPanels'
import { CashflowPanel, DebtPanel, IncomePanel, SpendingPanel } from './BudgetDashboard'
import IncomeChangeNotice from './IncomeChangeNotice'
import PaycheckPlan from './PaycheckPlan'
import PlanActionCard from './PlanActionCard'

// The flightPlan.js tier that belongs to this topic — same tier data the
// main dashboard uses, just filtered down to the one relevant here.
const TOPIC_TIER_IDS = ['pay-down-high-interest-debt']

const EMPLOYMENT_LABELS = {
  'employed-company': 'Employed at a company',
  'self-employed': 'Self-employed',
  unemployed: 'Not currently working',
}

const WorkPanel = ({ journeyData, needsIncomeUpdate }) => (
  <Panel title="Your work" step="Work and age">
    <p className="mt-1 text-sm text-canvas-muted">
      {EMPLOYMENT_LABELS[journeyData.employment] || 'Employment details not recorded'}
      {journeyData.hasEmployer401k === true && ' · Workplace retirement plan'}
    </p>
    {needsIncomeUpdate && (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 rounded-lg bg-plan-highlight-surface px-3 py-2">
        <p className="text-sm font-medium text-canvas-heading">Your work details changed. Update your pay next.</p>
        <PlanUpdateButton step="Income" followUp />
      </div>
    )}
  </Panel>
)

const BudgetTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, sectionState, onStartSetup, onRedoSetup, onReviewStep, incomeNotice, onAcknowledgeIncomeChange, viewId, onChangeView, cashflow, retirementKnown, onOpenRetirement, onOpenAutomation, onOpenGlossary, pendingAccountSetup, onOpenAccountSetup, onOpenHome }) => {
  const tiers = plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id))
  const { expenses, debtMinPayments, freeToInvest, iraMonthly, provisional, hasIncome, hasSpending, status } = cashflow
  const needsIncomeUpdate = sectionState?.reviewSteps.some(({ name, needsUpdate }) => name === 'Income' && needsUpdate)
  const hasCashflow = status !== 'unknown'
  const paycheckPlan = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
  const shortfall = status === 'shortfall' && !paycheckPlan
  const bufferCents = paycheckPlan ? getTakeHomeBreakdown(cashflow, paycheckPlan.allocations).bufferCents : null
  const metrics = [
    {
      label: paycheckPlan ? 'Monthly checking buffer' : shortfall ? 'Monthly shortfall' : 'Available each month',
      value: paycheckPlan ? formatCents(bufferCents) : hasCashflow ? formatDollars(Math.abs(freeToInvest)) : null,
      caption: paycheckPlan ? 'After expenses and savings in your confirmed plan' : hasCashflow
        ? `${provisional ? 'Estimated after' : 'After'} bills, debt minimums${iraMonthly > 0 ? ', and your Roth IRA' : ''}`
        : undefined,
      warning: shortfall,
    },
    {
      label: cashflow.taxesWithheld === false ? 'Pay after tax set-aside' : 'Monthly take-home',
      value: hasIncome ? formatDollars(getPayAfterTaxSetAside(cashflow, paycheckPlan?.allocations)) : null,
      caption: hasIncome ? (cashflow.taxesWithheld === false ? 'Each month, before bills and savings' : 'After taxes and payroll deductions') : 'Add or update your pay below',
    },
    { label: 'Monthly bills and debt', value: hasSpending ? formatDollars(expenses + debtMinPayments) : null },
  ]
  const views = [
    {
      id: 'budget', label: 'Your monthly budget', description: 'What you spend, and what is left', title: 'My budget', icon: Wallet,
      content: <>{hasCashflow && <CashflowPanel journeyData={journeyData} paycheckPlan={paycheckPlan} />}<SpendingPanel journeyData={journeyData} /></>,
    },
    {
      id: 'pay', label: 'Where your pay goes', primaryLabel: 'See where your pay goes', description: 'Take-home pay, and what it is already committed to', title: 'Where my pay goes', icon: Banknote,
      content: <>
        <IncomeChangeNotice notice={incomeNotice} onAcknowledge={onAcknowledgeIncomeChange} />
        <IncomePanel journeyData={journeyData} paycheckPlan={paycheckPlan} onOpenPaycheckPlan={() => onChangeView('paycheck-plan')} />
      </>,
    },
    {
      id: 'debt', label: 'Your debts', description: 'Balances, rates and minimum payments', title: 'My debt', icon: CreditCard, tierIds: TOPIC_TIER_IDS,
      content: <DebtPanel journeyData={journeyData} />,
    },
    {
      id: 'paycheck-plan', label: 'Your Paycheck Plan', primaryLabel: 'Build your Paycheck Plan', description: 'Decide what each payday is for, and see what is left over', title: 'Paycheck Plan', icon: CalendarDays,
      content: pendingAccountSetup && !journeyData.planFocus?.kind ? (
        <PlanActionCard title={pendingAccountSetup.title} description={pendingAccountSetup.reason} label={pendingAccountSetup.action} onClick={() => onOpenAccountSetup(pendingAccountSetup)} />
      ) : <PaycheckPlan key={journeyData.payFrequency} {...{ journeyData, cashflow, retirementKnown, onUpdate, onChangeView, onOpenRetirement, onOpenAutomation, onOpenAccountSetup, onOpenHome }} />,
    },
    {
      id: 'info', label: 'Update your answers', title: 'Update your answers', icon: Pencil, quiet: true,
      content: <>
        <WorkPanel journeyData={journeyData} needsIncomeUpdate={needsIncomeUpdate} />
        <Panel title="Change an answer">
          <div className="mt-2 flex flex-wrap gap-3">
            <PlanUpdateButton step="Income" />
            <PlanUpdateButton step="Monthly spending" />
            <PlanUpdateButton step="Debt" />
          </div>
        </Panel>
      </>,
    },
  ]
  const nextStep = shortfall
    ? { label: 'Review your monthly budget', description: 'Your recorded expenses and contributions exceed your take-home pay.', view: 'budget' }
    : incomeNotice ? { label: 'See what changed in your pay breakdown', view: 'pay' }
      : !paycheckPlan && status === 'balanced' ? { label: 'Review your paycheck plan', description: 'Your take-home pay is already assigned.', view: 'paycheck-plan' } : null

  return (
    <TopicPageShell
      onOpenGlossary={onOpenGlossary}
      title="Budget & Income"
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
      nextStep={nextStep}
      primaryViewId={paycheckPlan ? 'pay' : 'paycheck-plan'}
    />
  )
}

export default BudgetTopicPage
