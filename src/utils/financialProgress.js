import { getBudgetCashflow } from '@/utils/budgetMath'
import { getPlanStatus } from '@/utils/planStatus'
import { getGoalAccountType } from '@/utils/accountSetup'
import { nextInvestmentPreference } from '@/utils/goalAccount'
import { getPlannedRetirementContributions, isRothIRAMaxed, RETIREMENT_GOAL_PERCENT } from '@/utils/retirementMath'

const answered = (sections, sectionId, name) => {
  const section = sections.find(({ id }) => id === sectionId)
  if (!section) return false
  const index = section.steps.findIndex((step) => step.name === name)
  return section.answered.includes(index) && !section.stale.includes(index)
}

// The third rung of the ladder is "secure the guaranteed thing before you
// optimise anything". For somebody with a workplace plan that is the employer
// match — free money, the highest guaranteed return available. Somebody who
// pays their own taxes has no match to capture, and the rung was handing them
// a tick for it: `noWorkplacePlan` marked "Use your available employer match"
// as *reached* for anyone with `hasEmployer401k === false`, so a self-employed
// visitor was credited with a milestone they can never have, under a label
// describing something they do not have.
//
// What sits at that rung for them is holding back their own tax. It is the
// same kind of thing — not optional, and the most expensive thing to get
// wrong, because underfunding it means an April bill that empties the
// emergency fund two rungs below and an IRS underpayment penalty on top.
//
// It is one rung, not a ninth milestone: the ladder is a priority order, and
// bolting a tax milestone on for everybody would put it in front of employees
// whose tax is already withheld. Eight milestones either way, which is also
// what the landing page promises.
//
// Only the reported set-aside counts. A schedule doesn't establish payments.
const matchOrTaxCheckpoint = ({ journeyData, cashflow, known, completed, noWorkplacePlan, matchKnown }) => {
  if (cashflow?.taxesWithheld !== false) {
    return {
      label: 'Use your available employer match',
      reached: noWorkplacePlan || (matchKnown && completed('capture-401k-match')),
    }
  }

  const owed = Math.round((Number(cashflow.tax) || 0) * 100)
  const { current } = getPlanStatus(journeyData, cashflow)
  return {
    label: 'Set aside money for your own taxes',
    reached: known('budget', 'Income') && owed > 0 && current.tax >= owed,
  }
}

export function getFinancialProgress(journeyData, plan, sections, options = {}) {
  const completed = (id) => plan.tiers.some((tier) => tier.id === id && tier.complete)
  const known = (sectionId, name) => answered(sections, sectionId, name)
  // Derived here when the caller hasn't already worked them out, so this
  // stays callable with three arguments.
  const budgetSection = sections?.find(({ id }) => id === 'budget')
  const cashflow = options.cashflow ?? getBudgetCashflow(journeyData, budgetSection)
  const retirementKnown = options.retirementKnown ?? known('retirement', 'Other retirement savings')
  const budgetRecorded = known('budget', 'Income') && known('budget', 'Monthly spending')
  const debtKnown = known('budget', 'Debt')
  const savingsKnown = known('emergencyFund', 'Your goal') && known('emergencyFund', 'What you have now')
  const noWorkplacePlan = known('budget', 'Work and age') && journeyData.hasEmployer401k === false
  const matchKnown = noWorkplacePlan || known('retirement', '401(k) details')
  const iraKnown = known('retirement', 'Other retirement savings')
  const target = Number(journeyData.emergencyFundGoal)
  const goal = journeyData.investingGoals?.[0]
  const savingInCash = getGoalAccountType(goal, journeyData.goalAccountSetup) === 'cash'

  const contributions = retirementKnown && journeyData.actionProgress?.implementation
    ? getPlannedRetirementContributions(journeyData, cashflow, {}) : null
  const retirementReached = contributions ? contributions.currentRate >= RETIREMENT_GOAL_PERCENT
    : completed('boost-retirement-to-15')

  // Keep the same checkpoints as circumstances change. Clearing the last
  // debt or working without an employer plan still satisfies its checkpoint.
  const checkpoints = [
    { label: 'Record your pay and spending', reached: budgetRecorded },
    { label: 'Build a starter cash cushion', reached: savingsKnown && completed('starter-cushion') },
    matchOrTaxCheckpoint({ journeyData, cashflow, known, completed, noWorkplacePlan, matchKnown }),
    {
      label: 'Clear high-interest debt',
      reached: debtKnown && (journeyData.hasDebt === false || completed('pay-down-high-interest-debt')),
    },
    {
      label: 'Reach your emergency savings goal',
      reached: savingsKnown && target > 0 && journeyData.hasEmergencyFund === true && Number(journeyData.emergencyFundCurrentAmount) >= target,
    },
    { label: 'Reach your Roth IRA contribution goal', reached: iraKnown && isRothIRAMaxed(journeyData) },
    {
      label: 'Reach the plan’s retirement savings target',
      reached: matchKnown && iraKnown && retirementReached,
    },
    {
      label: 'Plan how to save for a goal outside retirement',
      reached: known('investing', 'Your goal') && Boolean(goal?.name?.trim()) && Number(goal?.amount) > 0
        && (savingInCash || (!nextInvestmentPreference(journeyData) && completed('invest-beyond-retirement'))),
    },
  ]

  const reached = checkpoints.filter((checkpoint) => checkpoint.reached).length
  return { score: Math.round(100 * reached / checkpoints.length), checkpoints, reached }
}
