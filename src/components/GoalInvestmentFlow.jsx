'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { validateHoldings } from '@/utils/retirementInvestments'
import { goalInvestmentFields, nextInvestmentPreference } from '@/utils/goalAccount'
import RiskTolerance from './journey/sections/Investing/RiskTolerance'
import InvestmentMethodSelection from './journey/sections/Investing/InvestmentMethodSelection'
import { StepChromeProvider } from './ui/StepChromeContext'
import HoldingFields, { blankHolding, logExplanation } from './HoldingFields'
import InvestmentSplit from './InvestmentSplit'
import FundResearch from './FundResearch'
import DepositGuide from './DepositGuide'
import InvestingApproach from './InvestingApproach'
import { Panel } from './TopicPanels'

const secondary = 'min-h-11 text-sm font-semibold text-plan-action hover:underline'

export default function GoalInvestmentFlow({ journeyData, confirmedPlan, onUpdate, onReview, onContinue, timeline, monthlyTarget, planningStep, onPause, continueLabel }) {
  const setup = journeyData.goalAccountSetup
  const record = setup.investments ?? { status: 'not-yet' }
  const invested = record.status === 'invested'
  const managed = journeyData.investmentMethod === 'managed'
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(() => record.choices?.length ? record.choices : [blankHolding])
  const { holdings, error, total } = validateHoldings(draft)
  const [research, setResearch] = useState(false)
  const [reviewStep, setReviewStep] = useState(null)
  const missing = nextInvestmentPreference(journeyData)
  const preference = reviewStep ?? missing
  const hasGuide = invested || record.choices?.length
  const start = useRef(null)
  useLayoutEffect(() => {
    const el = start.current
    if (el && el.getBoundingClientRect().top < 0) {
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'start' })
    }
  }, [preference, editing, research])
  const showGuide = () => {
    setEditing(false)
    setResearch(false)
  }
  const saveChoices = () => {
    if (error) return
    onUpdate('goalAccountSetup', { ...setup, investments: { ...record, choices: holdings } })
    showGuide()
  }

  if (confirmedPlan && preference) {
    const risk = preference === 'risk'
    const save = (field, value) => {
      if (journeyData[field] !== value) onUpdate({ [field]: value, investingApproachReviewed: false })
      setReviewStep(risk ? 'strategy' : null)
    }
    return (
      <div ref={start} tabIndex={-1} className="scroll-mt-5 outline-none">
        <p className="mb-3 text-sm font-medium text-plan-action wrap-anywhere">
          {journeyData.investingGoals?.[0]?.name || 'Your goal'} · {risk ? '1 of 2 · Risk tolerance' : '2 of 2 · Investment strategy'}
        </p>
        <StepChromeProvider value={{
          canGoBack: !risk || !missing,
          onBack: () => setReviewStep(risk ? null : 'risk'),
          nextLabel: risk ? 'Continue' : hasGuide && !research ? 'See my guide' : 'See my options',
        }}>
          {risk
            ? <RiskTolerance journeyData={journeyData} onNext={value => save('riskTolerance', value)} />
            : <InvestmentMethodSelection journeyData={journeyData} onNext={value => save('investmentMethod', value)} />}
        </StepChromeProvider>
        <button type="button" className={secondary} onClick={onPause}>Choose investments later</button>
      </div>
    )
  }
  const editPreferences = confirmedPlan && (
    <button type="button" className={secondary} onClick={() => setReviewStep('risk')}>Edit risk and strategy</button>
  )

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

  if (!confirmedPlan && !research) {
    return (
      <>
        <Panel title={invested ? 'Your current holdings' : hasGuide ? 'Your investment choices' : 'Explore investments'} description={journeyData.investingGoals?.[0]?.name}>
          {hasGuide && <InvestmentSplit holdings={invested ? record.holdings : record.choices} cents={0} planned={!invested} />}
          <div className="flex flex-wrap gap-x-5">
            {!missing && <button type="button" className={secondary} onClick={() => setResearch(true)}>Research investments</button>}
            {(invested || !missing) && <button type="button" className={secondary} onClick={invested ? onReview : () => setEditing(true)}>
              {invested ? 'Update my holdings' : hasGuide ? 'Edit my choices' : 'Enter my investment choices'}
            </button>}
            {missing && !hasGuide && <p className="mt-2 text-sm text-canvas-muted">You’ll choose your risk level and strategy before comparing funds in your Action plan.</p>}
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
      <div ref={start} tabIndex={-1} className="scroll-mt-5 space-y-4 outline-none">
        {record.status === 'unsure' && (
          <Panel title="Check what you already own" description="Open Holdings or Positions in your goal account. If you see investments for this goal, you can record them now.">
            <button type="button" onClick={onReview} className={secondary}>Update my answer</button>
          </Panel>
        )}
        <InvestingApproach {...{ journeyData, timeline, monthlyTarget }} monthlyDeposit={confirmedPlan?.allocations.goal} choosing />
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {!invested && <button type="button" className="plan-action" onClick={() => setEditing(true)}>Enter my investment choices</button>}
          {editPreferences}
          {research && <button type="button" className={secondary} onClick={() => setResearch(false)}>{confirmedPlan ? 'Back to my guide' : 'Back to my investments'}</button>}
          {confirmedPlan && !hasGuide && <button type="button" className={secondary} onClick={onPause}>Choose investments later</button>}
        </div>
      </div>
    )
  }

  return (
    <div ref={start} tabIndex={-1} className="scroll-mt-5 space-y-4 outline-none">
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
        {editPreferences}
        <button type="button" className="plan-action" onClick={onContinue}>{continueLabel ?? 'Continue to Automation'}</button>
      </div>
    </div>
  )
}
