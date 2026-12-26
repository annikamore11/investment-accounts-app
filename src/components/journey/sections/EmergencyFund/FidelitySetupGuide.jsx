'use client'

import { useState } from 'react'
import GlossaryTerm from '@/components/ui/GlossaryTerm'
import WalkthroughStep, { walkthroughLink } from '@/components/ui/WalkthroughStep'
import { emergencyFundNeedsFidelityMove } from '@/utils/flightPlan'

const transfersUrl = 'https://www.fidelity.com/customer-service/money-movement'

function buildSteps(data) {
  const moving = emergencyFundNeedsFidelityMove(data)
  const amount = Number(data.emergencyFundCurrentAmount) || 0
  const bank = data.bankType === 'regional' ? 'bank or credit union' : 'bank'

  return [
    {
      title: 'Check what your cash could earn',
      instructions: [
        moving
          ? 'Find the annual percentage yield (APY) for your current account in your bank app or on your statement.'
          : 'Check the annual percentage yield (APY) on a high-yield savings account for comparison.',
        'Compare it with the current 7-day yield for SPAXX to see how much more your savings could earn.',
      ],
      link: 'https://www.fidelity.com/page/manage-cash-rising-costs',
      linkText: 'Check the current SPAXX yield at Fidelity',
      note: (
        <>
          <span className="[&_button]:text-plan-action">
            <GlossaryTerm term="SPAXX">Fidelity Government Money Market Fund. Its 7-day yield shows what a week’s earnings would look like over a year at the same rate.</GlossaryTerm>
          </span> can help your savings earn more. You can transfer available cash back to your bank in as little as one business day. Most transfers take 1–3 business days.
        </>
      ),
    },
    {
      title: 'Open a Fidelity brokerage account',
      instructions: [
        'Choose “Brokerage account” on Fidelity’s site. If you already have an individual brokerage account you want to use, sign in and skip the application.',
        'Use the checklist below for a new application. Enter your personal details only on Fidelity’s site.',
        'Look for the “core position.” This is where Fidelity automatically holds your cash. For SPAXX, look for “Fidelity Government Money Market Fund” and keep or select it if offered.',
        'Review your choices and submit the application. If you’re unsure which option you have, check with Fidelity before moving money.',
      ],
      link: 'https://www.fidelity.com/open-account/overview',
      linkText: 'Open an account at Fidelity',
      checklist: ['Social Security number', 'Government-issued ID', 'Address, email and phone number', 'Employment details'],
      note: 'When SPAXX is your core position, deposits go into the fund automatically. You don’t need to place a separate buy order.',
    },
    {
      title: 'Link your bank',
      instructions: [
        'Sign in to Fidelity and go to Accounts & Trade → Transfers. If your bank is already linked to this account, continue to the next step.',
        `Choose “Link a bank” and search for your ${bank}.`,
        data.bankType === 'large'
          ? 'Follow the verification prompts. Have your routing and account numbers ready if prompted.'
          : 'If your institution isn’t listed, look for manual entry and use your routing and account numbers.',
        'Wait for confirmation that the link is active before starting a transfer.',
      ],
      link: transfersUrl,
      linkText: 'Open Fidelity transfers',
      note: moving ? 'You can transfer directly from your linked bank. You don’t need to withdraw cash or close your current account.' : null,
    },
    {
      title: 'Choose how much to transfer',
      instructions: [
        amount > 0
          ? `You recorded $${amount.toLocaleString('en-US')} in savings. Leave enough at your bank for upcoming bills and emergencies that can’t wait.`
          : 'You can leave the account empty for now. Follow these steps when you’re ready to add money.',
        'Choose “Transfer to or from my bank.” Select your bank as the source and your Fidelity brokerage account as the destination.',
        'Enter a one-time amount. Check the accounts, timing and amount before you submit.',
        'Once the money arrives, check the cash position under Positions in your brokerage account. Look for SPAXX if that’s the option you chose.',
      ],
      link: transfersUrl,
      linkText: 'Open Fidelity transfers',
      note: 'To send money back, check “Cash available to withdraw,” switch the two accounts and review the delivery date.',
    },
  ]
}

export default function FidelitySetupGuide({ journeyData, onDone }) {
  const [stepIndex, setStepIndex] = useState(0)
  const [checked, setChecked] = useState({})
  const steps = buildSteps(journeyData)
  const step = steps[stepIndex]
  const isLast = stepIndex === steps.length - 1

  return (
    <div className="plan-type space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight text-canvas-heading md:text-4xl">Emergency savings at Fidelity</h1>
      <WalkthroughStep
        step={stepIndex}
        total={steps.length}
        title={step.title}
        onBack={stepIndex > 0 ? () => setStepIndex(stepIndex - 1) : undefined}
        onNext={isLast ? onDone : () => setStepIndex(stepIndex + 1)}
        nextLabel={isLast ? 'Back to my emergency fund account' : 'Continue'}
      >
        <ol className="list-decimal space-y-2 pl-5">
          {step.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}
        </ol>
        {step.checklist && (
          <details>
            <summary className="cursor-pointer font-semibold">What to have ready</summary>
            {step.checklist.map(item => (
              <label key={item} className="flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={Boolean(checked[item])} onChange={event => setChecked({ ...checked, [item]: event.target.checked })} className="size-5 shrink-0 accent-plan-action" />
                {item}
              </label>
            ))}
          </details>
        )}
        {step.note && <p className="rounded-lg border border-chrome-border bg-chrome px-4 py-3 text-canvas-muted">{step.note}</p>}
        <a className={walkthroughLink} href={step.link} target="_blank" rel="noopener noreferrer">{step.linkText}</a>
      </WalkthroughStep>
    </div>
  )
}
