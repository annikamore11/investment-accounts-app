'use client'

import { useState } from 'react'
import OptionGrid from '@/components/ui/OptionGrid'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import useStepTransition from '@/hooks/useStepTransition'
import { getFidelityQuestion, saveFidelityChoice } from '@/utils/goalAccount'

function FidelityAccountHelp() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(width < 48rem)').matches)

  return (
    <div className="mt-3 space-y-3 text-sm leading-relaxed text-primary-800">
      <div role="group" aria-label="Where you’re checking Fidelity" className="grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-primary-300 bg-onboarding-field p-1">
        {['Desktop', 'Mobile app'].map((label, index) => (
          <button
            type="button"
            key={label}
            aria-pressed={mobile === (index === 1)}
            onClick={() => setMobile(index === 1)}
            className="min-h-11 rounded-lg px-2 font-semibold text-primary-700 hover:bg-primary-100 aria-pressed:bg-accent-green-700 aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <ol className="list-decimal space-y-1 pl-5 marker:font-semibold">
          {mobile ? (
            <>
              <li>In the Fidelity app, tap <strong>Home</strong> and find your emergency fund.</li>
              <li>Look at the heading above it. An <strong>Individual</strong> or <strong>Joint</strong> account under <strong>Investment</strong> usually means <strong>Yes</strong>.</li>
              <li>For <strong>Spend &amp; Save</strong> or <strong>Retirement</strong>, choose <strong>No or I’m not sure</strong>.</li>
            </>
          ) : (
            <>
              <li>Sign in to <a href="https://www.fidelity.com/" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-green-700 underline underline-offset-4">Fidelity.com</a> and go to <strong>Accounts &amp; Trade → Portfolio</strong>.</li>
              <li>On the left, select the account where you keep your emergency fund.</li>
              <li>If it’s under <strong>Investment</strong> and you see <strong>Brokerage</strong> beside the number below the account name, choose <strong>Yes</strong>.</li>
            </>
          )}
        </ol>
      </div>
      <details className="text-primary-700">
        <summary className="w-fit cursor-pointer font-medium text-accent-green-700">Only see SPAXX or a nickname?</summary>
        <p className="mt-1 max-w-prose">SPAXX is a fund. For the account type, check the Portfolio Summary on your Fidelity statement. An IRA can also say “Brokerage,” so leave retirement accounts out of this goal.</p>
      </details>
    </div>
  )
}

export default function FidelityAccountChoice({ journeyData, updateJourneyData, nextStep }) {
  const { isExiting, transitionTo } = useStepTransition()
  const question = getFidelityQuestion(journeyData)
  const [answer, setAnswer] = useState(question.answer ?? null)
  const title = question.brokerage
    ? 'Is your emergency fund in a Fidelity brokerage account?'
    : 'Would you like to keep both savings goals in one Fidelity account?'

  return (
    <StepContainer title={title} isExiting={isExiting}>
      {question.brokerage && <FidelityAccountHelp />}
      <OptionGrid
        className="mt-4"
        groupLabel={title}
        options={question.brokerage
          ? [{ value: true, label: 'Yes' }, { value: false, label: 'No or I’m not sure' }]
          : [{ value: true, label: 'Use my existing account' }, { value: false, label: 'Open a separate account' }]}
        selectedValue={answer}
        onChange={setAnswer}
      />
      <p aria-live="polite" className="mt-3 text-sm leading-relaxed text-primary-700">
        {answer === true && (question.brokerage
          ? 'You can use this account. Leave your emergency savings untouched and invest only the money for this goal.'
          : 'Track each goal separately so you don’t count the same savings twice.')}
        {answer === false && 'We’ll show you how to open a separate account with your existing Fidelity login.'}
      </p>
      <StepNavigation
        onNext={() => {
          updateJourneyData('goalAccountSetup', saveFidelityChoice(journeyData, answer))
          transitionTo(nextStep)
        }}
        canGoNext={answer !== null}
        nextLabel={answer ? 'Use this account' : 'Finish questions'}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}
