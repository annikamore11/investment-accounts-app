'use client'

import { getMonthlyIncome, hasTaxesWithheld } from '@/utils/budgetMath'
import TopicPageShell from './TopicPageShell'
import { AmountField } from './InlineFields'
import { CashflowPanel, IncomePanel, SpendingPanel } from './BudgetDashboard'

// The flightPlan.js tier that belongs to this topic — same tier data the
// main dashboard uses, just filtered down to the one relevant here.
const TOPIC_TIER_IDS = ['pay-down-high-interest-debt']

// Only for the empty state: there's nothing on the page to click yet, so
// this asks for the two figures outright. Once they exist, every one of
// them is edited where it's shown instead (see EditableMoney) — no
// separate "update your info" screen to go hunting for.
const FirstNumbersPanel = ({ journeyData, incomeField, onUpdate }) => (
  <div className="card space-y-3">
    <h2 className="font-bold text-primary-900">Add your numbers</h2>
    <p className="text-sm text-primary-600">
      Put these in and this page fills in with your cashflow. You can change them here any time.
    </p>
    <AmountField
      label="Monthly take-home income"
      value={journeyData[incomeField]}
      onSave={(value) => onUpdate(incomeField, value)}
    />
    <AmountField
      label="Monthly expenses"
      value={journeyData.monthlyExpenses}
      onSave={(value) => onUpdate('monthlyExpenses', value)}
    />
  </div>
)

// Always reachable from the sidebar, whether or not this section of Set Up
// has even been started — someone who hasn't answered income/expense
// questions yet just sees a prompt for the two numbers. Everything on this
// page is editable in place, so nothing here bounces back into Set Up.
const BudgetTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, onBack }) => {
  const tiers = plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id))
  // Matches getMonthlyIncome's own branch — editing has to write back to
  // whichever field it's actually reading from.
  const incomeField = hasTaxesWithheld(journeyData) ? 'monthlyIncome' : 'netIncomeSelfEmployed'
  const hasFigures = getMonthlyIncome(journeyData) > 0 || (journeyData.monthlyExpenses || 0) > 0

  // Nothing to show yet — a tab bar over empty panels would be worse than
  // one clear way in, so the page stays single-panel until there are
  // figures to split up.
  if (!hasFigures) {
    return (
      <TopicPageShell
        title="Budget & Income"
        tiers={tiers}
        journeyData={journeyData}
        onUpdate={onUpdate}
        onOpenGuide={onOpenGuide}
        onBack={onBack}
      >
        <FirstNumbersPanel journeyData={journeyData} incomeField={incomeField} onUpdate={onUpdate} />
        <div className="mb-4" />
      </TopicPageShell>
    )
  }

  return (
    <TopicPageShell
      title="Budget & Income"
      tiers={tiers}
      journeyData={journeyData}
      onUpdate={onUpdate}
      onOpenGuide={onOpenGuide}
      onBack={onBack}
      tabs={[
        {
          id: 'budget',
          label: 'Budget',
          // Cashflow and where it goes are one story — what's coming in
          // against what's going out, then the breakdown of the going-out
          // half — so they read in one scroll rather than across a tab.
          content: (
            <>
              <CashflowPanel journeyData={journeyData} incomeField={incomeField} onUpdate={onUpdate} />
              <SpendingPanel journeyData={journeyData} onUpdate={onUpdate} />
            </>
          ),
        },
        {
          id: 'income',
          label: 'Income',
          content: <IncomePanel journeyData={journeyData} incomeField={incomeField} onUpdate={onUpdate} />,
        },
      ]}
    />
  )
}

export default BudgetTopicPage
