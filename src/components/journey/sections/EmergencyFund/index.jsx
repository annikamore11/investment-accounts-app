import BankType from './BankType'
import EmergencyFundAmount from './EmergencyFundAmount'
import SelectEmergencyAmount from './SelectEmergencyAmount'

// Three questions. "Where you bank" moved here from the old About You
// section, which no longer exists — it was only ever asked to shape the
// emergency-fund recommendation, so it belongs in the section that uses
// it rather than in a generic profile quiz up front.
//
// No Intro step: a page whose only job was to explain what an emergency
// fund is now reads as the section's own lead line (see SECTION_META in
// utils/sectionFlow.js), which costs nobody a click. No Summary step
// either — the Emergency Fund topic page is the summary, live, and it's
// where opening the account is walked through (FidelitySetupGuide.jsx,
// surfaced from there rather than mid-onboarding).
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
