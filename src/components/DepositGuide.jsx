'use client'

import { useState } from 'react'
import { FIDELITY_TRANSFER_URL } from '@/utils/goalAccount'
import { formatCents, getAutomationSchedule } from '@/utils/paycheckPlan'
import { currentRothHoldings, rothAutomationMethod, rothPaycheckAmounts } from '@/utils/retirementInvestments'
import { isFidelity } from './journey/sections/EmergencyFund/accountTypes'
import InvestmentSplit from './InvestmentSplit'
import { Panel } from './TopicPanels'

const link = 'inline-flex min-h-11 items-center text-sm font-semibold text-plan-action hover:underline'

function DepositStep({ number, title, children }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-plan-highlight-surface text-sm font-semibold text-plan-action">{number}</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold leading-7 text-canvas-heading">{title}</h3>
        <div className="mt-1 text-canvas-text">{children}</div>
      </div>
    </li>
  )
}

export default function DepositGuide({ journeyData, confirmedPlan, onEdit, choices, goal = false, startingCents, embedded = false }) {
  const setup = journeyData.goalAccountSetup
  const holdings = choices ?? (goal ? setup.investments.holdings : currentRothHoldings(journeyData))
  const account = goal ? 'goal account' : 'Roth IRA'
  const firstDeposit = !goal && startingCents != null
  const monthlyGoal = goal ? confirmedPlan.allocations.goal : null
  const amounts = firstDeposit ? [startingCents] : goal
    ? getAutomationSchedule(monthlyGoal, journeyData.payFrequency, confirmedPlan.firstShare)
    : rothPaycheckAmounts(journeyData, confirmedPlan)
  const different = amounts.length === 2 && amounts[0] !== amounts[1]
  const monthly = !journeyData.payFrequency || journeyData.payFrequency === 'irregular'
  const options = []
  if (goal) options.push({ label: 'Monthly', cents: monthlyGoal, period: 'per month' })
  if (different) {
    options.push(
      { label: 'First paycheck', cents: amounts[0], period: 'from your first paycheck' },
      { label: 'Second paycheck', cents: amounts[1], period: 'from your second paycheck' },
    )
  } else if (!goal || amounts[0] !== monthlyGoal) {
    options.push({ label: 'Per paycheck', cents: amounts[0], period: firstDeposit ? 'to start' : monthly ? 'per month' : 'per paycheck' })
  }
  const [paycheck, setPaycheck] = useState(0)
  const { cents, period } = options[paycheck] ?? options[0]
  const amount = formatCents(cents)
  const monthlyOverview = goal && paycheck === 0 && options.length > 1
  const variablePaydays = goal && ['weekly', 'biweekly'].includes(journeyData.payFrequency)
  const automatic = !goal && rothAutomationMethod(journeyData) === 'automatic'
  const managedService = goal && journeyData.investmentMethod === 'managed'
  const managed = managedService || holdings.some(row => row.type === 'Managed portfolio')
  const manual = !managedService && !automatic && holdings.some(row => row.type !== 'Managed portfolio')
  const fidelity = goal ? setup.provider === 'fidelity' : isFidelity(journeyData.rothIraInstitution)
  const title = manual ? 'How to invest a deposit yourself' : managed ? 'Check your managed portfolio' : 'Check your automatic purchases'

  const content = (
    <>
      {options.length > 1 && (
        <div role="group" aria-label="Deposit amount for this example" className="mt-4 flex max-w-md gap-1 rounded-xl bg-chrome p-1">
          {options.map(({ label, cents: value }, index) => (
            <button
              type="button" key={index} aria-pressed={paycheck === index} onClick={() => setPaycheck(index)}
              className="min-h-11 flex-1 rounded-lg px-2 py-1 text-sm font-medium text-canvas-muted aria-pressed:bg-plan-action aria-pressed:text-plan-action-text"
            >
              {label}
              <span className="block font-semibold tabular-nums">{formatCents(value)}</span>
            </button>
          ))}
        </div>
      )}
      {goal && cents === 0 ? (
        <p className="mt-5 text-canvas-text" role="status">No transfer is planned for this paycheck.</p>
      ) : (
        <ol className="mt-5 space-y-5" aria-live="polite">
          <DepositStep number={1} title={goal ? 'Fund your goal account' : 'Check your deposit'}>
            {goal ? (
              <p>
                Your Paycheck Plan sets aside <strong className="tabular-nums">{amount} {period}</strong> for {journeyData.investingGoals?.[0]?.name || 'your goal'}.
                {' '}{monthlyOverview ? 'Select a paycheck above to see how much to transfer each payday.' : 'Check for scheduled transfers before moving money from checking.'}
                {' '}Wait until the cash is available{fidelity && ' at Fidelity'} before investing.
              </p>
            ) : cents > 0 ? (
              <p>
                {firstDeposit ? 'You chose' : confirmedPlan ? 'Your Paycheck Plan sets aside' : 'You recorded'} <strong className="tabular-nums">{amount} {period}</strong> for your {account}.
                {' '}Open your account{fidelity && ' at Fidelity'} and check that the deposit arrived.
              </p>
            ) : (
              <p>{different ? 'Your plan assigns $0 from this paycheck.' : 'You haven’t set a deposit amount.'} Open your {account}{fidelity && ' at Fidelity'} to check your balance.</p>
            )}
            {goal && fidelity && <a className={link} href={FIDELITY_TRANSFER_URL} target="_blank" rel="noopener noreferrer">How to transfer money to Fidelity</a>}
            {goal && setup.useExisting && <p>Leave your emergency savings untouched. Use only the cash set aside for this goal.</p>}
            {!firstDeposit && confirmedPlan && journeyData.payFrequency === 'irregular' && <p className="text-sm text-canvas-muted">
              This example uses the full monthly target. If your deposit was smaller, use the amount that actually arrived.
            </p>}
            {!firstDeposit && fidelity && amounts.length === 2 && <p className="text-sm text-canvas-muted">
              For automatic deposits, choose Monthly separately for each paycheck that contributes to this account. Check the combined total before adding a transfer.
            </p>}
            {variablePaydays && (
              <p className="text-sm text-canvas-muted">Your monthly goal is an average across {journeyData.payFrequency === 'weekly' ? 52 : 26} paydays a year. The total varies with the number of paychecks each month.</p>
            )}
            <p>Check pending orders first so you don’t buy twice.</p>
          </DepositStep>

          <DepositStep number={2} title={manual ? 'Enter your purchases' : 'Review the purchases'}>
            {manual ? (
              <p>Choose <strong>Trade</strong> or <strong>Buy</strong> and select your {account}. {choices ? 'Search for each investment by name or ticker.' : 'Match the ticker to the one in your holdings.'} Enter the amount for each purchase.</p>
            ) : (
              <p>Open your account activity to see which purchases {managed ? 'your manager' : 'your provider'} made after the deposit.</p>
            )}
            {managed && manual && <p>Leave the managed portion to your provider.</p>}
            <InvestmentSplit holdings={holdings} cents={cents} planned={!!choices} />
            {onEdit && <button type="button" onClick={onEdit} className={link}>{choices ? 'Edit my choices' : 'Update my holdings'}</button>}
          </DepositStep>

          <DepositStep number={3} title={manual ? 'Review and submit' : 'Check the order status'}>
            {manual ? (
              <p>Check the account, ticker, amount and fees for each order. Make sure the total fits your available cash before you submit. Then check the order status.</p>
            ) : (
              <p>Check which orders have filled. If the deposit is still in cash, check your provider’s schedule before placing another order.</p>
            )}
            {fidelity && manual && <a className={link} href="https://www.fidelity.com/trading/faqs-placing-orders" target="_blank" rel="noopener noreferrer">Fidelity order instructions</a>}
          </DepositStep>
        </ol>
      )}
      <p className="mt-4 border-t border-chrome-border pt-4 text-sm text-canvas-muted">This example updates with your contribution and {choices ? 'choices' : 'holdings'}. Monjoy doesn’t place orders or move money.</p>
    </>
  )
  return embedded ? content : <Panel title={title}>{content}</Panel>
}
