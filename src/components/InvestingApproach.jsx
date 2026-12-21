'use client'

import { ArrowRight } from 'lucide-react'
import { formatCents } from '@/utils/paycheckPlan'
import { getGoalAccountType, isShortTermGoal } from '@/utils/accountSetup'
import { FIDELITY_TRANSFER_URL } from '@/utils/goalAccount'
import FundResearch from './FundResearch'
import { FundComparisons } from './InvestingRecommendations'
import { PlanUpdateButton } from './PlanUpdateActions'
import { Panel } from './TopicPanels'

export default function InvestingApproach({ journeyData, timeline, monthlyTarget, monthlyDeposit, onContinue, choosing = false }) {
  const goal = journeyData.investingGoals?.[0]
  const setup = journeyData.goalAccountSetup
  const cash = getGoalAccountType(goal, setup) === 'cash'
  const managed = journeyData.investmentMethod === 'managed'
  const risk = Number(journeyData.riskTolerance)
  const method = cash ? 'Savings or money market' : managed ? 'Managed investing' : 'Choosing your own investments'
  const detail = [goal?.name, monthlyDeposit && `${formatCents(monthlyDeposit)}/month`, timeline, !cash && `Risk tolerance ${risk}/10`].filter(Boolean).join(' · ')
  const timing = isShortTermGoal(goal)
    ? 'You’ll need this money in less than three years. Consider what you’d do if the market dropped just before then.'
    : 'Think about whether you could wait to sell if the market fell near your goal date.'
  const riskNote = risk <= 3 ? 'You prefer smaller swings. Compare how much each fund holds in stocks, bonds and cash.'
    : risk <= 6 ? 'You’re comfortable with some ups and downs. Compare funds that mix stocks and bonds.'
      : 'You’re comfortable with bigger swings. Funds with more stocks can also fall more sharply.'

  const steps = cash ? [
    ['Know where your money is', 'Check what your savings earn and how quickly you can withdraw them. Money market funds can lose value and have no FDIC insurance.'],
    ['Track this goal separately', 'If you also keep emergency savings here, count only the money set aside for this goal.'],
    ['Plan your deposits', monthlyTarget === 0 ? 'You’ve reached your target. Review your goal before adding more.' : monthlyTarget
      ? `To reach your target, you’d need about $${monthlyTarget.toLocaleString('en-US')} a month before interest. You can decide what fits in your Paycheck Plan.`
      : 'Use your Paycheck Plan to decide how much to set aside each payday.'],
  ] : managed ? [
    ['Tell your provider about your goal', `Share when you need the money and how you feel about losses. ${timing}`],
    ['Review the proposed investments', `${riskNote} Check how the service spreads your money across different investments and what it charges.`],
    ['Check when investing starts', 'Your provider chooses and manages investments for you. Confirm the minimum deposit and when your first deposit will be invested.'],
  ] : [
    ['Start with your timeline', timing],
    ['Compare funds', `${riskNote} Look for a mix of companies and industries so one business has less impact on your savings.`],
    choosing ? ['Compare two approaches', 'A balanced fund combines stocks and bonds in one purchase. Choosing separate broad stock and bond funds gives you control over the mix. Compare their fees, risks and overlap.'] :
    ['Make your first purchase', 'A deposit starts as cash. When you’re ready, select your goal account, enter the fund and amount, then preview the order. Leave your emergency savings untouched.'],
  ]

  return (
    <Panel title={method} description={detail} step={cash ? 'Your goal' : 'How you invest'}>
      {!cash && <PlanUpdateButton step="Risk tolerance" />}
      {!cash && <p className="mt-2 max-w-prose text-canvas-text">
        {managed
          ? 'A managed service uses your answers to choose and adjust a mix of investments. You decide whether that mix fits your goal.'
          : 'Your strategy connects when you need the money with how much risk you can take. A fund lets you buy a mix of investments in one purchase.'}
      </p>}
      {setup?.moveToFidelity === false && <p className="mt-3 text-canvas-muted">Your money is staying at the bank for now. Use these steps when you’re ready to invest.</p>}
      <ol className="mt-3 divide-y divide-chrome-border border-y border-chrome-border">
        {steps.map(([title, text], index) => (
          <li key={title} className="flex gap-3 py-4">
            <span className="font-semibold tabular-nums text-plan-action">{index + 1}.</span>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-canvas-heading">{title}</h3>
              <p className="mt-1 max-w-prose text-sm leading-relaxed text-canvas-text">{text}</p>
              {!cash && index === 1 && <FundResearch />}
              {!cash && !managed && index === 1 && (
                <details>
                  <summary className="w-fit cursor-pointer py-2 font-medium text-plan-action">See example funds</summary>
                  <FundComparisons riskTolerance={risk} />
                </details>
              )}
              {index === 2 && setup?.moveToFidelity && setup.status === 'ready' && (
                <a href={FIDELITY_TRANSFER_URL} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-medium text-plan-action underline underline-offset-4">How to transfer money from your bank to Fidelity</a>
              )}
            </div>
          </li>
        ))}
      </ol>
      {onContinue && (
        <button type="button" onClick={onContinue} className="plan-action mt-5 w-full sm:w-fit">
          Choose my focus <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      )}
    </Panel>
  )
}
