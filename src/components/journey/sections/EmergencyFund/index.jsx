import EmergencyFundIntro from './EmergencyFundIntro'
import EmergencyFundAmount from './EmergencyFundAmount'
import SelectEmergencyAmount from './SelectEmergencyAmount'
import EmergencyFundSummary from './EmergencyFundSummary'

export const emergencyFundConfig = {
  id: 'emergencyFund',
  title: 'Emergency Fund',
  multipleSteps: true,

  getSteps: (journeyData) => {
    const base = [
      { name: 'Introduction', Component: EmergencyFundIntro },
      // Goal comes before "do you have one" so we capture what they're
      // aiming for either way — the account/summary step needs it to show
      // progress whether they're building a fund from scratch or already
      // have one started.
      { name: 'Your Goal', Component: SelectEmergencyAmount },
      // EmergencyFundAmount now carries both the "what a high-yield account
      // is" explanation and the yes/no question on one page — the
      // explanation exists purely to make the question easier to answer, so
      // they belong together rather than as two separate steps.
      { name: 'Current Status', Component: EmergencyFundAmount },
    ]

    // No more "Setup Guide" step here (either branch) — walking someone
    // through actually opening/moving a Fidelity account now happens once,
    // from the Flight Plan on Home, after the full journey is done and the
    // guide can use their real numbers instead of being shown mid-journey
    // before the picture's complete. See FidelitySetupGuide.jsx, which
    // this intentionally no longer imports — it's meant to be surfaced
    // from there instead, not deleted.
    if (journeyData.hasEmergencyFund === true) {
      return [...base, { name: 'Your Account', Component: EmergencyFundSummary }]
    }

    return [...base, { name: 'Summary', Component: EmergencyFundSummary }]
  },
}
