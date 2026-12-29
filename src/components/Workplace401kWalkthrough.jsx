'use client'

import { useState } from 'react'
import { formatMatchTarget, formatRetirementRate, getContributionSummary, getMatchBeforeRothSuggestion } from '@/utils/retirementMath'
import WalkthroughStep, { walkthroughButton, walkthroughLink } from './ui/WalkthroughStep'

const titles = ['Why start with your workplace plan?', 'What to ask HR or Benefits', 'Compare Roth and traditional contributions', 'Finish enrolling and check your pay']

export default function Workplace401kWalkthrough({ journeyData, onEdit, onOpenInvestments, onExit, exitLabel = 'Back to Retirement dashboard' }) {
  const [step, setStep] = useState(0)
  const { user, company, matchKnown, needsMatchPay, fullMatchContribution } = getContributionSummary(journeyData)
  const matchSuggestion = getMatchBeforeRothSuggestion(journeyData)
  const firstTitle = matchSuggestion?.title ?? titles[0]

  return (
    <WalkthroughStep
      step={step}
      total={titles.length}
      title={step === 0 ? firstTitle : titles[step]}
      onBack={step > 0 ? () => setStep(step - 1) : undefined}
      onNext={step < titles.length - 1 ? () => setStep(step + 1) : onExit}
      nextLabel={step < titles.length - 1 ? 'Continue' : exitLabel}
      secondaryActions={step === titles.length - 1 && (
        <>
          <button type="button" className={walkthroughButton} onClick={onOpenInvestments}>Review 401(k) investments</button>
          <button type="button" className={walkthroughButton} onClick={onEdit}>Update my 401(k) details</button>
        </>
      )}
    >
      {step === 0 && (
        <>
          <p>Your 401(k) lets you save for retirement through payroll. Contributions come out of each paycheck once you enroll.</p>
          {company > 0 ? (
            <dl className="grid gap-3 rounded-lg border border-chrome-border bg-chrome p-4 sm:grid-cols-3">
              <div><dt className="text-sm text-canvas-muted">You contribute now</dt><dd className="font-semibold text-canvas-heading">{journeyData.userContribution === '' || journeyData.userContribution == null ? 'Unknown' : formatRetirementRate(user)}</dd></div>
              <div><dt className="text-sm text-canvas-muted">Your contribution for the full match</dt><dd className="font-semibold text-canvas-heading">{formatMatchTarget(fullMatchContribution)}</dd></div>
              <div><dt className="text-sm text-canvas-muted">Employer adds at the full match</dt><dd className="font-semibold text-canvas-heading">{formatRetirementRate(company)}</dd></div>
            </dl>
          ) : (
            <p>{needsMatchPay ? 'Add regular pay in Budget & Income to calculate your capped match.' : matchKnown
              ? 'You recorded no current match. You can still use the plan to save through payroll. Ask if a match starts after you’ve worked there for a certain amount of time.'
              : 'Some employers add money when you contribute. Ask whether yours offers a match and what you’d need to contribute to receive it.'}</p>
          )}
          <p>{matchSuggestion?.detail ?? 'Pick an amount you can fit into your budget. You can check with your plan about increasing it later.'}</p>
        </>
      )}
      {step === 1 && (
        <>
          <p>Start with your benefits portal or ask HR or your plan administrator for the enrollment link or forms.</p>
          <blockquote className="rounded-lg border border-chrome-border bg-chrome px-4 py-3 text-canvas-heading">Hi, I’d like to start contributing to my 401(k). Where do I enroll, and when can I start?</blockquote>
          <ul className="list-disc space-y-2 pl-5">
            {!matchKnown && <li>Where can I find the Summary Plan Description? Does my employer match, and what percentage of my pay gets the full match?</li>}
            {company > 0 && <li>When do I get to keep the employer contributions if I leave?</li>}
            <li>Do you offer Roth and traditional contributions?{company > 0 || !matchKnown ? ' Do both count toward the match?' : ''}</li>
            <li>Where do I pick investments, and when will the deduction appear on my paycheck?</li>
          </ul>
        </>
      )}
      {step === 2 && (
        <>
          <p>{journeyData.canContributeRothIn401k === true
            ? 'You said your plan offers Roth contributions. You can choose them on the same workplace enrollment form or portal.'
            : 'Check whether your plan offers Roth contributions. If it does, you can choose them when you enroll or update your payroll elections.'}</p>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-chrome-border bg-chrome p-4">
              <dt className="font-semibold text-canvas-heading">Roth 401(k)</dt>
              <dd className="mt-1">Pay income tax now. Qualified withdrawals are tax-free. This may appeal to you if you expect a higher tax rate later.</dd>
            </div>
            <div className="rounded-lg border border-chrome-border bg-chrome p-4">
              <dt className="font-semibold text-canvas-heading">Traditional 401(k)</dt>
              <dd className="mt-1">Generally lower your taxable income now. Pay income tax on withdrawals later. This may leave more take-home pay today for the same contribution.</dd>
            </div>
          </dl>
          <p>A Roth 401(k) is part of your workplace plan. A Roth IRA is a separate account you can explore later.</p>
          <a href="https://www.irs.gov/retirement-plans/roth-acct-in-your-retirement-plan" target="_blank" rel="noreferrer" className={walkthroughLink}>Read the IRS guide to workplace Roth contributions</a>
        </>
      )}
      {step === 3 && (
        <ol className="list-decimal space-y-2 pl-5">
          <li>In the portal or on the form, enter the contribution you can afford. {company > 0 && `Based on your answers, ${formatMatchTarget(fullMatchContribution)} of your pay earns the full employer match. `}Choose Roth or traditional from the options available.</li>
          <li>See where your contributions will be invested. Compare the plan’s default investment and other options, such as a target-date fund if offered. Review the investments and fees before you choose.</li>
          <li>Submit your election. Once the deduction appears on your pay stub, update your actual contribution in Monjoy.</li>
        </ol>
      )}
    </WalkthroughStep>
  )
}
