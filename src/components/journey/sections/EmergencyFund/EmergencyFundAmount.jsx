'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepPrompt from '@/components/ui/StepPrompt'
import AccountSetupQuestion from '@/components/ui/AccountSetupQuestion'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import SavingsComparison from '@/components/SavingsComparison'
import EmergencyBalance from './EmergencyBalance'
import { EMERGENCY_ACCOUNTS, emergencyAccount, emergencyAccountFields, offerFidelityMove } from './accountTypes'

const accountOptions = [
  { value: true, label: 'Yes, I have one' },
  { value: false, label: 'Not yet' },
]

function FidelityChoice({ account, choice, onChange }) {
  const question = 'Would you like to move your emergency savings to Fidelity?'

  return (
    <div className="mt-6 animate-fadeIn">
      <p className="text-sm text-primary-700">{account.tip}</p>
      <StepPrompt label={question} />
      <p className="mb-3 text-sm leading-relaxed text-primary-700">
        {emergencyAccount('money-market').tip}
      </p>
      <OptionGrid
        options={[
          { value: true, label: 'Yes, add to my plan' },
          { value: false, label: 'Keep it where it is' },
        ]}
        selectedValue={choice}
        onChange={onChange}
        groupLabel={question}
      />
      <p className="mt-2 text-sm text-primary-600">We’ll group your Fidelity setup steps after the questions. No money moves here.</p>
    </div>
  )
}

const EmergencyFundAmount = ({ journeyData, updateJourneyData, nextStep, prevStep }) => {
  const [hasEmergencyFund, setHasEmergencyFund] = useState(journeyData.hasEmergencyFund ?? null)
  const [accountType, setAccountType] = useState(() =>
    journeyData.hasEmergencyFund ? emergencyAccount(journeyData.existingEmergencyFundType)?.value ?? '' : ''
  )
  const selectedAccount = hasEmergencyFund && emergencyAccount(accountType)
  const showChoice = hasEmergencyFund && offerFidelityMove(accountType)
  const [addWalkthrough, setAddWalkthrough] = useState(journeyData.emergencyAccountSetupDeferred !== true)
  const [moveToFidelity, setMoveToFidelity] = useState(journeyData.moveToFidelity ?? null)
  const [balance, setBalance] = useState(journeyData.emergencyFundCurrentAmount ?? '')
  const { isExiting, transitionTo } = useStepTransition()

  const handleNext = () => {
    const wantsGuide = hasEmergencyFund ? moveToFidelity : addWalkthrough
    updateJourneyData(emergencyAccountFields(journeyData, hasEmergencyFund, accountType, balance, wantsGuide))
    transitionTo(nextStep)
  }

  return (
    <StepContainer preview={{ emergencyFundCurrentAmount: balance }}
      title="Where you keep your savings"
      subtitle="Keep enough cash within easy reach for urgent bills. The rest could earn more in a separate account."
      isExiting={isExiting}
    >
      <StepPrompt label="Do you already have an account for emergencies?">
        If you keep emergency money in an everyday account, choose Yes. Choose the account you use today.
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
            onChange={(event) => {
              setAccountType(event.target.value)
              setMoveToFidelity(null)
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

      {hasEmergencyFund === false && (
        <AccountSetupQuestion account="a Fidelity emergency savings account"
          value={addWalkthrough} onChange={setAddWalkthrough} />
      )}
      {showChoice && (
        <FidelityChoice account={selectedAccount} choice={moveToFidelity} onChange={setMoveToFidelity} />
      )}

      {hasEmergencyFund !== null && <SavingsComparison onboarding />}

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={(hasEmergencyFund === false || Boolean(selectedAccount)) && (!showChoice || moveToFidelity !== null)}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default EmergencyFundAmount
