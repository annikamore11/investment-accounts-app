import { GoalInvestmentCheck } from '../InvestmentCheck'
import { asksAboutGoalInvestments, getFidelityQuestion, hasFidelityChoice } from '@/utils/goalAccount'
import FidelityAccountChoice from './FidelityAccountChoice'
import GoalAccountSelection from './GoalAccountSelection'
import GoalSelection from './GoalSelection'
import RiskTolerance from './RiskTolerance'
import InvestmentMethodSelection from './InvestmentMethodSelection'

// Saved progress uses these indices even for plans that asked for the goal last.
export const investingConfig = {
  id: 'investing',
  title: 'Investing',
  multipleSteps: true,

  getSteps: (data) => {
    const question = getFidelityQuestion(data)
    return [
      {
        progressIndex: 0, name: 'Your goal', updateLabel: 'Update investment goal', Component: GoalSelection,
        isAnswered: (d) => (d.investingGoals || []).length > 0,
        skippable: true, optional: true,
        skipNote: 'You can add a goal later from Investing.',
      },
      { progressIndex: 1, name: 'Risk tolerance', updateLabel: 'Update risk tolerance', Component: RiskTolerance, isAnswered: (d) => Number(d.riskTolerance) > 0 },
      { progressIndex: 2, name: 'How you invest', updateLabel: 'Update investment method', Component: InvestmentMethodSelection, isAnswered: (d) => !!d.investmentMethod },
      {
        progressIndex: 3, name: 'Goal account', updateLabel: 'Update account choice', Component: GoalAccountSelection, mayAddStep: true,
        isAnswered: (d) => !!d.goalAccountSetup?.status,
        // Keep the account decisions made in the previous post-goal walkthrough.
        previouslyAnswered: (d) => !!d.goalAccountSetup?.status && !d.goalAccountSetup.location,
      },
      ...(question ? [{
        progressIndex: 4, name: question.name, updateLabel: 'Update Fidelity account type', Component: FidelityAccountChoice,
        isAnswered: hasFidelityChoice,
        previouslyAnswered: hasFidelityChoice,
        requiresAnswer: true,
      }] : []),
      ...(asksAboutGoalInvestments(data) ? [{
        progressIndex: 5, name: 'Goal investments', updateLabel: 'Update goal investments', Component: GoalInvestmentCheck,
        requiresAnswer: true,
        isAnswered: (d) => !!d.goalAccountSetup?.investments?.status,
        previouslyAnswered: (d) => !!d.goalAccountSetup?.investments?.status,
      }] : []),
    ]
  },
}
