import OtherRetirementAccountCheck from './OtherRetirementAccountCheck'
import Has401kMatch from './Has401kMatch'
import RetirementInstitutionsCheck from './RetirementInstitutionsCheck'

// Two or three questions, depending on whether there's a 401(k) behind
// them. The Intro step and the "Your Retirement Plan" recap are both gone:
// the recap was a snapshot of a recommendation that now lives on the
// Retirement topic page and the dashboard, computed live from real
// numbers, and the intro was a page of explanation standing between
// someone and their first answer.
export const retirementConfig = {
  id: 'retirement',
  title: 'Retirement',
  multipleSteps: true,

  getSteps: (journeyData) => [
    // Asked of everyone, 401(k) or not — the 15% savings goal is computed
    // across all retirement accounts combined, so whether they're already
    // saving in a Roth IRA elsewhere shapes the whole recommendation.
    {
      name: 'Other retirement savings',
      Component: OtherRetirementAccountCheck,
      isAnswered: (d) => d.contributesToOtherRetirementAccount !== null && d.contributesToOtherRetirementAccount !== undefined,
    },
    // hasEmployer401k is known from the Budget section's first question.
    // This one page covers current match, contribution, an eventual
    // match, and whether the plan supports Roth.
    ...(journeyData.hasEmployer401k === true
      ? [{
          name: '401(k) details',
          Component: Has401kMatch,
          isAnswered: (d) => d.userContribution !== '' && d.userContribution !== undefined,
          skippable: true,
          skipNote: 'Match terms live in your plan documents or benefits portal. Skip for now and we\u2019ll keep \u201cclaim your match\u201d on your path as a reminder to come back to it.',
        }]
      : []),
    // Nothing to ask if there's neither a 401(k) nor an outside Roth IRA.
    ...(journeyData.hasEmployer401k === true || journeyData.contributesToOtherRetirementAccount === true
      ? [{
          name: 'Where your accounts live',
          Component: RetirementInstitutionsCheck,
          isAnswered: (d) => !!(d.retirement401kInstitution || d.rothIraInstitution),
          skippable: true,
          skipNote: 'Only used to tell you whether moving an account is worth it. Nothing else depends on it.',
        }]
      : []),
  ],
}
