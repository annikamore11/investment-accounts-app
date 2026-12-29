import { fidelityTasks } from '@/utils/fidelitySetup'
import { asksAboutGoalInvestments, downPaymentReview } from '@/utils/goalAccount'
import { currentRothChoices, currentRothHoldings, investmentChecked, rothInvestmentAnswer } from '@/utils/retirementInvestments'
import { getAutomationSchedule } from '@/utils/paycheckPlan'
import { hasFidelityEmergencyFund, isFidelity } from '@/components/journey/sections/EmergencyFund/accountTypes'

// Match confirmations to what the person reviewed. A changed provider, fund
// mix or transfer amount should reopen only the affected decisions.
export function investmentAccounts(data) {
  const accounts = []
  const setup = data.goalAccountSetup
  const goal = data.investingGoals?.[0]
  const add = (id, label, identity, holdings = [], fidelity = false) => {
    const basis = JSON.stringify([identity, holdings.map(h => [h.type, h.name, h.percent])])
    const saved = data.actionProgress?.investments?.[id]
    accounts.push({ id, label, holdings, fidelity, basis, done: saved === basis, changed: !!saved && saved !== basis })
  }
  if (data.hasEmergencyFund) {
    add('emergency', 'Emergency savings', [data.existingEmergencyFundInstitution, data.existingEmergencyFundType], [], hasFidelityEmergencyFund(data))
  }
  if (data.contributesToOtherRetirementAccount) {
    const choices = currentRothChoices(data)
    const holdings = choices.length ? choices : rothInvestmentAnswer(data) === 'invested' ? currentRothHoldings(data) : []
    add('roth', 'Roth IRA', [data.rothIraInstitution, data.planFocus?.retirementAge], holdings, isFidelity(data.rothIraInstitution))
  }
  if (data.hasEmployer401k) {
    const saved = data.retirementHoldings?.workplace
    add('workplace', 'Workplace 401(k)', data.retirement401kInstitution,
      saved && saved.provider === (data.retirement401kInstitution || '') ? saved.holdings : [])
  }
  if (setup?.status === 'ready' || (setup?.status === 'later' && setup.moveToFidelity === false)) {
    const investing = asksAboutGoalInvestments(data)
    const record = setup.investments
    const holdings = investing ? record?.status === 'invested' ? record.holdings : record?.choices : []
    add('goal', goal?.name || 'Goal savings', [goal?.name, goal?.timeframe, goal?.approach, setup.provider, setup.location,
      investing, data.investmentMethod, data.riskTolerance], holdings, setup.provider === 'fidelity')
  }
  return accounts
}

// The Roth step only reviews choices. Provider instructions and any
// purchase confirmations belong to the separate retirement guide.
export function investmentNextStep(data, account) {
  if (account.done || account.id === 'emergency' || account.id === 'roth') return null
  if (account.id === 'workplace') {
    return account.holdings.length || investmentChecked(data, 'workplace') ? null : 'Check your 401(k) elections'
  }
  const home = downPaymentReview(data)
  if (home) return home.answer ? null : 'Review down payment risk'
  if (!asksAboutGoalInvestments(data)) return null
  const status = data.goalAccountSetup.investments?.status
  if (status === 'invested') return null
  if (account.holdings.length) return 'Review your planned investments'
  return status === 'unsure' ? 'Check what you own' : 'Choose investments'
}

// Confirm the visible account without confirming trades or provider settings.
export function savedInvestmentReview(data, accountId) {
  const investments = { ...data.actionProgress?.investments }
  const account = investmentAccounts(data).find(item => item.id === accountId)
  if (account && !investmentNextStep(data, account)) investments[accountId] = account.basis
  return { ...data.actionProgress, investments }
}

export function investmentReviewFields(data, accountId, fields = {}) {
  const updated = { ...data, ...fields }
  const account = investmentAccounts(updated).find(item => item.id === accountId)
  const progress = data.actionProgress
  const goal = accountId === 'goal'
  return {
    ...fields,
    ...(goal && { investingApproachReviewed: true }),
    ...(goal && asksAboutGoalInvestments(updated) && updated.paycheckPlan && {
      paycheckPlan: { ...updated.paycheckPlan, goalDepositReviewed: true },
    }),
    actionProgress: {
      ...progress,
      investments: { ...progress?.investments, [accountId]: account.basis },
    },
  }
}

export function scheduleTasks(data, plan, accounts = investmentAccounts(data)) {
  if (!plan) return []
  const saved = data.actionProgress?.schedules ?? {}
  const labels = {
    emergency: 'Emergency savings', roth: 'Roth IRA', goal: data.investingGoals?.[0]?.name || 'Other goals',
    retirement: 'Extra retirement savings', tax: 'Tax set-aside', workplace: 'Workplace 401(k)',
  }
  const tasks = []
  for (const [id, label] of Object.entries(labels)) {
    const account = accounts.find(item => item.id === id)
    const payroll = id === 'workplace'
    const amount = payroll ? data.hasEmployer401k ? Number(data.userContribution) || 0 : 0 : plan.allocations[id] ?? 0
    // A previous recurring instruction can still run when a new plan says $0.
    if (!amount && !saved[id]?.amount) continue
    const amounts = payroll ? [] : getAutomationSchedule(amount, data.payFrequency, plan.firstShare)
    const basis = JSON.stringify([label, amount, data.payFrequency, amounts, account?.basis])
    const done = saved[id]?.basis === basis &&
      (id !== 'roth' || !account || saved[id]?.buy === data.retirementInvestmentChecks?.roth?.method)
    tasks.push({ id, label, account, amount, amounts, payroll, basis, done, previous: saved[id], changed: !!saved[id] && !done })
  }
  return tasks
}

export function getActionPlan(data, plan) {
  const pending = fidelityTasks(data)
  const accounts = investmentAccounts(data)
  const schedules = scheduleTasks(data, plan, accounts)
  const setupDone = pending.length === 0
  const reviewed = !!plan && setupDone && accounts.every(a => a.done)
  const completed = reviewed && schedules.every(task => task.done)
  const percent = items => items.length ? Math.round(100 * items.filter(i => i.done).length / items.length) : 0
  const names = pending.map(task => task.name)
  const steps = [
    { id: 'paycheck', label: 'Build your paycheck plan', done: !!plan, changed: !!data.paycheckPlan && !plan,
      detail: data.paycheckPlan && !plan ? 'Your numbers changed. Review the amounts before scheduling transfers.' : 'Decide how much to keep for bills and put toward each goal.' },
    { id: 'accounts', label: setupDone ? 'Accounts · You’re all set' : 'Set up your accounts', done: setupDone,
      detail: setupDone ? 'You have no account setup tasks left in your plan.' : 'Your Fidelity guide covers ' + names.join(' · ') + '.' },
    { id: 'investments', label: 'Review your savings and investments', done: reviewed, progress: percent(accounts),
      changed: accounts.some(a => a.changed), detail: 'Check each account and its holdings. Edit anything that’s changed, then choose Next.' },
    { id: 'automation', label: 'Automate your money', done: completed, progress: percent(schedules),
      changed: schedules.some(t => t.changed), detail: 'Set up transfers and purchases, or choose what to handle yourself.' },
  ]
  const current = steps.findIndex(step => !step.done)
  return { accounts, pending, schedules, completed, current, steps: steps.map((step, i) => ({
    ...step, progress: step.done ? 100 : i > current ? 0 : step.progress ?? 0,
  })) }
}
