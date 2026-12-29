import { GoalInvestmentCheck } from '../InvestmentCheck'
import { asksAboutGoalInvestments } from '@/utils/goalAccount'
import GoalAccountSelection from './GoalAccountSelection'
import GoalSelection from './GoalSelection'
// Saved progress uses these indices even for plans that asked for the goal last.
export const investingConfig = {
  id: 'investing',
  title: 'Investing',
  multipleSteps: true,

  getSteps: (data) => {
    return [
      {
        progressIndex: 0, name: 'Your goal', updateLabel: 'Update investment goal', Component: GoalSelection,
        isAnswered: (d) => (d.investingGoals || []).length > 0,
        skippable: true, optional: true,
        skipNote: 'You can add a goal later from Investing.',
      },
      // Indices 1 and 2 were risk and strategy, now in the Action plan.
      {
        progressIndex: 3, name: 'Goal account', updateLabel: 'Update account choice', Component: GoalAccountSelection, mayAddStep: true,
        isAnswered: (d) => !!d.goalAccountSetup?.status,
        // Keep the account decisions made in the previous post-goal walkthrough.
        previouslyAnswered: (d) => !!d.goalAccountSetup?.status && !d.goalAccountSetup.location,
      },
      // Index 4 belonged to the account setup guide, now shown after onboarding.
      ...(asksAboutGoalInvestments(data) ? [{
        progressIndex: 5, name: 'Goal investments', updateLabel: 'Update goal investments', Component: GoalInvestmentCheck,
        requiresAnswer: true,
        isAnswered: (d) => !!d.goalAccountSetup?.investments?.status,
        previouslyAnswered: (d) => !!d.goalAccountSetup?.investments?.status,
      }] : []),
    ]
  },
}
