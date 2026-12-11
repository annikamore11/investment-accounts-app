'use client'

import TopicPageShell from './TopicPageShell'
import { AmountField, TextField } from './InlineFields'
import InvestingRecommendations from './InvestingRecommendations'

// The flightPlan.js tier that belongs to this topic — same tier data the
// main dashboard uses, just filtered down to the one relevant here.
const TOPIC_TIER_IDS = ['invest-beyond-retirement']

const METHOD_OPTIONS = [
  {
    value: 'managed',
    label: 'Managed (Fidelity Go)',
    detail: 'Fidelity picks and rebalances the investments for you, for a small fee.',
  },
  {
    value: 'self-directed',
    label: 'Self-directed',
    detail: 'You choose the funds yourself. Cheaper, and a short list of what to buy is below.',
  },
]

// A choice between two options is a radio group, not a pair of pills that
// look like buttons — the control says "pick one of these", and the one
// that's picked is unmistakable.
const MethodPanel = ({ method, onUpdate }) => (
  <div className="card">
    <fieldset>
      <legend className="font-bold text-primary-900">How you want to invest</legend>
      <p className="mt-0.5 text-sm text-primary-600">
        Either works. This only changes what we recommend you put the money into.
      </p>

      <div className="mt-4 space-y-3">
        {METHOD_OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-primary-200 p-4 transition-colors hover:border-primary-300 has-[:checked]:border-accent-green-600 has-[:checked]:bg-accent-green-50"
          >
            <input
              type="radio"
              name="investment-method"
              value={option.value}
              checked={method === option.value}
              onChange={() => onUpdate('investmentMethod', option.value)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-primary-400 bg-white transition-all peer-checked:border-[7px] peer-checked:border-accent-green-600 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-green-600 peer-focus-visible:ring-offset-2"
            />
            <span className="min-w-0">
              <span className="block text-sm font-bold text-primary-900">{option.label}</span>
              <span className="mt-0.5 block text-sm text-primary-600">{option.detail}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  </div>
)

const GoalPanel = ({ goal, onUpdateGoalField }) => (
  <div className="card space-y-3">
    <div>
      <h2 className="font-bold text-primary-900">What you&apos;re investing for</h2>
      <p className="mt-0.5 text-sm text-primary-600">
        Money you&apos;ll want before retirement — a house, a sabbatical, anything with a date on it.
      </p>
    </div>
    <TextField
      label="Saving for"
      value={goal.name}
      placeholder="House down payment..."
      onSave={(value) => onUpdateGoalField('name', value)}
    />
    <AmountField
      label="Target amount"
      value={goal.amount}
      onSave={(value) => onUpdateGoalField('amount', String(value))}
    />
    <TextField
      label="Years until needed"
      value={goal.timeframe}
      placeholder="<1, 5, 10, none"
      width="w-28"
      onSave={(value) => onUpdateGoalField('timeframe', value)}
    />
  </div>
)

// Always reachable from the sidebar, whether or not this section of Set Up
// has even been started — someone who hasn't chosen an investing method
// yet just sees neither option selected. Method and goal are edited right
// here instead of bouncing back into Set Up.
const InvestingTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, onBack }) => {
  const method = journeyData.investmentMethod
  const goal = journeyData.investingGoals?.[0] || { name: '', amount: '', timeframe: '' }
  const tiers = plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id))

  const updateGoalField = (field, value) => onUpdate('investingGoals', [{ ...goal, [field]: value }])

  return (
    <TopicPageShell
      title="Investing"
      tiers={tiers}
      journeyData={journeyData}
      onUpdate={onUpdate}
      onOpenGuide={onOpenGuide}
      onBack={onBack}
      tabs={[
        {
          id: 'goal',
          label: 'Your goal',
          content: <GoalPanel goal={goal} onUpdateGoalField={updateGoalField} />,
        },
        {
          id: 'method',
          label: 'How you invest',
          // The recommendations only exist for the self-directed path, and
          // they're the answer to "what do I actually buy?" — so they sit
          // with the choice that produced them.
          content: (
            <>
              <MethodPanel method={method} onUpdate={onUpdate} />
              {method === 'self-directed' && (
                <div className="mt-4">
                  <InvestingRecommendations journeyData={journeyData} />
                </div>
              )}
            </>
          ),
        },
      ]}
    />
  )
}

export default InvestingTopicPage
