import OtherRetirementAccountCheck from './OtherRetirementAccountCheck'
import RetirementSavings from './RetirementSavings'
import Has401kMatch from './Has401kMatch'
import RothInvestmentCheck from './RothInvestmentCheck'
import { hasRothIraAnswer } from '@/utils/accountSetup'
import { asksAboutRothInvestments, rothInvestmentAnswer } from '@/utils/retirementInvestments'

export const retirementConfig = {
  id: 'retirement',
  title: 'Retirement',
  multipleSteps: true,

  getSteps: (journeyData) => [
    // Index 0 previously recorded both the optional balance and the Roth IRA.
    // Reserve a new index for the balance so existing answers keep their IDs.
    {
      name: 'Retirement savings',
      progressIndex: 4,
      updateLabel: 'Update retirement balance',
      Component: RetirementSavings,
      isAnswered: d => d.retirementBalanceCents != null || hasRothIraAnswer(d),
      previouslyAnswered: d => d.completedSteps?.retirement?.includes(0) && hasRothIraAnswer(d),
    },
    {
      name: 'Other retirement savings',
      progressIndex: 0,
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
          progressIndex: 1,
          updateLabel: 'Update 401(k) details',
          Component: Has401kMatch,
          isAnswered: (d) => d.userContribution !== '' && d.userContribution !== undefined,
          skippable: true,
          skipNote: 'Match terms live in your plan documents or benefits portal. Skip for now and we\u2019ll keep \u201cclaim your match\u201d on your path as a reminder to come back to it.',
        }]
      : []),
    // Keep this last so the provider is known and earlier saved step indices stay valid.
    ...(asksAboutRothInvestments(journeyData)
      ? [{
          name: 'Roth IRA investments',
          progressIndex: journeyData.hasEmployer401k ? 2 : 1,
          updateLabel: 'Update Roth IRA investments',
          Component: RothInvestmentCheck,
          requiresAnswer: true,
          isAnswered: (data) => !!rothInvestmentAnswer(data),
          previouslyAnswered: (data) => !!rothInvestmentAnswer(data),
        }]
      : []),
  ],
}
