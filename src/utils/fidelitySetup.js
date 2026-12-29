import { getGoalAccountType } from '@/utils/accountSetup'
import { FIDELITY, hasFidelityEmergencyFund } from '@/components/journey/sections/EmergencyFund/accountTypes'

// Only the snapshot's affirmative guide choices create action plan tasks.
// Missing answers on older plans are not requests for help.
export function fidelityTasks(data) {
  const tasks = []
  const moving = data.hasEmergencyFund === true && data.moveToFidelity === true && !hasFidelityEmergencyFund(data)
  if ((data.hasEmergencyFund === false && data.emergencyAccountSetupDeferred === false) || moving) {
    tasks.push({ id: 'emergency', name: 'Emergency savings', moving })
  }
  const setup = data.goalAccountSetup
  if (setup?.status === 'pending') {
    const cash = getGoalAccountType(data.investingGoals?.[0], setup) === 'cash'
    const managed = !cash && data.investmentMethod === 'managed'
    tasks.push({ id: 'goal', name: cash ? 'Goal savings' : managed ? 'Fidelity Go' : 'Brokerage account', cash, managed })
  }
  if (data.contributesToOtherRetirementAccount === false && data.rothIraSetupDeferred === false) {
    tasks.push({ id: 'roth', name: 'Roth IRA' })
  }
  return tasks
}

export function deferFidelityAccount(data, task) {
  if (task.id === 'emergency') return task.moving ? { moveToFidelity: false } : { emergencyAccountSetupDeferred: true }
  if (task.id === 'roth') return { rothIraSetupDeferred: true }
  return { goalAccountSetup: { ...data.goalAccountSetup, status: 'later' } }
}

export function confirmedFidelityAccount(data, id) {
  const task = fidelityTasks(data).find(item => item.id === id)
  if (!task) return {}
  if (id === 'emergency') return {
    hasEmergencyFund: true, existingEmergencyFundInstitution: FIDELITY, existingEmergencyFundType: '',
    emergencyAccountSetupDeferred: false, moveToFidelity: null,
  }
  if (id === 'roth') return {
    contributesToOtherRetirementAccount: true, rothIraInstitution: 'Fidelity',
    rothIraSetupDeferred: false, otherRetirementAccountPercent: 0,
    rothIraPerPaycheckCents: null, willMaxRothIRA: false, rothInvestingReviewed: false,
  }
  return {
    goalAccountSetup: {
      ...data.goalAccountSetup, status: 'ready', provider: 'fidelity',
      location: task.cash ? 'fidelity-cash' : 'fidelity', type: task.cash ? 'cash' : 'brokerage',
    },
  }
}
