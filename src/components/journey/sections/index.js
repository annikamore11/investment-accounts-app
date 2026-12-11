import { budgetConfig } from './BudgetIncome'
import { emergencyFundConfig } from './EmergencyFund'
import { retirementConfig } from './Retirement'
import { investingConfig } from './Investing'

// Four sections, no Welcome pitch and no About You quiz. Each one is now
// its own onboarding, run from its own page in the app rather than from a
// separate 22-screen wizard up front — see utils/sectionFlow.js for the
// order they open in. These ids are also the topic-page ids (see
// TOPIC_LABELS in utils/flightPlan.js): a section and its page are the
// same place, in two states.
export const SECTION_CONFIGS = [
  budgetConfig,
  emergencyFundConfig,
  retirementConfig,
  investingConfig,
]

const SECTION_IDS = SECTION_CONFIGS.map(s => s.id)
const emptyPerSection = (value) => Object.fromEntries(SECTION_IDS.map(id => [id, value()]))

// Every field a step component writes via updateJourneyData. Persisted as-is
// to Convex / localStorage, so keys here are part of the saved-data contract.
export const INITIAL_JOURNEY_DATA = {
  // Budget & Income — work and age open the section, since they decide
  // which later questions get asked at all.
  employment: '',
  hasEmployer401k: null,
  age: '',
  // Asked in the Emergency Fund section, which is the only thing that
  // uses it.
  bankType: '',

  needsExpenseHelp: null,
  monthlyExpenses: '',
  expenseBreakdown: {},
  payFrequency: '',
  paycheckAmount: '',
  monthlyIncome: '',
  taxesWithheld: null,
  estimatedTaxPercentage: '',
  estimatedTaxDollarAmount: '',
  netIncomeSelfEmployed: '',
  // Only asked when taxesWithheld is true — that path only ever collects
  // take-home pay elsewhere on this step, but a 401(k)/Roth IRA
  // contribution % is set against gross, not take-home. Collected as a
  // real number (not estimated) via a salary-or-paycheck entry; the
  // self-employed path already has true gross in `monthlyIncome` itself.
  // See getGrossMonthlyIncome in budgetMath.js.
  grossMonthlyIncome: '',
  // Which unit the gross entry above was made in, and the raw amount in
  // that unit — purely for reconstructing the step's UI for a returning
  // user; grossMonthlyIncome is the field everything else reads.
  grossIncomeEntryMode: '',
  grossIncomeEntryAmount: '',
  // A bonus is a windfall, not steady pay — deliberately kept out of
  // monthlyIncome/the leftover calc (see getAnnualBonusMonthlyEquivalent in
  // budgetMath.js) and surfaced instead as its own Flight Plan action.
  hasBonusIncome: null,
  annualBonusAmount: '',
  hasDebt: null,
  debts: [], // [{ name, balance, apr, minPayment }]

  // Emergency Fund — goal and current-savings are collected once, up front,
  // for everyone (before we even know hasEmergencyFund), so both the
  // "already have one" and "building one" branches can show progress
  // against the same real goal instead of asking for an amount twice.
  hasEmergencyFund: null,
  moveToFidelity: null,
  emergencyFundGoal: '',
  emergencyFundCurrentAmount: '',
  emergencyFundAccountType: '',
  emergencyFundInstitution: '',
  existingEmergencyFundInstitution: '',
  existingEmergencyFundType: '',

  // Retirement
  companyMatch: '',
  userContribution: '',
  // Asked for everyone, 401(k) or not — the 15% savings goal is computed
  // across all retirement accounts combined, not the 401(k) alone.
  contributesToOtherRetirementAccount: null,
  otherRetirementAccountPercent: '',
  // Only meaningful when contributesToOtherRetirementAccount is true —
  // self-reported rather than computed from income, since that's more
  // reliable than approximating gross salary from take-home pay.
  willMaxRothIRA: null,
  // Only relevant while there's no current match (companyMatch === 0) —
  // see Retirement/index.jsx getSteps.
  matchAfterTenure: null,
  // Asked for everyone with a 401(k) — feeds the combined-savings
  // recommendation in retirementMath.js's getAdditionalSavingsItem.
  canContributeRothIn401k: null,
  // Only asked when the plan supports Roth AND they're already
  // contributing — canContributeRothIn401k alone only says the plan
  // *supports* Roth, not that their actual contribution is currently
  // Roth-designated. Distinguishing the two is what lets the "Set Up Roth
  // 401(k)" guide and recommendation copy skip telling someone to do
  // something they've already told us they're doing.
  contributingRothIn401k: null,
  // Asked right after the plan (see RetirementInstitutionsCheck.jsx) so we
  // know where each account actually lives — free text, matched by
  // substring like emergencyFundInstitution, not a fixed list.
  retirement401kInstitution: '',
  rothIraInstitution: '',
  // Only ever set when the Roth IRA isn't already at Fidelity but the
  // emergency fund is — offering to consolidate only when it's a real,
  // relevant option. null everywhere else, not false, so "never asked"
  // stays distinguishable from "asked and said no."
  moveRothIraToFidelity: null,

  // Non-Retirement Investing
  investingGoals: [],
  // A numeric default here would make this look "answered" before the user
  // ever touches the slider (see hasAnswers in utils/guestJourney.js); the
  // step itself still defaults the slider's position to 5.
  riskTolerance: '',
  investmentMethod: null,

  // Progress tracking
  lastStepInSection: emptyPerSection(() => 0),
  sectionCompletion: emptyPerSection(() => false),
  completedSteps: emptyPerSection(() => []),
  // Steps that were completed, then had their answers invalidated by a
  // change somewhere earlier (e.g. Income after an employment switch) —
  // distinct from a step that was simply never visited, so the sidebar can
  // flag it as needing attention rather than just "not done yet". Cleared
  // automatically once the step is completed again (see nextStep in
  // JourneyFlow.jsx).
  staleSteps: emptyPerSection(() => []),
  // Steps someone chose to pass on with "I don't know yet" — a question
  // we still want an answer to, but never a reason to hold up the rest of
  // the product. A section finishes with skipped steps in it; it just
  // isn't *complete*, and anything computed from the hole is an estimate.
  // See utils/sectionFlow.js.
  skippedSteps: emptyPerSection(() => []),
  // Flight Plan tier ids (see flightPlan.js) that have already gotten their
  // one-time "tier complete" celebration on the dashboard, so finishing one
  // doesn't re-celebrate it on every later visit.
  celebratedTierIds: [],
}

// Each section's getSteps(journeyData) returns [{ name, Component }] so the
// sidebar labels and the rendered steps always come from the same list.
export const getSectionSteps = (section, journeyData) => section.getSteps(journeyData)

// Shared by the sidebar and the overall progress tracker. Steps can
// disappear when earlier answers change (e.g. employment), so completed
// indices beyond the current step count are ignored rather than counted.
export const getSectionCompletion = (section, journeyData) => {
  const steps = getSectionSteps(section, journeyData)
  const completedSteps = (journeyData.completedSteps?.[section.id] || [])
    .filter(i => i < steps.length)
  const staleSteps = (journeyData.staleSteps?.[section.id] || [])
    .filter(i => i < steps.length)
  return {
    steps,
    completedSteps,
    staleSteps,
    isFullyCompleted: steps.length > 0 && completedSteps.length === steps.length,
  }
}
