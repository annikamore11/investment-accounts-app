'use client'

import { useState } from 'react'
import { rothInvestmentAnswer, validateHoldings } from '@/utils/retirementInvestments'
import HoldingFields, { blankHolding, logExplanation } from './HoldingFields'
import DepositGuide from './DepositGuide'
import FundResearch from './FundResearch'
import WalkthroughStep, { walkthroughLink } from './ui/WalkthroughStep'

const titles = [
  'Is your Roth IRA money invested?',
  'Choose a strategy for retirement',
  'Which investments would you like to buy?',
  'Invest your Roth IRA deposit',
]
export const ROTH_INVESTING_STEPS = titles.length

const options = [
  {
    label: 'Target-date fund',
    text: 'Look for a year near when you expect to retire. One fund can hold stocks and bonds and gradually shift toward bonds as that year approaches. Compare fees and the mix today. Two funds with the same year can take different risks.',
  },
  {
    label: 'Build a mix',
    text: 'Compare broad U.S. and international stock funds and bond funds. Decide how much of each you want, then check occasionally whether that mix has changed. If you have a 401(k), check for overlap with its funds.',
  },
  {
    label: 'Managed IRA', managed: true,
    text: 'A service chooses and adjusts investments using your retirement timeline and comfort with losses. Check the proposed mix, the service fee, fund expenses and the minimum needed to start.',
  },
]

// New account holders reach these same steps after the opening and funding screens.
export default function RothInvestingGuide({ journeyData, confirmedPlan, fidelity, savedHoldings, savedChoices, startingCents, newAccount = false, startingAmount, onDone, onBack, secondaryActions }) {
  const [step, setStep] = useState(savedChoices?.length && !onBack ? 3 : 0)
  const [example, setExample] = useState(options[0])
  const [draft, setDraft] = useState(() => savedChoices?.length ? savedChoices : savedHoldings?.length ? savedHoldings : [blankHolding])
  const [purchased, setPurchased] = useState(false)
  const result = validateHoldings(draft)
  const last = step === titles.length - 1
  const managed = draft.some(row => row.type === 'Managed portfolio')
  const offset = onBack ? 2 : 0
  const firstTitle = newAccount ? 'Invest your first Roth IRA contribution'
    : rothInvestmentAnswer(journeyData) === 'not-yet' ? 'Find the cash in your Roth IRA' : titles[0]
  return (
    <WalkthroughStep
      step={offset + step}
      total={offset + titles.length}
      title={step === 0 ? firstTitle : last && managed ? 'Check your managed investments' : titles[step]}
      onBack={step ? () => setStep(step - 1) : onBack}
      onNext={last ? () => onDone(result.holdings, purchased) : () => setStep(step + 1)}
      disabled={step === 2 && !!result.error}
      nextLabel={last ? purchased ? 'Save my holdings' : newAccount && onBack ? 'My account is ready' : 'Save my choices' : step === 2 ? 'See how to invest' : 'Continue'}
      secondaryActions={<>
        {step === 2 && <button type="button" className={walkthroughLink} onClick={() => onDone(null, false)}>{newAccount && onBack ? 'Account ready, choose investments later' : 'Choose investments later'}</button>}
        {secondaryActions}
      </>}
    >
      {step === 0 && newAccount && (
        <>
          <p className="max-w-prose">Opening your Roth IRA gives you a place to invest. {startingAmount
            ? `When you transfer the ${startingAmount} you planned, it can sit in cash until you or your provider invest it.`
            : 'You can choose investments now and make your first purchase when you have money to contribute.'}</p>
          <div className="space-y-2 rounded-xl border border-chrome-border bg-chrome p-4">
            <h3 className="font-semibold text-canvas-heading">After your first deposit</h3>
            <p>{fidelity
              ? <>On Fidelity.com, open your <strong>Roth IRA</strong> and look under <strong>Balances</strong> for cash available to trade.</>
              : <>Open your <strong>Roth IRA</strong> and check how much cash is available to invest.</>}</p>
            <p>If you’re choosing your own funds, use that cash to buy them. If a service manages your IRA, check when it makes the first purchase.</p>
          </div>
          <p>Next, compare three ways to invest for retirement.</p>
        </>
      )}
      {step === 0 && !newAccount && (
        <>
          <p className="max-w-prose">Your Roth IRA contributions can stay in cash until you or your provider invest them.</p>
          <div className="space-y-2 rounded-xl border border-chrome-border bg-chrome p-4">
            <h3 className="font-semibold text-canvas-heading">Check your holdings</h3>
            <p>{fidelity
              ? <>On Fidelity.com, select your <strong>Roth IRA</strong> in Portfolio and open <strong>Positions</strong>. Cash in the core position may be in a money market fund such as SPAXX.</>
              : <>Open your <strong>Roth IRA</strong> at your provider and look for <strong>Holdings</strong> or <strong>Positions</strong>. This lists what you own.</>}</p>
            <p>Look for fund names and balances alongside any cash. If you see only cash or a money market fund, check for pending or scheduled purchases before placing an order.</p>
          </div>
          <p className="text-sm text-canvas-muted">Already using a managed IRA? Check your provider’s activity and investment plan before making any changes.</p>
        </>
      )}
      {step === 0 && (
        <details className="text-sm">
          <summary className="w-fit cursor-pointer py-2 font-medium text-plan-action">How to add money from your bank</summary>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Check your eligibility, contribution limit and what you’ve already contributed to IRAs for the year.</li>
            <li>In your provider’s transfer tool, select your bank as the source and your Roth IRA as the destination.</li>
            <li>Check the amount, date and contribution year. If you already have a scheduled purchase funded from the bank, avoid a duplicate transfer.</li>
          </ol>
          {fidelity && <a className={walkthroughLink} href="https://www.fidelity.com/customer-service/deposit-money" target="_blank" rel="noopener noreferrer">Fidelity transfer instructions</a>}
        </details>
      )}
      {step === 1 && (
        <>
          <p className="max-w-prose">Think about when you’ll need retirement income and how you’d handle a drop in value. Spreading money across companies, industries and types of investments can reduce risk. You can still lose money.</p>
          <div>
            <h3 className="mb-2 font-semibold text-canvas-heading">Explore three approaches</h3>
            <div role="group" aria-label="Retirement investing examples" className="grid gap-1 rounded-xl border border-chrome-border bg-chrome p-1 sm:grid-cols-3">
              {options.map((option) => (
                <button
                  type="button"
                  key={option.label}
                  aria-pressed={example === option}
                  onClick={() => setExample(option)}
                  className="min-h-11 rounded-lg px-2 py-2 text-sm font-semibold text-canvas-muted hover:bg-chrome-hover aria-pressed:bg-plan-action aria-pressed:text-plan-action-text"
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p aria-live="polite" className="mt-3 max-w-prose">{example.text}</p>
            <FundResearch />
            {example === options[0] && (
              <a href="https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/target-date-funds-investor-bulletin" target="_blank" rel="noopener noreferrer" className={walkthroughLink}>How target-date funds work</a>
            )}
          </div>
          <p className="text-sm text-canvas-muted">You’re exploring examples. Nothing changes in your Roth IRA here.</p>
        </>
      )}
      {step === 2 && (
        <>
          <p>{logExplanation} These choices stay separate from what you already own.</p>
          {example.managed && <p>If a service chooses the funds, you can select <strong>Managed portfolio</strong> and enter its name.</p>}
          <HoldingFields label="Roth IRA" planned draft={draft} setDraft={(rows) => { setDraft(rows); setPurchased(false) }} error={result.error} total={result.total} />
          <FundResearch />
        </>
      )}
      {last && (
        <>
          <DepositGuide
            embedded choices={result.holdings} startingCents={startingCents} confirmedPlan={confirmedPlan}
            journeyData={onBack ? { ...journeyData, rothIraInstitution: fidelity ? 'Fidelity' : 'Other' } : journeyData}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-5 shrink-0 accent-plan-action" checked={purchased} onChange={(event) => setPurchased(event.target.checked)} />
            I already own these investments. Save them as my current Roth IRA holdings.
          </label>
        </>
      )}
    </WalkthroughStep>
  )
}
