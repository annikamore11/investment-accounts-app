'use client'

import { useEffect, useRef } from 'react'
import { ArrowRight, Check, Lock } from 'lucide-react'
import { hasTaxesWithheld } from '@/utils/budgetMath'
import { EXTRA_PAYCHECK_BUCKETS, getGoalPlanChange } from '@/utils/paycheckPlan'
import { PaycheckTransferSchedule } from './PaycheckPlan'
import { rothAutomationMethod } from '@/utils/retirementInvestments'
import PlanActionCard from './PlanActionCard'
import { hasFidelityEmergencyFund, isFidelity } from './journey/sections/EmergencyFund/accountTypes'

const linkStyle = 'inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-plan-action hover:underline'

function AccountGuide({ title, ready, provider, onReview, source, steps, children }) {
  return (
    <section className="plan-surface">
      <h2 className="font-medium text-canvas-heading">{title}</h2>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-canvas-muted">
        {ready && <Check className="size-4 text-plan-action" aria-hidden="true" />}
        {ready ? 'Fidelity account recorded' : provider ? `Recorded provider · ${provider}` : 'Account provider needed'}
      </p>
      {ready ? (
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer rounded-md py-2.5 text-sm font-medium text-plan-action hover:underline">
            See Fidelity setup steps
          </summary>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-canvas-text">
            {steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <a href={source.href} target="_blank" rel="noreferrer" className={`mt-1 ${linkStyle}`}>
            {source.label} <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </details>
      ) : (
        <>
          <p className="mt-3 text-sm text-canvas-text">
            Record your Fidelity account to see the Fidelity walkthrough. You can also use your current provider’s transfer tools.
          </p>
          <button type="button" onClick={onReview} className={`mt-1 ${linkStyle}`}>
            Review account details <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </>
      )}
      {children}
    </section>
  )
}

export default function AutomationPage({ journeyData, onUpdate, cashflow, confirmedPlan: saved, pendingAccountSetup, onGoToTopic, onOpenBudget, onOpenSchedule }) {
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])

  if (!saved) {
    const needsReview = !!journeyData.paycheckPlan
    const goalChange = getGoalPlanChange(journeyData)
    return (
      <div className="plan-type mb-10 space-y-5">
        <h1 ref={heading} tabIndex={-1} className="flex items-center gap-3 text-3xl font-semibold tracking-tight text-canvas-heading outline-none md:text-4xl">
          Automation <Lock className="size-5 text-canvas-muted" aria-label="Locked" />
        </h1>
        <PlanActionCard
          title={needsReview ? 'Review your Paycheck Plan' : 'Unlock Automation'}
          description={onOpenBudget
            ? 'Start with Budget & Income, then confirm a Paycheck Plan to unlock your transfer schedule.'
            : goalChange ? `${goalChange.message} Confirm your plan to update the schedule. Check any recurring transfers at your provider.`
            : needsReview ? 'Your numbers have changed. Confirm your updated Paycheck Plan to see your transfer schedule.'
              : 'Confirm your Paycheck Plan to see how much to transfer and when.'}
          label={onOpenBudget ? 'Start Budget & Income' : 'Open Paycheck Plan'}
          onClick={onOpenBudget ?? (() => onGoToTopic('actions', 'paycheck'))}
        />
      </div>
    )
  }

  const goalName = journeyData.investingGoals?.[0]?.name?.trim()
  const hasGoalTransfer = goalName && saved.allocations.goal > 0
  const transfers = EXTRA_PAYCHECK_BUCKETS.some(({ id }) => saved.allocations[id] > 0)
  const emergencyProvider = journeyData.hasEmergencyFund === true ? journeyData.existingEmergencyFundInstitution : null
  const rothMethod = rothAutomationMethod(journeyData)
  const retirementProvider = journeyData.contributesToOtherRetirementAccount === true ? journeyData.rothIraInstitution : null

  return (
    <div className="plan-type mb-10 space-y-5">
      <header>
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold tracking-tight text-canvas-heading outline-none md:text-4xl">Automation</h1>
        <p className="mt-2 text-sm text-canvas-muted">Check where your money goes, then choose how to move it after you’re paid.</p>
      </header>

      {pendingAccountSetup && (
        <PlanActionCard
          title={pendingAccountSetup.title}
          description={pendingAccountSetup.reason}
          label={pendingAccountSetup.action}
          onClick={() => onGoToTopic(pendingAccountSetup.topic, pendingAccountSetup.view)}
        />
      )}

      <section className="plan-surface plan-priority space-y-3">
        <h2 className="font-medium text-canvas-heading">Your paycheck schedule</h2>
        <PaycheckTransferSchedule
          cashflow={cashflow}
          allocations={saved.allocations}
          frequency={journeyData.payFrequency}
          firstShare={saved.firstShare}
          goalName={goalName}
        />
        {hasGoalTransfer && (
          <p className="text-sm text-canvas-text">Check any existing transfers for {goalName} before moving money. Leave enough in checking for bills.</p>
        )}
        {!transfers && <p className="text-sm text-canvas-muted">Your plan has $0 going to additional goals.</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="plan-action w-full sm:w-auto" onClick={onOpenSchedule}>Walk me through automation <ArrowRight className="size-5" aria-hidden="true" /></button>
          <button type="button" className={linkStyle} onClick={() => onGoToTopic('actions', 'paycheck')}>
            Review Paycheck Plan <ArrowRight className="size-4" aria-hidden="true" />
          </button>
          {hasGoalTransfer && (
            <button type="button" className={linkStyle} onClick={() => onGoToTopic('investing')}>
              Investing dashboard <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      <div id="automation-accounts" className="grid scroll-mt-4 gap-3 sm:grid-cols-2">
        <AccountGuide
          title="Emergency savings"
          ready={hasFidelityEmergencyFund(journeyData)}
          provider={emergencyProvider}
          onReview={() => onGoToTopic('emergencyFund', 'account')}
          source={{ href: 'https://www.fidelity.com/customer-service/deposit-money', label: 'Fidelity transfer instructions' }}
          steps={[
            'In Fidelity, link the checking account you use for bills and identify the account where you keep emergency savings.',
            journeyData.payFrequency === 'irregular'
              ? 'When pay arrives, choose Once for the amount you can spare toward this month’s target.'
              : 'For automatic transfers, use the schedule above. Check the destination and choose dates after your pay arrives.',
          ]}
        />
        <AccountGuide
          title="Roth IRA"
          ready={isFidelity(retirementProvider)}
          provider={retirementProvider}
          onReview={() => onGoToTopic('retirement', journeyData.contributesToOtherRetirementAccount === false ? 'account-setup' : 'contributions')}
          source={{ href: 'https://www.fidelity.com/trading/recurring-investment', label: 'Fidelity recurring investment instructions' }}
          steps={[
            'Review existing contributions to your Roth IRA in Fidelity. Check the amount, frequency, and contribution year before changing the schedule.',
            'Check whether the money buys an investment or lands in the account’s cash position. If you choose recurring investment purchases, review the funding source so you avoid a duplicate transfer.',
          ]}
        >
          {journeyData.contributesToOtherRetirementAccount === true && (
            <>
              <label className="mt-3 block text-sm font-medium text-canvas-heading">
                How do your Roth IRA deposits get invested?
                <select
                  className="mt-2 min-h-11 w-full rounded-lg border border-chrome-border bg-chrome px-3 text-base text-canvas-heading"
                  value={rothMethod}
                  onChange={(event) => onUpdate('retirementInvestmentChecks', {
                    ...journeyData.retirementInvestmentChecks,
                    roth: event.target.value ? { provider: retirementProvider || '', method: event.target.value } : null,
                  })}
                >
                  <option value="">Choose an answer</option>
                  <option value="automatic">Automatically</option>
                  <option value="manual">I buy investments myself</option>
                  <option value="cash">They stay in cash</option>
                  <option value="unsure">I’m not sure</option>
                </select>
              </label>
              <p className="mt-1 text-sm text-canvas-muted">This saves your answer in Monjoy. Your provider controls the schedule.</p>
              <button type="button" className={linkStyle} onClick={() => onGoToTopic('retirement', 'roth-investing')}>
                {rothMethod === 'automatic' ? 'Review Roth IRA purchases' : 'How to invest Roth IRA deposits'}
              </button>
            </>
          )}
        </AccountGuide>
      </div>

      <section className="plan-surface space-y-3">
        <h2 className="font-medium text-canvas-heading">Before you schedule a payment</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-canvas-text">
          <li>Check when bills and minimum debt payments are due. Leave enough in checking until the next payday.</li>
          {!hasTaxesWithheld(journeyData) && <li>If you set aside taxes yourself, use the amount you’ve confirmed for that separate transfer.</li>}
          {journeyData.hasEmployer401k === true && <li>Manage 401(k) deductions through work. <button type="button" className={linkStyle} onClick={() => onGoToTopic('retirement', 'retirement-investments')}>Check 401(k) investments</button></li>}
          <li>Review the first payment and update your provider’s schedule when pay or bills change.</li>
        </ol>
      </section>
    </div>
  )
}
