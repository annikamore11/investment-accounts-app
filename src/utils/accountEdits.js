import { emergencyAccount, emergencyAccountFields } from '@/components/journey/sections/EmergencyFund/accountTypes'
import { getGoalAccountChoice, goalInvestmentFields } from '@/utils/goalAccount'
import { parseBalanceCents } from '@/utils/paycheckPlan'
import { currentRothChoices, retirementProvider, rothChoiceFields, rothLogFields, validateHoldings } from '@/utils/retirementInvestments'

// Some older answers used a free-text field. A provider name alone
// doesn't tell us which core position the person selected.
export function recordedEmergencyType(data) {
  const type = data.existingEmergencyFundType
  const namedSpaxx = /^\s*(?:fidelity\s+)?spaxx\s*$/i.test(data.existingEmergencyFundInstitution)
  return namedSpaxx && (!type || type === 'other' || type === 'high-yield-money-market')
    ? 'money-market' : type || ''
}

export function accountDraft(data, account) {
  if (account.id === 'emergency') {
    const type = recordedEmergencyType(data)
    return {
      type, provider: emergencyAccount(type)?.institution || data.existingEmergencyFundInstitution || '',
      balance: String(data.emergencyFundCurrentAmount ?? ''),
    }
  }
  const goal = account.id === 'goal'
  const planned = goal ? !!account.holdings.length && data.goalAccountSetup.investments?.status !== 'invested'
    : account.id === 'roth' && currentRothChoices(data).length > 0
  return {
    ...(goal ? { location: data.goalAccountSetup.location || '' } : { provider: retirementProvider(data, account.id) }),
    holdings: account.holdings, planned,
  }
}

export const goalBrokerage = location => ['brokerage', 'fidelity'].includes(location)

function goalFields(data, draft, holdings) {
  const location = draft.location
  const setup = getGoalAccountChoice(data, { hasAccount: true, location, moveToFidelity: false })
  if (!setup) return null
  const fields = { goalAccountSetup: setup, investingApproachReviewed: false }
  if (!goalBrokerage(location)) return fields
  const [goal, ...rest] = data.investingGoals ?? []
  if (goal?.approach === 'cash') fields.investingGoals = [{ ...goal, approach: 'brokerage' }, ...rest]
  if (draft.planned && holdings.length) {
    fields.goalAccountSetup = { ...setup, investments: { ...setup.investments, status: setup.investments?.status || 'not-yet', choices: holdings } }
  } else if (holdings.length) {
    Object.assign(fields, goalInvestmentFields({ ...data, goalAccountSetup: setup }, 'invested', holdings))
  } else {
    fields.goalAccountSetup = { ...setup, investments: { status: 'not-yet' } }
  }
  return fields
}

function retirementFields(data, account, draft, holdings) {
  const id = account.id
  const provider = draft.provider.trim()
  const changed = provider !== retirementProvider(data, id)
  const fields = {}
  if (changed) {
    fields[id === 'roth' ? 'rothIraInstitution' : 'retirement401kInstitution'] = provider
    fields.retirementInvestmentChecks = { ...data.retirementInvestmentChecks, [id]: null }
  }
  if (id === 'workplace') {
    if (holdings.length || account.holdings.length) {
      fields.retirementHoldings = { ...data.retirementHoldings, workplace: { provider, holdings } }
    }
  } else {
    fields.rothInvestingReviewed = false
    if (changed) fields.moveRothIraToFidelity = null
    if (draft.planned) {
      Object.assign(fields, holdings.length ? rothChoiceFields(data, provider, holdings, false) : { rothInvestmentPlan: null })
    } else if (holdings.length) {
      Object.assign(fields, rothLogFields(data, provider, 'invested', holdings))
    } else if (changed || account.holdings.length) {
      if (account.holdings.length) fields.retirementHoldings = { ...data.retirementHoldings, roth: { provider, holdings } }
      fields.rothInvestmentAnswer = { provider, status: 'unsure' }
    }
  }
  return fields
}

// Build a single save. Editing the log never confirms an investment review,
// changes a transfer amount or marks a planned purchase as executed.
export function accountEdit(data, account, draft) {
  const id = account.id
  if (id === 'emergency') {
    const cents = parseBalanceCents(draft.balance)
    if (cents == null) return { error: 'Enter a balance of $0 or more, with up to two decimal places.' }
    const type = draft.type
    if (!type) return { error: 'Choose an account type.' }
    const fields = emergencyAccountFields(data, true, type, cents / 100)
    fields.existingEmergencyFundInstitution = emergencyAccount(type)?.institution || draft.provider.trim()
    return { fields }
  }

  const cash = id === 'goal' && !goalBrokerage(draft.location)
  const { error, holdings, total } = validateHoldings(cash ? [] : draft.holdings)
  if (error) return { error }
  const fields = id === 'goal' ? goalFields(data, draft, holdings) : retirementFields(data, account, draft, holdings)
  if (!fields) return { error: 'Choose where you keep this money.' }
  return { fields, total }
}
