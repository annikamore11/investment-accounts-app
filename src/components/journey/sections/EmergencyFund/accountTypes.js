// Where a user keeps (or plans to keep) their emergency fund. Values are
// persisted in journeyData, so don't rename them without a migration.
export const FIDELITY = 'Fidelity Investments'

// Older saved plans can contain typed provider names such as Fidelity Investments.
export const isFidelity = (institution) =>
  typeof institution === 'string' && institution.toLowerCase().includes('fidelity')

export const isVanguard = (institution) =>
  typeof institution === 'string' && institution.toLowerCase().includes('vanguard')

export const EMERGENCY_ACCOUNTS = [
  {
    value: 'checking', label: 'Checking account',
    tip: 'Checking makes bills easy to pay, but it often earns little or nothing. When emergency cash sits with spending money, it’s also easy to spend it by accident.',
  },
  {
    value: 'traditional', label: 'Regular savings',
    tip: 'Regular savings keeps emergency cash separate from everyday spending.',
  },
  {
    value: 'high-yield-savings', label: 'High-yield savings',
    tip: 'High-yield savings earns interest while keeping your emergency fund separate from everyday spending.',
  },
  {
    value: 'money-market-deposit', label: 'Money market deposit account',
    tip: 'This is a bank or credit union deposit. Minimum balances and withdrawal rules vary by account.',
  },
  {
    value: 'money-market', label: 'Fidelity SPAXX',
    tip: 'When SPAXX is your account’s core position, Fidelity automatically puts new cash deposits into SPAXX. You don’t need to place a buy order.',
    institution: FIDELITY,
  },
  {
    value: 'fidelity-sweep', label: 'Fidelity FDIC deposit sweep',
    tip: 'Fidelity places this cash at participating banks. Other deposits at those banks may count toward the same insurance limits.',
    institution: FIDELITY,
  },
  {
    value: 'money-market-other', label: 'Other money market fund',
    tip: 'A money market fund holds short-term investments and has no deposit insurance.',
  },
  {
    value: 'other', label: 'Other or not sure',
    tip: 'You can update the account type later.',
  },
]

export const emergencyAccount = (type) => EMERGENCY_ACCOUNTS.find(({ value }) => value === type)

// An intended move alone doesn't establish that the account is open.
export const hasFidelityEmergencyFund = (data) => data.hasEmergencyFund === true && isFidelity(
  data.existingEmergencyFundInstitution || emergencyAccount(data.existingEmergencyFundType)?.institution
)

// Older plans grouped high-yield deposits and money market funds together.
// Let the owner clarify the type without inferring a fund or insurance coverage.
export const emergencyAccountLabel = (type) => {
  if (type === 'high-yield-money-market') return 'High-yield or money market'
  if (type === 'bank') return 'Bank account'
  return emergencyAccount(type)?.label
}

export const offerFidelityMove = (type) => type === 'checking' || type === 'traditional'

export function emergencyAccountFields(previous, hasAccount, type, balance, wantsGuide) {
  const fields = { hasEmergencyFund: hasAccount, emergencyFundCurrentAmount: Number(balance) }
  if (!hasAccount) {
    return {
      ...fields,
      existingEmergencyFundType: '',
      existingEmergencyFundInstitution: '',
      moveToFidelity: null,
      emergencyAccountSetupDeferred: wantsGuide == null
        ? !(previous.hasEmergencyFund === false && previous.emergencyAccountSetupDeferred === false)
        : !wantsGuide,
    }
  }

  const unchanged = previous.hasEmergencyFund === true && previous.existingEmergencyFundType === type
  const provider = emergencyAccount(type)?.institution
  const previousChoice = unchanged ? previous.moveToFidelity ?? null : null
  return {
    ...fields,
    existingEmergencyFundType: type,
    existingEmergencyFundInstitution: provider || (unchanged ? previous.existingEmergencyFundInstitution || '' : ''),
    emergencyAccountSetupDeferred: false,
    moveToFidelity: offerFidelityMove(type) ? wantsGuide ?? previousChoice : null,
  }
}
