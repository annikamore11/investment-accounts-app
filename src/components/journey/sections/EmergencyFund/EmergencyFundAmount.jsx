'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepPrompt from '@/components/ui/StepPrompt'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import EmergencyBalance from './EmergencyBalance'
import { EMERGENCY_ACCOUNTS, emergencyAccount, emergencyAccountFields, offerFidelityMove } from './accountTypes'

const accountOptions = [
  { value: true, label: 'Yes, I have one' },
  { value: false, label: 'Not yet' },
]

const dollars = (amount) => amount.toLocaleString('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
})

function FidelityChoice({ account, balance, choice, onChange }) {
  const amount = Number(balance) || 1000
  const checking = account?.value === 'checking'
  const lowRate = checking ? 0 : 0.001
  const question = account
    ? 'Would you like to move your emergency savings to Fidelity?'
    : 'Would you like help opening a Fidelity account?'

  return (
    <div className="mt-6 animate-fadeIn">
      {account && (
        <div className="mb-5 rounded-xl border border-primary-300 bg-onboarding-field p-4 text-sm text-primary-700">
          <h3 className="text-base font-semibold text-primary-900">
            {checking ? 'What keeping it in checking can cost you' : 'How much does your rate matter?'}
          </h3>
          <p className="mt-1 leading-relaxed">{account.tip}</p>
          <p className="mt-4 font-semibold text-primary-900">One year on {dollars(amount)}</p>
          <div className="my-2 grid grid-cols-2 divide-x divide-primary-300 tabular-nums">
            <div>
              At {lowRate * 100}%
              <span className="block text-xl font-semibold text-primary-900">{dollars(amount * lowRate)}</span>
            </div>
            <div className="pl-4">
              At 3%
              <span className="block text-xl font-semibold text-accent-green-700">{dollars(amount * 0.03)}</span>
            </div>
          </div>
          <p className="text-xs text-primary-600">Example only, using fixed rates and a steady balance. Check current rates before moving money.</p>
        </div>
      )}
      <StepPrompt label={question} />
      <p className="mb-3 text-sm leading-relaxed text-primary-700">
        {emergencyAccount('money-market').tip}
      </p>
      <OptionGrid
        options={[
          { value: true, label: 'Yes, show me how' },
          { value: false, label: account ? 'Keep it where it is' : 'Decide later' },
        ]}
        selectedValue={choice}
        onChange={onChange}
        groupLabel={question}
      />
      <p className="mt-2 text-sm text-primary-600">The guide won’t open an account or move any money for you.</p>
    </div>
  )
}

const EmergencyFundAmount = ({ journeyData, updateJourneyData, nextStep, prevStep }) => {
  const [hasEmergencyFund, setHasEmergencyFund] = useState(journeyData.hasEmergencyFund ?? null)
  const [accountType, setAccountType] = useState(() =>
    journeyData.hasEmergencyFund ? emergencyAccount(journeyData.existingEmergencyFundType)?.value ?? '' : ''
  )
  const selectedAccount = hasEmergencyFund && emergencyAccount(accountType)
  const showChoice = hasEmergencyFund === false || (hasEmergencyFund && offerFidelityMove(accountType))
  const [choice, setChoice] = useState(() => {
    if (hasEmergencyFund) return journeyData.moveToFidelity ?? null
    return journeyData.emergencyAccountSetupDeferred ? false : null
  })
  const [balance, setBalance] = useState(journeyData.emergencyFundCurrentAmount ?? '')
  const { isExiting, transitionTo } = useStepTransition()

  const handleNext = () => {
    updateJourneyData(emergencyAccountFields(journeyData, hasEmergencyFund, accountType, balance, choice))
    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title="Where you keep your savings"
      subtitle="Keep enough cash within easy reach for urgent bills. The rest could earn more in a separate account."
      isExiting={isExiting}
    >
      <StepPrompt label="Do you already have an account for emergencies?">
        If you keep emergency money in an everyday account, choose Yes. You can use any bank, credit union or brokerage.
      </StepPrompt>
      <OptionGrid
        options={accountOptions}
        selectedValue={hasEmergencyFund}
        onChange={(answer) => {
          setHasEmergencyFund(answer)
          setChoice(null)
        }}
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
            onChange={(event) => {
              setAccountType(event.target.value)
              setChoice(null)
            }}
            required
            className="w-full min-w-0 rounded-lg border border-primary-300 bg-onboarding-field p-3 text-base font-medium text-primary-900"
          >
            <option value="" disabled>Choose an account type</option>
            {EMERGENCY_ACCOUNTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          {selectedAccount && !showChoice && <p className="mt-2 text-sm leading-relaxed text-primary-700">{selectedAccount.tip}</p>}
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

      {showChoice && (
        <FidelityChoice account={selectedAccount} balance={balance} choice={choice} onChange={setChoice} />
      )}

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        nextLabel={showChoice && choice ? 'Show me the Fidelity guide' : 'Continue'}
        canGoNext={(hasEmergencyFund === false || Boolean(selectedAccount)) && (!showChoice || choice !== null)}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default EmergencyFundAmount
