'use client'

import { useState } from 'react'
import { validateHoldings } from '@/utils/retirementInvestments'
import { goalInvestmentFields } from '@/utils/goalAccount'
import HoldingFields, { blankHolding, logExplanation } from './HoldingFields'
import InvestmentSplit from './InvestmentSplit'
import FundResearch from './FundResearch'
import DepositGuide from './DepositGuide'
import InvestingApproach from './InvestingApproach'
import { Panel } from './TopicPanels'

const secondary = 'min-h-11 text-sm font-semibold text-plan-action hover:underline'

export default function GoalInvestmentFlow({ journeyData, confirmedPlan, onUpdate, onReview, onContinue, timeline, monthlyTarget, planningStep }) {
  const setup = journeyData.goalAccountSetup
  const record = setup.investments
  const invested = record.status === 'invested'
  const managed = journeyData.investmentMethod === 'managed'
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(() => record.choices?.length ? record.choices : [blankHolding])
  const { holdings, error, total } = validateHoldings(draft)
  const [research, setResearch] = useState(false)
  const showGuide = () => {
    setEditing(false)
    setResearch(false)
  }
  const saveChoices = () => {
    if (error) return
    onUpdate('goalAccountSetup', { ...setup, investments: { ...record, choices: holdings } })
    showGuide()
  }

  if (editing) {
    return (
      <Panel title="Which investments would you like for this goal?" description={logExplanation}>
        <div className="mt-4 space-y-3">
          {managed && <p className="text-sm text-canvas-text">You can select Managed portfolio and record the service or mix your provider proposed.</p>}
          <HoldingFields label="Goal" planned {...{ draft, setDraft, error, total }} />
          <FundResearch />
          <div className="flex flex-wrap gap-4">
            <button type="button" className="plan-action disabled:opacity-50" disabled={!!error} onClick={saveChoices}>{confirmedPlan ? 'Save choices and see the guide' : 'Save my choices'}</button>
            <button type="button" className={secondary} onClick={() => setEditing(false)}>Back</button>
          </div>
        </div>
      </Panel>
    )
  }

  const hasGuide = invested || record.choices?.length
  if (!confirmedPlan && !research) {
    return (
      <>
        <Panel title={invested ? 'Your current holdings' : hasGuide ? 'Your investment choices' : 'Explore investments'} description={journeyData.investingGoals?.[0]?.name}>
          {hasGuide && <InvestmentSplit holdings={invested ? record.holdings : record.choices} cents={0} planned={!invested} />}
          <div className="flex flex-wrap gap-x-5">
            <button type="button" className={secondary} onClick={() => setResearch(true)}>Research investments</button>
            <button type="button" className={secondary} onClick={invested ? onReview : () => setEditing(true)}>
              {invested ? 'Update my holdings' : hasGuide ? 'Edit my choices' : 'Enter my investment choices'}
            </button>
          </div>
        </Panel>
        <Panel className="plan-priority" title="Plan your monthly deposit" description={planningStep.description}>
          <button type="button" className="plan-action mt-3" onClick={planningStep.onClick}>{planningStep.label}</button>
        </Panel>
      </>
    )
  }

  if (!hasGuide || research) {
    return (
      <>
        {record.status === 'unsure' && (
          <Panel title="Check what you already own" description="Open Holdings or Positions in your goal account. If you see investments for this goal, you can record them now.">
            <button type="button" onClick={onReview} className={secondary}>Update my answer</button>
          </Panel>
        )}
        <InvestingApproach {...{ journeyData, timeline, monthlyTarget }} monthlyDeposit={confirmedPlan?.allocations.goal} choosing />
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {!invested && <button type="button" className="plan-action" onClick={() => setEditing(true)}>Enter my investment choices</button>}
          {research && <button type="button" className={secondary} onClick={() => setResearch(false)}>{confirmedPlan ? 'Back to my guide' : 'Back to my investments'}</button>}
          {confirmedPlan && !hasGuide && <button type="button" className={secondary} onClick={onContinue}>Choose investments later</button>}
        </div>
      </>
    )
  }

  return (
    <>
      <DepositGuide
        goal journeyData={journeyData} confirmedPlan={confirmedPlan}
        choices={invested ? null : record.choices}
        onEdit={invested ? onReview : () => setEditing(true)}
      />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {!invested && (
          <button type="button" className={secondary} onClick={() => onUpdate(goalInvestmentFields(journeyData, 'invested', record.choices))}>
            I own these now. Save as holdings
          </button>
        )}
        <button type="button" className={secondary} onClick={() => setResearch(true)}>Research investments</button>
        <button type="button" className="plan-action" onClick={onContinue}>Continue to Automation</button>
      </div>
    </>
  )
}
