'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import { clearEmployer401kFields } from '@/utils/retirementMath'
import { clearIncomeFields } from '@/utils/budgetMath'
import { markStepStale } from '@/utils/journeyProgress'

const EmploymentStatus = ({ journeyData, updateJourneyData, nextStep, prevStep, getStepIndexInSection }) => {
  const [employment, setEmployment] = useState(journeyData.employment || '')
  const { isExiting, transitionTo } = useStepTransition()

  const handleNext = () => {
    // Read before anything below overwrites it — this is the actual prior
    // answer, which is the only thing worth comparing against (a secondary
    // "last confirmed for" field can drift or never get set; this can't).
    const previousEmployment = journeyData.employment
    updateJourneyData('employment', employment)

    if (['self-employed', 'unemployed'].includes(employment)) {
      updateJourneyData('hasEmployer401k', false)
      // Someone switching from "employed at a company" back here could
      // otherwise leave a stale match/contribution/Roth answer behind —
      // see clearEmployer401kFields.
      clearEmployer401kFields(updateJourneyData)
    } else if (
      employment === 'employed-company' &&
      previousEmployment !== 'employed-company' &&
      journeyData.hasEmployer401k !== null
    ) {
      // Coming back the other way: hasEmployer401k was forced to `false`
      // above for the self-employed/unemployed answer that's now being
      // changed — that "false" was never actually asked about *this*
      // employer, so don't let Employer401k keep looking answered.
      updateJourneyData('hasEmployer401k', null)
      clearEmployer401kFields(updateJourneyData)
      markStepStale(journeyData, updateJourneyData, 'aboutYou', getStepIndexInSection('aboutYou', 'Employer 401(k)'))
    }

    // Income was already answered, but for a different employment answer
    // than the one just picked — whether taxes are withheld/what take-home
    // looks like may no longer be right, so don't let it keep looking
    // answered. (previousEmployment is '' before any pick is ever made, so
    // a first-time pick here clears nothing.)
    if (previousEmployment && previousEmployment !== employment) {
      clearIncomeFields(updateJourneyData)
      markStepStale(journeyData, updateJourneyData, 'budget', getStepIndexInSection('budget', 'Income'))
    }

    transitionTo(nextStep)
  }

  const employmentOptions = [
    { value: 'employed-company', label: 'Employed at a company' },
    { value: 'self-employed', label: 'Self-employed' },
    { value: 'unemployed', label: 'Not currently working' },
  ]

  return (
    <StepContainer
      title="Employment Status"
      isExiting={isExiting}
    >
      <p className="text-center text-lg sm:text-xl text-primary-700 max-w-2xl mx-auto mb-6">
        Choose the option that best describes your current situation.
      </p>

      <OptionGrid
        options={employmentOptions}
        selectedValue={employment}
        onChange={setEmployment}
        columns = {3}
      />

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={!!employment}
        isExiting={isExiting}
      />

      {!employment && (
        <p className="text-sm text-primary-500 text-center mt-3 animate-fadeIn">
          Please select an option to continue.
        </p>
      )}
    </StepContainer>
  )
}

export default EmploymentStatus
