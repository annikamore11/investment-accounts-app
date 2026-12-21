import OtherRetirementAccountCheck from './OtherRetirementAccountCheck'
import Has401kMatch from './Has401kMatch'
import RetirementInstitutionsCheck from './RetirementInstitutionsCheck'
import RothInvestmentCheck from './RothInvestmentCheck'
import { hasRothIraAnswer } from '@/utils/accountSetup'
import { asksAboutRothInvestments, rothInvestmentAnswer } from '@/utils/retirementInvestments'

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
      updateLabel: 'Update Roth IRA savings',
      Component: OtherRetirementAccountCheck,
      isAnswered: hasRothIraAnswer,
    },
    // hasEmployer401k is known from the Budget section's first question.
    // This one page covers current match, contribution, an eventual
    // match, and whether the plan supports Roth.
    ...(journeyData.hasEmployer401k === true
      ? [{
          name: '401(k) details',
          updateLabel: 'Update 401(k) details',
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
          updateLabel: 'Update account providers',
          Component: RetirementInstitutionsCheck,
          isAnswered: (d) => (d.hasEmployer401k !== true || !!d.retirement401kInstitution)
            && (d.contributesToOtherRetirementAccount !== true || !!d.rothIraInstitution),
          skippable: true,
          skipNote: 'You can update your providers later from Retirement.',
        }]
      : []),
    // Keep this last so the provider is known and earlier saved step indices stay valid.
    ...(asksAboutRothInvestments(journeyData)
      ? [{
          name: 'Roth IRA investments',
          updateLabel: 'Update Roth IRA investments',
          Component: RothInvestmentCheck,
          requiresAnswer: true,
          isAnswered: (data) => !!rothInvestmentAnswer(data),
          previouslyAnswered: (data) => !!rothInvestmentAnswer(data),
        }]
      : []),
  ],
}
