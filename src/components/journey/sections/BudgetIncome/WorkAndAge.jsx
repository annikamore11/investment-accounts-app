'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import StepPrompt from '@/components/ui/StepPrompt'
import useStepTransition from '@/hooks/useStepTransition'
import { clearedEmployer401kFields } from '@/utils/retirementMath'
import { clearedIncomeFields } from '@/utils/budgetMath'
import { staleStepFields } from '@/utils/journeyProgress'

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

const WorkAndAge = ({ journeyData, updateJourneyData, nextStep, guided, getStepIndexInSection }) => {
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

    fields.hasEmployer401k = atCompany ? has401k : false

    // Someone switching away from "employed at a company" could otherwise
    // leave a stale match/contribution/Roth answer behind.
    if (!atCompany || has401k === false) {
      Object.assign(fields, clearedEmployer401kFields())
      fields.retirementInvestmentChecks = { ...journeyData.retirementInvestmentChecks, workplace: null }
    }

    // Income was already answered, but for a different employment answer
    // than the one just picked — whether taxes are withheld and what
    // take-home looks like may no longer be right, so don't let it keep
    // looking answered. ('' before any pick is ever made, so a first-time
    // pick here clears nothing.)
    if (previousEmployment && previousEmployment !== employment) {
      Object.assign(fields, clearedIncomeFields())
      const incomeStep = getStepIndexInSection('budget', 'Income')
      Object.assign(fields, staleStepFields(journeyData, 'budget', incomeStep))
    }

    // One write, not up to 27. Each updateJourneyData call is its own
    // database write and they are not one transaction, so clearing these
    // field by field meant a tab closed partway through could persist the
    // new employment answer without the clears it is supposed to come
    // with — exactly the stale state the clears exist to prevent.
    updateJourneyData(fields)

    transitionTo(nextStep)
  }

  return (
    <StepContainer preview={{ employment, hasEmployer401k: has401k, age }} title="Work and age"
      isExiting={isExiting}>
      <div className="space-y-7">
        <div>
          <StepPrompt label={guided ? 'Which best describes your work right now?' : 'Employment status'} />
          <OptionGrid
            options={EMPLOYMENT_OPTIONS}
            selectedValue={employment}
            onChange={setEmployment}
            columns={3}
            groupLabel="Employment status"
          />
        </div>

        {atCompany && (
          <div className="animate-fadeIn">
            <StepPrompt label="Does your employer offer a 401(k) or 403(b)?">
              Check your benefits portal or ask HR if your employer offers a plan and matches contributions. You can update this later.
            </StepPrompt>
            <OptionGrid
              options={HAS_401K_OPTIONS}
              selectedValue={has401k}
              onChange={setHas401k}
              groupLabel="Employer retirement plan"
            />
          </div>
        )}

        <div>
          <StepPrompt label={guided ? 'What’s your age range?' : 'Age range'} />
          <OptionGrid options={AGE_OPTIONS} selectedValue={age} onChange={setAge} columns={4} groupLabel="Age range" />
        </div>
      </div>

      <StepNavigation
        onNext={handleNext}
        canGoNext={canContinue}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default WorkAndAge
