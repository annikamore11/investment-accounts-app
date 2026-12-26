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
    tip: 'Regular savings keeps cash separate, but a low rate can cost you interest every year. Check the annual percentage yield (APY) on your statement.',
  },
  {
    value: 'high-yield-savings', label: 'High-yield savings',
    tip: 'You may already have a competitive rate. Check your annual percentage yield (APY) and how quickly you can transfer money to checking.',
  },
  {
    value: 'money-market-deposit', label: 'Money market deposit account',
    tip: 'This is a bank or credit union deposit. Check its interest rate, minimum balance and withdrawal rules.',
  },
  {
    value: 'money-market', label: 'Fidelity SPAXX',
    tip: 'Fidelity’s SPAXX money market fund can earn more than a typical checking or savings account. Transfers back to your bank usually take 1–3 business days.',
    institution: FIDELITY,
  },
  {
    value: 'fidelity-sweep', label: 'Fidelity FDIC deposit sweep',
    tip: 'Fidelity places this cash at participating banks. Check your rate and any other deposits at those banks when reviewing insurance limits.',
    institution: FIDELITY,
  },
  {
    value: 'money-market-other', label: 'Other money market fund',
    tip: 'Check the fund’s current yield and how quickly you can withdraw cash. The yield can change, and the fund has no deposit insurance.',
  },
  {
    value: 'other', label: 'Other or not sure',
    tip: 'Check your statement for the account name, what it earns and when you can withdraw your money.',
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
        ? previous.hasEmergencyFund === false && previous.emergencyAccountSetupDeferred === true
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
