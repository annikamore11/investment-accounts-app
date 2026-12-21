'use client'

import { useState } from 'react'
import WalkthroughStep, { walkthroughLink } from '@/components/ui/WalkthroughStep'
import GlossaryTerm from '@/components/ui/GlossaryTerm'
import { emergencyFundNeedsFidelityMove } from '@/utils/flightPlan'

const FIDELITY_OPEN_ACCOUNT_URL = 'https://www.fidelity.com/open-account/overview'

// Linking instructions differ by how the bank verifies accounts
const BANK_LINK_STEPS = {
  large: {
    instructions: [
      'Log in to Fidelity',
      'Go to "Accounts & Trade" → "Transfers"',
      'Click "Link a Bank Account"',
      'Select your bank from the list (Chase, Bank of America, Wells Fargo, etc.)',
      'Log in with your online banking credentials',
      "Follow the verification instructions shown for your bank.",
    ],
  },
  regional: {
    instructions: [
      'Log in to Fidelity',
      'Go to "Accounts & Trade" → "Transfers"',
      'Click "Link a Bank Account"',
      'Try searching for your bank first',
      'If not found, select "Manual Entry"',
      'Enter your routing number (9 digits) and account number',
      'Follow the verification instructions shown for your bank.',
      'Return to confirm the deposit amounts',
    ],
  },
  unknown: {
    instructions: [
      'Log in to Fidelity',
      'Go to "Accounts & Trade" → "Transfers"',
      'Click "Link a Bank Account"',
      'Search for your bank by name',
      'If found, log in with your online banking credentials',
      'If not found, select "Manual Entry"',
      'Enter routing and account numbers for verification',
    ],
  },
}

const buildSteps = ({ bankType, startingAmount, isMovingExisting }) => {
  const isRegional = bankType === 'regional'
  const bankLink = BANK_LINK_STEPS[bankType] || BANK_LINK_STEPS.unknown

  return [
    // Only for someone moving an existing fund over — starting from scratch
    // has no old account to empty out first.
    ...(isMovingExisting
      ? [{
          label: 'Get Money Out',
          title: 'Get Your Money Out of Your Current Account',
          instructions: [
            "If it's in a regular bank, savings, or high-yield savings account: you don't need to withdraw anything first — just link that bank below and transfer straight to Fidelity.",
            "If it's invested in a money market fund or other brokerage account: log in to that account, sell or redeem the position (or move it to the account's cash/settlement balance), then initiate a transfer out to your linked bank account.",
            'Wait for the funds to arrive in your bank account.',
            'Once the money is sitting in your bank account, come back here and continue below.',
          ],
          trustNote: "Nothing needs to happen at Fidelity yet — this step is just about freeing up the cash at your current bank or brokerage so it's ready to move.",
        }]
      : []),
    {
      label: 'Prepare',
      title: "Gather what you’ll need",
      listHeading: 'What to gather',
      instructions: [
        'Social Security Number (for identity verification)',
        "Government-issued ID (driver's license or passport)",
        bankType === 'large'
          ? 'Your online banking login (to easily transfer funds between accounts)'
          : isRegional
            ? 'Bank routing and account numbers (likely needed)'
            : 'Bank login OR routing/account numbers',
        'Current address and contact info',
        'Employment details (employer name and address)',
        'Email and phone number',
      ],
      // Shown prominently on this step specifically, not as one bullet
      // buried in a generic notes list — this is the first place someone
      // sees "Social Security Number" on this page, and the trust question
      // ("wait, is this app collecting that?") needs answering right there.
      trustNote: "We don't collect or store any of this. It goes directly into Fidelity's own secure account-opening form — never through us. This list is just so you have everything ready before you start.",
    },
    {
      label: 'Open Account',
      title: 'Open a Fidelity account',
      instructions: [
        <>
          Go to{' '}
          <a
            href={FIDELITY_OPEN_ACCOUNT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={walkthroughLink}
          >
            Fidelity.com
          </a>{' '}
          and click &quot;Open an Account&quot;
        </>,
        'Select "Brokerage Account"',
        'Fill in your personal information',
        <>Review the core position, which holds your uninvested cash. If Fidelity offers{' '}
          <span className="[&_button]:text-plan-action">
            <GlossaryTerm term="SPAXX">Fidelity’s government money market fund has a variable yield and is not FDIC-insured.</GlossaryTerm>
          </span>, compare it with your other cash options.
        </>,
        'Review and submit your application',
      ],
    },
    {
      label: 'Link Bank',
      title: 'Link your bank',
      instructions: bankLink.instructions,
    },
    {
      label: 'Transfer',
      title: 'Transfer money when you’re ready',
      instructions: [
        ...(isRegional ? ['Wait until your bank link is verified'] : []),
        'Once your bank is linked, go to "Transfers" in the top left corner',
        'Select "Transfer to or from my bank"',
        'Select your bank in the "From" box',
        'Choose the Fidelity account for your emergency savings in the "To" box',
        'Choose "One-time transfer" for now',
        ...(startingAmount > 0 ? [
          `Enter the amount you want to transfer. You recorded $${Number(startingAmount).toLocaleString()} as your starting savings.`,
          'Review the transfer and submit it when you’re ready.',
        ] : ['If you’re starting with $0, leave the account unfunded and return when you have money to set aside.']),
      ],
    },
    {
      // A dedicated step, not a footnote on Transfer — seeing a real dollar
      // amount leave your bank raises "wait, can I get this back?" clearly
      // enough that it deserves its own answer, not a line easy to skim
      // past on the way to the Next button.
      label: 'Access Anytime',
      title: 'Access your money when you need it',
      instructions: [
        'Go to "Transfers" in the top left corner — the same place you transferred money in',
        'Select "Transfer to or from my bank"',
        'Choose the Fidelity account for your emergency savings in the "From" box',
        'Select your bank in the "To" box',
        'Choose "One-time transfer" and enter however much you want back',
        'Review Fidelity’s estimated delivery date before submitting',
      ],
      trustNote: "Check the cash available to withdraw before sending a transfer. A recent deposit may still be on hold.",
    },
  ]
}

export default function FidelitySetupGuide({ journeyData, onDone }) {
  const [stepIndex, setStepIndex] = useState(0)
  const [checkedItems, setCheckedItems] = useState({})
  const steps = buildSteps({
    bankType: journeyData.bankType || 'unknown',
    startingAmount: journeyData.emergencyFundCurrentAmount || 0,
    isMovingExisting: emergencyFundNeedsFidelityMove(journeyData),
  })
  const step = steps[stepIndex]
  const isLast = stepIndex === steps.length - 1

  return (
    <div className="plan-type space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight text-canvas-heading md:text-4xl">Emergency savings walkthrough</h1>
      <WalkthroughStep
        step={stepIndex}
        total={steps.length}
        title={step.title}
        onBack={stepIndex > 0 ? () => setStepIndex(stepIndex - 1) : undefined}
        onNext={isLast ? onDone : () => setStepIndex(stepIndex + 1)}
        nextLabel={isLast ? 'Back to my emergency fund account' : 'Continue'}
      >
        {step.listHeading ? (
          <ul className="space-y-2">
            {step.instructions.map((instruction) => (
              <li key={instruction}>
                <label className="flex min-h-10 items-center gap-3">
                  <input type="checkbox" checked={Boolean(checkedItems[instruction])} onChange={(event) => setCheckedItems({ ...checkedItems, [instruction]: event.target.checked })} className="size-5 shrink-0 accent-plan-action" />
                  <span>{instruction}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <ol className="list-decimal space-y-2 pl-5">
            {step.instructions.map((instruction, index) => <li key={index}>{instruction}</li>)}
          </ol>
        )}
        {step.trustNote && <p className="rounded-lg border border-chrome-border bg-chrome px-4 py-3 text-canvas-muted">{step.trustNote}</p>}
        {step.label === 'Open Account' && (
          <a className={walkthroughLink} href="https://www.fidelity.com/learning-center/investment-products/money-market-vs-savings-account" target="_blank" rel="noreferrer">Compare money market funds and savings accounts</a>
        )}
      </WalkthroughStep>
    </div>
  )
}
