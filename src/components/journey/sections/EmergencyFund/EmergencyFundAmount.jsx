'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepPrompt from '@/components/ui/StepPrompt'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import EmergencyBalance from './EmergencyBalance'
import { EMERGENCY_ACCOUNTS, emergencyAccount, emergencyAccountFields } from './accountTypes'

const accountOptions = [
  { value: true, label: 'Yes, I have one' },
  { value: false, label: 'Not yet' },
]

const dollars = (amount) => amount.toLocaleString('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
})

function SavingsExample({ balance }) {
  const amount = Number(balance) || 1000
  return (
    <div className="mt-6 rounded-xl border border-primary-300 bg-onboarding-field p-4 text-sm text-primary-700">
      <p className="font-semibold text-primary-900">What {dollars(amount)} could earn in a year</p>
      <div className="my-3 grid grid-cols-2 divide-x divide-primary-300 tabular-nums">
        <div>
          At 0.1%
          <span className="block text-xl font-semibold text-primary-900">{dollars(amount * 0.001)}</span>
        </div>
        <div className="pl-4">
          At 4%
          <span className="block text-xl font-semibold text-accent-green-700">{dollars(amount * 0.04)}</span>
        </div>
      </div>
      <p className="text-xs text-primary-600">Illustrative rates only. Assumes the balance and rates stay the same.</p>
      <details className="mt-3 border-t border-primary-300 pt-3">
        <summary className="cursor-pointer font-semibold">Compare savings accounts and Fidelity</summary>
        <div className="mt-3 space-y-3 leading-relaxed">
          <p><strong>High-yield savings</strong> pays interest. Eligible deposits at federally insured banks and credit unions are protected up to coverage limits.</p>
          <p><strong>Fidelity’s SPAXX</strong> invests in short-term securities. If you choose it as your default cash option, new deposits can earn a variable return automatically. The fund can lose value and has no FDIC insurance.</p>
          <p><strong>Fidelity’s deposit sweep</strong> moves cash to participating banks where it can qualify for FDIC insurance. Its rate can differ from SPAXX.</p>
          <p>Compare current rates, fees and how quickly you can get cash in an emergency. Transfers back to checking can take time.</p>
          <a href="https://www.fidelity.com/learning-center/investment-products/money-market-vs-savings-account" target="_blank" rel="noopener noreferrer" className="inline-block font-medium underline underline-offset-4">
            Read Fidelity’s comparison
          </a>
        </div>
      </details>
    </div>
  )
}

const EmergencyFundAmount = ({ journeyData, updateJourneyData, nextStep, prevStep }) => {
  const [hasEmergencyFund, setHasEmergencyFund] = useState(journeyData.hasEmergencyFund ?? null)
  const [accountType, setAccountType] = useState(() =>
    journeyData.hasEmergencyFund ? emergencyAccount(journeyData.existingEmergencyFundType)?.value ?? '' : ''
  )
  const selectedAccount = hasEmergencyFund && emergencyAccount(accountType)
  const [balance, setBalance] = useState(journeyData.emergencyFundCurrentAmount ?? '')
  const { isExiting, transitionTo } = useStepTransition()

  const handleNext = () => {
    updateJourneyData(emergencyAccountFields(journeyData, hasEmergencyFund, accountType, balance))
    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title="Where you keep your savings"
      subtitle="Checking and regular savings often pay little interest. High-yield savings can earn more with deposit insurance. Fidelity’s SPAXX money market fund may also earn more, but it can lose value and has no FDIC insurance."
      isExiting={isExiting}
    >
      <StepPrompt label="Do you already have an account for emergencies?">
        If you keep emergency money in an everyday account, choose Yes. You can use any bank, credit union or brokerage.
      </StepPrompt>
      <OptionGrid
        options={accountOptions}
        selectedValue={hasEmergencyFund}
        onChange={setHasEmergencyFund}
        groupLabel="Do you already have an account for emergencies?"
      />

      {hasEmergencyFund && (
        <div className="mt-6 animate-fadeIn">
          <StepPrompt htmlFor="emergency-account-type" label="Where do you keep most of it?">
            Check the account name on your statement. A money market deposit account is offered by a bank or credit union. A money market fund is an investment.
          </StepPrompt>
          <select
            id="emergency-account-type"
            value={accountType}
            onChange={(event) => setAccountType(event.target.value)}
            required
            className="w-full min-w-0 rounded-lg border border-primary-300 bg-onboarding-field p-3 text-base font-medium text-primary-900"
          >
            <option value="" disabled>Choose an account type</option>
            {EMERGENCY_ACCOUNTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          {selectedAccount && <p className="mt-2 text-sm leading-relaxed text-primary-700">{selectedAccount.tip}</p>}
        </div>
      )}

      {hasEmergencyFund !== null && (
        <EmergencyBalance
          hasAccount={hasEmergencyFund}
          goal={Number(journeyData.emergencyFundGoal)}
          balance={balance}
          onChange={setBalance}
        />
      )}

      <SavingsExample balance={balance} />

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={hasEmergencyFund === false || Boolean(selectedAccount)}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default EmergencyFundAmount
