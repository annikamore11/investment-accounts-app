'use client'

import { Shield, CreditCard, LineChart, Briefcase } from 'lucide-react'
import StepContainer from '@/components/ui/StepContainer'
import StepNavigation from '@/components/ui/StepNavigation'
import GlossaryTerm from '@/components/ui/GlossaryTerm'
import useStepTransition from '@/hooks/useStepTransition'

// Same icon-chip "feature row" language as Investing/InvestingIntro.jsx —
// amber/green chips alternating for rhythm rather than meaning. Kept to
// one short line each — this page's job is "get the idea," not "cover
// every reason," so detail lives in the steps that follow instead.
const WHY_IT_MATTERS = [
  {
    icon: CreditCard,
    chip: 'bg-accent-green-100 text-accent-green-700',
    title: "A surprise bill doesn't become debt",
    body: 'Pay it with cash you already set aside, not a credit card.',
  },
  {
    icon: LineChart,
    chip: 'bg-amber-100 text-amber-700',
    title: 'Your investments stay invested',
    body: "You won't have to sell stocks at a bad time to cover an emergency.",
  },
  {
    icon: Briefcase,
    chip: 'bg-accent-green-100 text-accent-green-700',
    title: 'A layoff gives you time',
    body: "Months of cash means time to find the right job, not just any job.",
  },
]

const EmergencyFundIntro = ({ journeyData, nextStep, prevStep }) => {
  const { isExiting, transitionTo } = useStepTransition()

  return (
    <StepContainer
      title="Why You Need an Emergency Fund"
      subtitle="Protect yourself before you invest"
      isExiting={isExiting}
    >
      <div className="space-y-6">
        {/* Main intro — same gradient hero treatment as Investing's intro,
            so the two "before we start" pages feel like one family. */}
        <div className="bg-gradient-to-br from-accent-green-50 via-white to-amber-50 rounded-2xl p-6 border border-accent-green-100">
          <div className="flex items-start gap-3">
            <div className="bg-accent-green-100 p-2.5 rounded-xl shrink-0">
              <Shield className="w-5 h-5 text-accent-green-700" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-primary-900 mb-2">
                What Is an Emergency Fund?
              </h3>
              <p className="text-primary-700 leading-relaxed">
                3-6 months of expenses sitting in a safe, accessible account that earns{' '}
                <GlossaryTerm term="interest">
                  <h4 className="font-bold mb-2 text-primary-900">What is Interest?</h4>
                  <p className="mb-2">
                    Interest is the return you can get on your money. When you put money into a bank or brokerage account, it isn't really just sitting there. The bank is using that money for their own investments in the background.
                  </p>
                  <p className="mb-3">
                    Essentially, you're loaning the bank that money until you decide to take it out. Interest is what the bank is willing to pay to encourage you to store your money with them.
                  </p>
                  <div className="bg-primary-50 p-3 rounded-lg">
                    <p className="font-semibold mb-1">Example:</p>
                    <p className="mb-1">If you have $100 in an account with 5% interest, after one year you'd have $105.</p>
                    <p className="text-xs text-primary-600">Math: $100 × 1.05 = $105 (5% of $100 is $5)</p>
                  </div>
                </GlossaryTerm>
                . For unexpected costs like car repairs, medical bills, or job loss.
              </p>
            </div>
          </div>
        </div>

        {/* Why it's important — icon-chip rows instead of a bare checklist */}
        <div className="space-y-4">
          {WHY_IT_MATTERS.map(({ icon: Icon, chip, title, body }) => (
            <div key={title} className="flex gap-3">
              <div className={`${chip} p-2 rounded-lg h-fit shrink-0`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="font-semibold text-primary-900 mb-1">{title}</p>
                <p className="text-sm text-primary-700">{body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-accent-green-50 rounded-lg p-4 border border-accent-green-100">
          <p className="text-sm text-primary-700">
            <strong>Next up:</strong> your target amount, and where you stand today.
          </p>
        </div>
      </div>

      <StepNavigation
        onBack={prevStep}
        onNext={() => transitionTo(nextStep)}
        canGoNext={true}
        isExiting={isExiting}
      />
    </StepContainer>
  )
}

export default EmergencyFundIntro
