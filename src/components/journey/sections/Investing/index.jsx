import GoalSelection from './GoalSelection'
import RiskTolerance from './RiskTolerance'
import InvestmentMethodSelection from './InvestmentMethodSelection'

// Three questions. The Intro step is gone (its job is the section's lead
// line now), and so is the Fidelity Go explainer that used to follow the
// managed choice — it explains an option, so it belongs beside that
// option on the Investing topic page, not as a page someone has to click
// past before their plan appears.
export const investingConfig = {
  id: 'investing',
  title: 'Investing',
  multipleSteps: true,

  getSteps: () => [
    { name: 'Your goal', Component: GoalSelection, isAnswered: (d) => (d.investingGoals || []).length > 0 },
    { name: 'Risk tolerance', Component: RiskTolerance, isAnswered: (d) => d.riskTolerance !== '' && d.riskTolerance !== undefined },
    { name: 'How you invest', Component: InvestmentMethodSelection, isAnswered: (d) => !!d.investmentMethod },
  ],
}
