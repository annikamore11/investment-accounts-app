'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FidelityEvaluatorLink, FundList } from './FundResearch'
import { currentRothChoices, currentRothHoldings, rothInvestmentAnswer } from '@/utils/retirementInvestments'

// Age adds context to the time horizon, without assuming a withdrawal date.
const ageNotes = new Map([
  ['18-25', {
    title: 'Time to ride out market swings',
    text: 'If retirement is decades away, a market drop today leaves more time to recover before you need the money. That’s why some younger investors accept bigger swings in stocks for the chance of more growth.',
  }],
  ['26-35', {
    title: 'Growth over decades',
    text: 'With decades until withdrawals, some investors accept short-term losses for the growth potential of stocks. A broad stock fund spreads risk across many companies, though it can still fall with the market.',
  }],
  ['36-45', {
    title: 'Balancing growth and stability',
    text: 'Stocks can provide growth for money that will stay invested for years. Some investors also hold bonds to soften the ups and downs as they get closer to using their savings.',
  }],
  ['46+', {
    title: 'When withdrawals get closer',
    text: 'If you’ll need money soon, a market drop could mean selling stocks at a loss. Some investors hold bonds or cash for nearer expenses and keep stocks for longer-term growth. Bonds can lose value too.',
  }],
])

function RetirementTimeline({ age }) {
  const note = ageNotes.get(age)
  return (
    <div className="rounded-xl bg-plan-highlight-surface p-4 text-plan-action">
      {note && <p className="mb-1 text-[13px] font-medium">Ages {age.replace('-', '–')}</p>}
      <h3 className="font-semibold">{note?.title ?? 'Why your timeline matters'}</h3>
      <p className="mt-1 text-sm leading-relaxed">{note?.text ??
        'The longer you can leave money invested, the more time you have to recover from a market drop. As withdrawals get closer, some investors add bonds or cash to reduce swings.'}</p>
    </div>
  )
}

function RetirementFundResearch() {
  return <div className="space-y-4 pb-2 text-sm leading-relaxed">
    <p className="text-canvas-muted">
      One place to start is a <strong className="text-canvas-heading">target-date fund</strong>. It holds a mix of investments and usually shifts from stocks toward bonds as its target year approaches.
    </p>
    <FidelityEvaluatorLink />
    <ol className="list-decimal space-y-3 pl-5 text-canvas-muted marker:font-semibold marker:text-plan-action">
      <li className="pl-1">
        <strong className="text-canvas-heading">Use one filter.</strong> Under <strong>Quick Criteria</strong>, open <strong>All Classes, All Categories</strong>. Expand <strong>Allocation</strong> to find the target-date funds.
      </li>
      <li className="pl-1">
        <strong className="text-canvas-heading">Try a year.</strong> Choose a target date close to when you might retire, then select <strong>View Funds</strong>. A rough guess is fine.
      </li>
      <li className="pl-1">
        <strong className="text-canvas-heading">Compare two funds with the same year.</strong> Look at how much each holds in stocks and bonds, then compare the <strong>expense ratio</strong>. That’s the annual fee. A 0.10% fee costs about $1 a year per $1,000 invested.
      </li>
    </ol>
  </div>
}

export default function RothReview({ data, onPlan }) {
  const answer = rothInvestmentAnswer(data)
  const holdings = answer === 'invested' ? currentRothHoldings(data) : []
  const choices = currentRothChoices(data)
  const [expanded, setExpanded] = useState(!holdings.length && !choices.length && answer !== 'invested')
  return <div className="space-y-5">
    {holdings.length > 0 ? <FundList title="Current holdings" rows={holdings} />
      : <p className="text-sm text-canvas-muted">{answer === 'invested' ? 'You marked this account as invested. No funds are listed yet.'
        : answer === 'unsure' ? 'You weren’t sure what you own. You can add your holdings later.'
          : 'No current holdings recorded.'}</p>}
    {choices.length > 0 && <FundList title="Planned investments" rows={choices} />}
    <RetirementTimeline age={data.age} />
    <div className="border-t border-chrome-border pt-2">
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left font-semibold text-plan-action"
        aria-expanded={expanded} aria-controls="roth-research" onClick={() => setExpanded(!expanded)}>
        How to research retirement funds <ChevronDown aria-hidden="true" className={`size-5 shrink-0 ${expanded ? 'rotate-180' : ''}`} />
      </button>
      <div id="roth-research" hidden={!expanded}>
        <RetirementFundResearch />
        <button type="button" className="guide-link" onClick={onPlan}>{choices.length ? 'Edit my planned investments' : 'Record my own choices'}</button>
      </div>
    </div>
  </div>
}
