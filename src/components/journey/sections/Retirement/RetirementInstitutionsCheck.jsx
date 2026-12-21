'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepPrompt from '@/components/ui/StepPrompt'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import { isFidelity } from '../EmergencyFund/accountTypes'
import { ROTH_PROVIDERS, WORKPLACE_PROVIDERS, UNKNOWN_PROVIDER, savedProvider } from './providers'

const MOVE_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
]

function ProviderSelect({ id, label, providers, previous, value, onChange }) {
  const options = [...providers, 'Other', UNKNOWN_PROVIDER]
  return (
    <div>
      <StepPrompt label={label} htmlFor={id} />
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
        className="min-h-12 w-full min-w-0 rounded-lg border border-primary-300 bg-onboarding-field p-3 text-base font-medium text-primary-900 focus:border-accent-green-600 focus:outline-accent-green-600"
      >
        <option value="" disabled>Choose a provider</option>
        {previous && !options.includes(previous) && <option value={previous}>{previous}</option>}
        {options.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
    </div>
  )
}

const RetirementInstitutionsCheck = ({ journeyData, updateJourneyData, nextStep }) => {
  const has401k = journeyData.hasEmployer401k === true
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const previous401k = savedProvider(journeyData.retirement401kInstitution, WORKPLACE_PROVIDERS)
  const previousRoth = savedProvider(journeyData.rothIraInstitution, ROTH_PROVIDERS)
  const [workplace, setWorkplace] = useState(previous401k)
  const [roth, setRoth] = useState(previousRoth)
  const [move, setMove] = useState(journeyData.moveRothIraToFidelity ?? null)
  const { isExiting, transitionTo } = useStepTransition()

  const canOfferMove = hasRoth && roth !== '' && roth !== UNKNOWN_PROVIDER && !isFidelity(roth)
    && journeyData.hasEmergencyFund === true
    && (isFidelity(journeyData.existingEmergencyFundInstitution) || journeyData.moveToFidelity === true)

  const handleNext = () => {
    updateJourneyData({
      retirement401kInstitution: has401k ? workplace : '',
      rothIraInstitution: hasRoth ? roth : '',
      moveRothIraToFidelity: canOfferMove ? move : null,
    })
    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title="Where you keep your retirement savings"
      subtitle="Look for the provider’s name on your statement or in the app you use to check your balance."
      isExiting={isExiting}
    >
      <div className="space-y-6">
        {has401k && (
          <ProviderSelect
            id="workplace-provider" label="Who manages your 401(k)?"
            providers={WORKPLACE_PROVIDERS} previous={previous401k} value={workplace} onChange={setWorkplace}
          />
        )}
        {hasRoth && (
          <ProviderSelect
            id="roth-provider" label="Where is your Roth IRA?"
            providers={ROTH_PROVIDERS} previous={previousRoth} value={roth}
            onChange={(provider) => {
              setRoth(provider)
              setMove(null)
            }}
          />
        )}
        {canOfferMove && (
          <div className="animate-fadeIn">
            <StepPrompt label="Want to move your Roth IRA to Fidelity too?">
              You can keep your Roth IRA with your current provider. Choosing Yes adds a transfer guide to your plan.
            </StepPrompt>
            <OptionGrid options={MOVE_OPTIONS} selectedValue={move} onChange={setMove} groupLabel="Move your Roth IRA to Fidelity?" />
          </div>
        )}
      </div>

      <StepNavigation
        onNext={handleNext}
        canGoNext={(!has401k || !!workplace) && (!hasRoth || !!roth) && (!canOfferMove || move !== null)}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default RetirementInstitutionsCheck
