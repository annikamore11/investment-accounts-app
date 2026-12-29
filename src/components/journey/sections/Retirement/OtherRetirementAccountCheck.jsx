'use client'

import { useState } from 'react'
import StepContainer from '@/components/ui/StepContainer'
import StepPrompt from '@/components/ui/StepPrompt'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import { hasCompletedRothWalkthrough } from '@/utils/accountSetup'
import SavingsAmount from '@/components/ui/SavingsAmount'
import { parseBalanceCents } from '@/utils/paycheckPlan'
import { getRothRate } from '@/utils/budgetMath'
import { projectedRothCents } from '@/utils/rothIra'
import RothLimitNote from '@/components/RothLimitNote'
import PercentOrDollarInput from './PercentOrDollarInput'

const ACCOUNT_OPTIONS = [
  { value: true, label: 'Yes, I have one' },
  { value: false, label: 'Not yet' },
]

const MAX_OUT_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
]

const WALKTHROUGH_QUESTION = 'Would you like a Fidelity Roth IRA walkthrough added to your plan?'
const ADD_WALKTHROUGH_OPTIONS = [
  { value: true, label: 'Yes, add to my plan' },
  { value: false, label: 'No, I’ll manage it myself' },
]

const asDollars = (cents) => cents == null ? '' : String(cents / 100)

const OtherRetirementAccountCheck = ({ journeyData, updateJourneyData, nextStep }) => {
  const workplace = journeyData.hasEmployer401k === true
  const [hasRoth, setHasRoth] = useState(journeyData.contributesToOtherRetirementAccount ?? null)
  const [percent, setPercent] = useState(() => String(journeyData.rothIraPerPaycheckCents == null ? journeyData.otherRetirementAccountPercent ?? '' : getRothRate(journeyData)))
  const [paycheckCents, setPaycheckCents] = useState(journeyData.rothIraPerPaycheckCents ?? null)
  const [catchUp, setCatchUp] = useState(journeyData.age === '46+' && journeyData.rothIraCatchUp === true)
  const [willMax, setWillMax] = useState(journeyData.willMaxRothIRA ?? null)
  const [addWalkthrough, setAddWalkthrough] = useState(
    journeyData.contributesToOtherRetirementAccount === false && journeyData.rothIraSetupDeferred != null
      ? !journeyData.rothIraSetupDeferred : null
  )
  const [deposit, setDeposit] = useState(asDollars(journeyData.rothIraStartingCents))
  const { isExiting, transitionTo } = useStepTransition()
  const annualCents = projectedRothCents(journeyData, percent, paycheckCents)
  const regularSavings = hasRoth && annualCents > 0
  const validRate = percent !== '' && Number.isFinite(Number(percent)) && Number(percent) <= 100
  const validDeposit = hasRoth || deposit === '' || parseBalanceCents(deposit) !== null

  const handleNext = () => {
    updateJourneyData({
      contributesToOtherRetirementAccount: hasRoth,
      otherRetirementAccountPercent: hasRoth ? Number(percent) : '',
      willMaxRothIRA: regularSavings ? willMax : false,
      rothIraCatchUp: catchUp,
      rothIraPerPaycheckCents: hasRoth ? paycheckCents : null,
      rothIraStartingCents: hasRoth ? journeyData.rothIraStartingCents ?? null : parseBalanceCents(deposit),
      rothIraWalkthroughComplete: hasRoth && hasCompletedRothWalkthrough(journeyData),
      rothIraSetupDeferred: !hasRoth && addWalkthrough === false,
      ...(!hasRoth ? {
        rothIraInstitution: null, moveRothIraToFidelity: null, rothInvestingReviewed: false,
        rothInvestmentAnswer: null, rothInvestmentPlan: null,
        retirementInvestmentChecks: { ...journeyData.retirementInvestmentChecks, roth: null },
      } : {}),
    })
    transitionTo(nextStep)
  }

  return (
    <StepContainer preview={{ contributesToOtherRetirementAccount: hasRoth, otherRetirementAccountPercent: percent, rothIraPerPaycheckCents: paycheckCents }}
      title="Your Roth IRA"
      isExiting={isExiting}
    >
      <div className="mb-6 space-y-3 rounded-xl border border-primary-300 bg-onboarding-field p-4 text-sm leading-relaxed text-primary-700">
        {workplace && (
          <p><strong className="text-primary-900">Your 401(k)</strong> lets you invest part of each paycheck through work. Your employer may add money too. We’ll check that match next.</p>
        )}
        <p>
          <strong className="text-primary-900">A Roth IRA</strong> is a personal retirement account{workplace ? ', separate from your 401(k)' : ' you can open without an employer'}.
          {' '}You contribute after-tax money. It can stay in cash until you choose investments or set up automatic investing. If you meet the rules, you can withdraw your savings and earnings tax-free in retirement.
        </p>
      </div>

      <StepPrompt label="Do you already have a Roth IRA?">
        Count an open Roth IRA even if it’s empty. A Roth 401(k) through work is a different account.
      </StepPrompt>
      <OptionGrid className="[--option-columns:2]" options={ACCOUNT_OPTIONS} selectedValue={hasRoth} onChange={setHasRoth} groupLabel="Do you already have a Roth IRA?" />

      {hasRoth === false && (
        <div className="mt-5 animate-fadeIn">
          <StepPrompt label={WALKTHROUGH_QUESTION}>
            We’ll walk you through checking eligibility and opening a Roth IRA during account setup. No money moves here.
          </StepPrompt>
          <OptionGrid
            options={ADD_WALKTHROUGH_OPTIONS}
            selectedValue={addWalkthrough}
            onChange={setAddWalkthrough}
            groupLabel={WALKTHROUGH_QUESTION}
            className="mb-6"
          />
          <SavingsAmount
            id="roth-deposit"
            label="How much could you put into a new Roth IRA today?"
            hint="A possible one-time deposit after bills and emergency savings. We won’t add it to your current balance."
            optional value={deposit} onChange={setDeposit}
          />
          <RothLimitNote data={{ ...journeyData, rothIraCatchUp: catchUp }} amountCents={parseBalanceCents(deposit)} onCatchUpChange={setCatchUp} />
        </div>
      )}

      {hasRoth && (
        <div className="mt-6 border-t border-primary-300 pt-5">
          <PercentOrDollarInput
            label="Regular Roth IRA contribution"
            value={percent}
            allowCents
            paycheckCents={paycheckCents}
            onChange={(rate, cents = null) => {
              setPercent(rate)
              setPaycheckCents(cents)
            }}
            journeyData={journeyData}
            placeholderPercent="e.g. 5"
            placeholderDollar="e.g. 140"
          />
          <p className="mt-2 text-sm text-primary-600">
            {Number(percent) > 100 ? 'Enter a rate up to 100% of your income.' : 'Enter 0 if you don’t contribute regularly.'}
          </p>
          <RothLimitNote
            data={{ ...journeyData, rothIraCatchUp: catchUp }}
            amountCents={annualCents}
            recurring
            onCatchUpChange={setCatchUp}
          />
        </div>
      )}

      {regularSavings && validRate && (
        <div className="mt-6 animate-fadeIn">
          <StepPrompt label="Will you reach your IRA contribution limit this year?">
            Count what you’ve already put into traditional and Roth IRAs this year, plus what you expect to add by the contribution deadline.
          </StepPrompt>
          <OptionGrid options={MAX_OUT_OPTIONS} selectedValue={willMax} onChange={setWillMax} groupLabel="Will you reach your IRA contribution limit this year?" />
        </div>
      )}

      <StepNavigation
        onNext={handleNext}
        canGoNext={hasRoth !== null && (hasRoth
          ? validRate && (!regularSavings || willMax !== null)
          : addWalkthrough !== null && validDeposit)}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default OtherRetirementAccountCheck
