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

  budgetPattern: null,
  needsExpenseHelp: null,
  monthlyExpenses: '',
  expenseBreakdown: {},
  expenseCategoryLabels: {},
  payFrequency: '',
  // The two figures the rest of the app reads. Take-home drives the
  // budget (leftover, affordability); gross drives retirement, because a
  // 401(k) or Roth IRA contribution is a percent of gross. The Income
  // step asks for whichever one the person actually knows and estimates
  // the other (see utils/taxEstimate.js), so exactly one of these is
  // usually given and the other computed.
  grossMonthlyIncome: '',
  netMonthlyIncome: '',
  // 'gross' | 'net' | null — which of the two above was computed rather
  // than given, so a page showing it can say so. Null once the person
  // has typed over it, at which point both are theirs.
  incomeEstimatedSide: null,
  // How the one real figure was entered, purely so a returning user sees
  // the step as they left it. 'salary' | 'paycheck' and 'gross' | 'net'.
  incomeEntryMode: '',
  incomeEntryBasis: '',
  incomeEntryAmount: '',
  incomeRetirementTreatment: null,
  unpaidLeave: null,
  // null until asked, [] when the answer is No.
  additionalIncome: null,
  occasionalExpenses: null,
  checkingCushionCents: 0,
  // Drives the state slice of the tax estimate. '' means they'd rather
  // not say, and a national-average rate is used instead.
  taxStateCode: '',
  // Still asked, but only when the figure given is gross: someone paying
  // their own tax owes both halves of FICA. Implied true when they give
  // a take-home figure, since something clearly took the tax out.
  taxesWithheld: null,
  // Superseded by the pair above. Kept so journeys saved before the
  // change still read correctly — see getMonthlyIncome's fallbacks.
  paycheckAmount: '',
  monthlyIncome: '',
  estimatedTaxPercentage: '',
  estimatedTaxDollarAmount: '',
  netIncomeSelfEmployed: '',
  grossIncomeEntryMode: '',
  grossIncomeEntryAmount: '',
  // Track irregular income separately from regular pay and retirement contributions.
  hasBonusIncome: null,
  annualBonusAmount: '',
  bonus401kMode: null,
  bonus401kPercent: null,
  hasDebt: null,
  debts: [], // [{ name, balance, apr, minPayment }]

  // The account answer determines whether the amount is a current balance
  // or money available to start a new emergency fund.
  hasEmergencyFund: null,
  moveToFidelity: null,
  emergencyFundGoal: '',
  emergencyFundCurrentAmount: '',
  emergencyFundAccountType: '',
  emergencyFundInstitution: '',
  existingEmergencyFundInstitution: '',
  existingEmergencyFundType: '',

  // Retirement
  retirementBalanceCents: null,
  rothIraStartingCents: null,
  rothIraPerPaycheckCents: null,
  rothIraCatchUp: false,
  rothIraWalkthroughComplete: null,
  rothInvestingReviewed: false,
  retirementInvestmentChecks: {},
  retirementHoldings: {},
  rothInvestmentAnswer: null,
  rothInvestmentPlan: null,
  companyMatch: '',
  annualMatchLimitCents: null,
  employerMatchTiers: [],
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
  // Provider names from the retirement dropdowns or earlier typed answers.
  retirement401kInstitution: '',
  rothIraInstitution: '',
  // Only ever set when the Roth IRA isn't already at Fidelity but the
  // emergency fund is — offering to consolidate only when it's a real,
  // relevant option. null everywhere else, not false, so "never asked"
  // stays distinguishable from "asked and said no."
  moveRothIraToFidelity: null,

  // Non-Retirement Investing
  investingGoals: [],
  goalAccountSetup: null,
  // A numeric default here would make this look "answered" before the user
  // ever touches the slider (see hasAnswers in utils/guestJourney.js); the
  // step itself still defaults the slider's position to 5.
  riskTolerance: '',
  investmentMethod: null,
  investingApproachReviewed: false,
  planFocus: null,
  paycheckPlan: null,

  // Progress tracking
  guidedPlan: null,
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
  // Set the first time Budget & Income is finished, so the "three
  // sections just opened" screen can't replay on a redo.
  keystoneUnlockSeen: false,
  // The income figures as they stood last time the person looked at them:
  // { net, gross, leftover, contributionPercent, isRoth }. Take-home is
  // worked out live now, so answering the 401(k) question in Retirement
  // can move a number on the Budget page — this is what lets that page
  // say what moved and why instead of changing silently. See
  // getIncomeChangeNotice in utils/budgetMath.js.
  budgetFiguresSeen: null,
  // Last distinct value per Home metric (monthly cents, savings dollars, rate in percent).
  previousMetrics: {},
}

// Each section's getSteps(journeyData) returns [{ name, Component }] so the
// sidebar labels and the rendered steps always come from the same list.
export const getSectionSteps = (section, journeyData) => section.getSteps(journeyData)
