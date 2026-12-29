import BankType from './BankType'
import EmergencyFundAmount from './EmergencyFundAmount'
import SelectEmergencyAmount from './SelectEmergencyAmount'

// GuidedPlan adds the introduction and recap around these three questions.
export const emergencyFundConfig = {
  id: 'emergencyFund',
  title: 'Emergency Fund',
  multipleSteps: true,

  getSteps: () => [
    { name: 'Where you bank', updateLabel: 'Update bank type', Component: BankType, isAnswered: (d) => !!d.bankType },
    { name: 'Your goal', updateLabel: 'Update balance and goal', Component: SelectEmergencyAmount, isAnswered: (d) => !!d.emergencyFundGoal },
    {
      name: 'What you have now',
      updateLabel: 'Update account type',
      Component: EmergencyFundAmount,
      isAnswered: (d) => d.hasEmergencyFund !== null && d.hasEmergencyFund !== undefined,
    },
  ],
}
