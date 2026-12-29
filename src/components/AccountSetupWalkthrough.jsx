'use client'

import { useState } from 'react'
import { getGoalAccountGuide } from '@/utils/goalAccount'
import { isFidelity } from './journey/sections/EmergencyFund/accountTypes'
import { currentRothChoices, currentRothHoldings, rothChoiceFields } from '@/utils/retirementInvestments'
import { rothLimits } from '@/utils/rothIra'
import RothInvestingGuide, { ROTH_INVESTING_STEPS } from './RothInvestingGuide'
import RothLimitNote from './RothLimitNote'
import WalkthroughStep, { walkthroughButton, walkthroughLink } from './ui/WalkthroughStep'
import { formatCents, parsePlanAmount } from '@/utils/paycheckPlan'

export function completeRothSetup(journeyData, onUpdate, cents, fidelity, choices, purchased) {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const otherProvider = !isFidelity(journeyData.rothIraInstitution) && journeyData.rothIraInstitution
  const provider = fidelity ? 'Fidelity' : otherProvider || 'Other'
  onUpdate({
    contributesToOtherRetirementAccount: true,
    rothIraInstitution: provider,
    ...rothChoiceFields(journeyData, provider, choices, purchased),
    rothIraSetupDeferred: false,
    rothIraStartingCents: cents,
    rothIraWalkthroughComplete: true,
    rothInvestingReviewed: true,
    ...(!hasRoth ? { retirementInvestmentChecks: { ...journeyData.retirementInvestmentChecks, roth: null }, otherRetirementAccountPercent: 0, rothIraPerPaycheckCents: null, willMaxRothIRA: false } : {}),
  })
}

const retirementGuide = {
  transferUrl: 'https://www.fidelity.com/customer-service/deposit-money',
  intro: 'A Roth IRA is an account for retirement. Use this walkthrough to check eligibility, open the account, and decide how to invest.',
  open: 'At Fidelity, choose Roth IRA, sign in or create a login, and complete the application. Check IRS contribution rules before adding money. If a Roth IRA doesn’t fit, you can come back to this step later.',
  openUrl: 'https://www.fidelity.com/learning-center/trading-investing/how-to-open-a-roth-ira',
  openLabel: 'See how to open a Roth IRA at Fidelity',
  fund: 'Link a bank and choose a one-time transfer to the Roth IRA. Check the contribution year and how much you’ve already put into IRAs for that year.',
}

function Instructions({ children }) {
  if (!Array.isArray(children)) return <p className="text-canvas-text">{children}</p>
  return (
    <ol className="list-decimal space-y-2 pl-5">
      {children.map((instruction) => <li key={instruction}>{instruction}</li>)}
    </ol>
  )
}

function SourceLink({ href, children }) {
  if (!href) return null
  return <a className={walkthroughLink} href={href} target="_blank" rel="noreferrer">{children}</a>
}

export default function AccountSetupWalkthrough({ type, startingCents, onComplete, onDefer, saved, atFidelity = true, journeyData }) {
  const retirement = type === 'retirement'
  const guide = retirement ? retirementGuide : getGoalAccountGuide(journeyData, journeyData.goalAccountSetup?.provider, type)
  const { intro, open, openUrl, openLabel, fund, transferUrl, invest, investUrl, investLabel } = guide
  const [step, setStep] = useState(0)
  const [amount, setAmount] = useState(startingCents == null ? '' : String(startingCents / 100))
  const fidelity = !saved || atFidelity
  const cents = parsePlanAmount(amount)
  const showTransfer = !retirement || (cents > 0 && rothLimits(journeyData, cents).difference <= 0)
  const managed = type === 'brokerage' && journeyData.investmentMethod === 'managed'
  const finalStep = retirement ? 1 + ROTH_INVESTING_STEPS : invest ? 2 : 1

  const secondaryActions = retirement && (
    <button type="button" className={walkthroughButton} onClick={onDefer}>{saved ? 'Return Home' : 'Decide later'}</button>
  )

  if (retirement && step === 2) {
    return (
      <RothInvestingGuide
        journeyData={journeyData}
        startingCents={cents}
        savedChoices={saved && fidelity === atFidelity ? currentRothChoices(journeyData) : null}
        fidelity={fidelity}
        newAccount={!saved}
        savedHoldings={saved && fidelity === atFidelity ? currentRothHoldings(journeyData) : null}
        startingAmount={cents > 0 ? formatCents(cents) : null}
        onBack={() => setStep(1)}
        onDone={(choices, purchased) => onComplete(cents, fidelity, choices, purchased)}
        secondaryActions={secondaryActions}
      />
    )
  }

  return (
    <WalkthroughStep
      step={step}
      total={finalStep + 1}
      title={[guide.title ?? 'Choose and open an account', 'Decide what to start with', managed ? 'How your money gets invested' : 'Choose what to invest in'][step]}
      onBack={step > 0 ? () => setStep(step - 1) : undefined}
      onNext={() => step === finalStep ? onComplete(cents, fidelity) : setStep(step + 1)}
      nextLabel={step === finalStep ? 'Back to my goal account' : 'Continue'}
      disabled={cents === null && step > 0}
      secondaryActions={secondaryActions}
    >
      {step === 0 && (
        <>
          {retirement && <p className="text-canvas-text">{intro}</p>}
          <Instructions>{retirement ? open : guide.instructions}</Instructions>
          {!retirement && <p className="rounded-lg border border-chrome-border bg-chrome px-4 py-3 text-canvas-muted">{intro}</p>}
          {guide.application && <p className="text-sm text-canvas-muted">{guide.application}</p>}
          <SourceLink href={openUrl}>{openLabel}</SourceLink>
          {retirement && (
            <>
              <div><SourceLink href="https://www.irs.gov/taxtopics/tc309">Check Roth IRA eligibility at the IRS</SourceLink></div>
            </>
          )}
        </>
      )}
      {step === 1 && (
        <>
          <label htmlFor="starting-account-amount" className="block font-medium text-canvas-heading">How much would you like to start with?</label>
          <div className="flex max-w-xs items-center gap-2 rounded-lg border border-chrome-border bg-chrome px-3 py-2 text-canvas-text focus-within:outline-2 focus-within:outline-plan-action">
            <span aria-hidden="true">$</span>
            <input id="starting-account-amount" type="text" inputMode="decimal" value={amount} placeholder="0" onChange={(event) => setAmount(event.target.value)} aria-describedby="starting-account-hint" aria-invalid={cents === null} className="min-w-0 flex-1 py-1 text-base outline-none" />
          </div>
          <p id="starting-account-hint" className="text-sm text-canvas-muted">
            {cents === null ? 'Enter a dollar amount with up to two decimal places.' : 'Leave this at $0 to start later. Entering an amount here won’t move any money.'}
          </p>
          {retirement && <RothLimitNote data={journeyData} amountCents={cents} />}
          {showTransfer && <Instructions>{fund}</Instructions>}
          {showTransfer && <SourceLink href={transferUrl}>See Fidelity’s transfer instructions</SourceLink>}
        </>
      )}
      {step === 2 && (
        <>
          <Instructions>{invest}</Instructions>
          {cents > 0 && <p className="text-sm text-canvas-muted">Starting amount you entered: {formatCents(cents)}</p>}
          <SourceLink href={investUrl}>{investLabel}</SourceLink>
        </>
      )}
    </WalkthroughStep>
  )
}
