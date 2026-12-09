import InvestingIntro from './InvestingIntro'
import GoalSelection from './GoalSelection'
import RiskTolerance from './RiskTolerance'
import InvestmentMethodSelection from './InvestmentMethodSelection'
import FidelityGoExplanation from './FidelityGoExplanation'
import InvestmentStrategyEducation from './InvestmentStrategyEducation'

export const investingConfig = {
  id: 'investing',
  title: 'Non-Retirement Investing',
  multipleSteps: true,

  // No "Brokerage Account" step here anymore — it only ever re-displayed
  // the Emergency Fund's own institution and re-asked the same Fidelity
  // move question (see accountTypes.js). The Flight Plan on Home now
  // surfaces that action once, from the Emergency Fund answer directly.
  getSteps: (journeyData) => [
    { name: 'Introduction', Component: InvestingIntro },
    { name: 'Select Goal', Component: GoalSelection },
    { name: 'Risk Tolerance', Component: RiskTolerance },
    { name: 'Investment Method', Component: InvestmentMethodSelection },
    ...(journeyData.investmentMethod === 'managed'
      ? [{ name: 'Fidelity Go', Component: FidelityGoExplanation }]
      : []),
    ...(journeyData.investmentMethod === 'self-directed'
      ? [{ name: 'Investment Education', Component: InvestmentStrategyEducation }]
      : []),
  ],
}
