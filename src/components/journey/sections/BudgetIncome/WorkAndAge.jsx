'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import InfoBox from '@/components/ui/InfoBox'
import useStepTransition from '@/hooks/useStepTransition'
import { clearEmployer401kFields } from '@/utils/retirementMath'
import { clearIncomeFields } from '@/utils/budgetMath'
import { markStepStale } from '@/utils/journeyProgress'

// What used to be three separate screens — Employment Status, Employer
// 401(k), Age Range — in the order they were asked. None of them is a
// question anybody has to go and look up, and all three only exist to
// shape later questions, so making someone press Continue twice between
// them bought nothing. The 401(k) question still only appears for people
// employed at a company; it just appears here, the moment that answer is
// given, instead of on a page of its own.
const EMPLOYMENT_OPTIONS = [
  { value: 'employed-company', label: 'Employed at a company' },
  { value: 'self-employed', label: 'Self-employed' },
  { value: 'unemployed', label: 'Not currently working' },
]

const HAS_401K_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No, or not sure' },
]

const AGE_OPTIONS = [
  { value: '18-25', label: '18-25' },
  { value: '26-35', label: '26-35' },
  { value: '36-45', label: '36-45' },
  { value: '46+', label: '46+' },
]

const Field = ({ label, caption, children }) => (
  <div>
    <h3 className="text-base font-bold text-primary-900">{label}</h3>
    {caption && <p className="mt-1 mb-3 text-sm text-primary-600">{caption}</p>}
    {!caption && <div className="mb-3" />}
    {children}
  </div>
)

const WorkAndAge = ({ journeyData, updateJourneyData, nextStep, prevStep, getStepIndexInSection }) => {
  const [employment, setEmployment] = useState(journeyData.employment || '')
  const [has401k, setHas401k] = useState(journeyData.hasEmployer401k ?? null)
  const [age, setAge] = useState(journeyData.age || '')
  const { isExiting, transitionTo } = useStepTransition()

  const atCompany = employment === 'employed-company'
  const canContinue = !!employment && !!age && (!atCompany || has401k !== null)

  const handleNext = () => {
    // Read before anything below overwrites it — this is the actual prior
    // answer, which is the only thing worth comparing against.
    const previousEmployment = journeyData.employment
    const fields = { employment, age }

    if (atCompany) {
      fields.hasEmployer401k = has401k
    } else {
      // Someone switching away from "employed at a company" could
      // otherwise leave a stale match/contribution/Roth answer behind.
      fields.hasEmployer401k = false
    }

    updateJourneyData(fields)
    if (!atCompany || has401k === false) clearEmployer401kFields(updateJourneyData)

    // Income was already answered, but for a different employment answer
    // than the one just picked — whether taxes are withheld and what
    // take-home looks like may no longer be right, so don't let it keep
    // looking answered. ('' before any pick is ever made, so a first-time
    // pick here clears nothing.)
    if (previousEmployment && previousEmployment !== employment) {
      clearIncomeFields(updateJourneyData)
      markStepStale(journeyData, updateJourneyData, 'budget', getStepIndexInSection('budget', 'Income'))
    }

    transitionTo(nextStep)
  }

  return (
    <StepContainer
      title="First, a bit about your work"
      subtitle="Three quick ones. They decide which questions we ask you later — and which we can skip."
      isExiting={isExiting}
    >
      <div className="space-y-7">
        <Field label="What are you doing for work right now?">
          <OptionGrid
            options={EMPLOYMENT_OPTIONS}
            selectedValue={employment}
            onChange={setEmployment}
            columns={3}
            groupLabel="Employment status"
          />
        </Field>

        {atCompany && (
          <div className="animate-fadeIn">
            <Field
              label="Does your employer offer a 401(k) or 403(b)?"
              caption="Not sure? Say so — your HR or benefits portal will know, and you can change this later."
            >
              <OptionGrid
                options={HAS_401K_OPTIONS}
                selectedValue={has401k}
                onChange={setHas401k}
                columns={2}
                groupLabel="Employer retirement plan"
              />
            </Field>
            {has401k === false && (
              <InfoBox
                type="warning"
                message="Worth checking before you settle on this — employer plans often include matching contributions, which is the closest thing to free money in your whole plan."
              />
            )}
          </div>
        )}

        <Field
          label="How old are you?"
          caption="It changes how long your money has to grow, and what we recommend you put it in."
        >
          <OptionGrid options={AGE_OPTIONS} selectedValue={age} onChange={setAge} columns={4} groupLabel="Age range" />
        </Field>
      </div>

      <StepNavigation
        onBack={prevStep}
        onNext={handleNext}
        canGoNext={canContinue}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default WorkAndAge
