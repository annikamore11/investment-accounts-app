// Where a user keeps (or plans to keep) their emergency fund. Values are
// persisted in journeyData, so don't rename them without a migration.
export const FIDELITY = 'Fidelity Investments'

// Institutions are free text everywhere in this app, not a fixed list, so
// substring matching is the only way to tell. Shared here so each place
// that cares (EmergencyFundSummary, RetirementInstitutionsCheck,
// flightPlan) checks the same way.
export const isFidelity = (institution) =>
  typeof institution === 'string' && institution.toLowerCase().includes('fidelity')

export const isVanguard = (institution) =>
  typeof institution === 'string' && institution.toLowerCase().includes('vanguard')

export const ACCOUNT_TYPES = [
  { value: 'money-market', label: 'Money Market Fund (SPAXX)' },
  { value: 'money-market-other', label: 'Money Market Fund (Other)' },
  { value: 'high-yield-savings', label: 'High-Yield Savings Account' },
  { value: 'bank', label: 'Traditional Bank Account' },
  { value: 'other', label: 'Other' },
]

// Options offered when someone tells us about a fund they already have.
// Money market and high-yield savings are collapsed into one option here
// (unlike ACCOUNT_TYPES below, which distinguishes them for someone setting
// up a NEW account) — for someone reporting what they already have, the
// distinction isn't worth an extra decision; both earn a real rate and get
// the same guidance either way.
export const EXISTING_ACCOUNT_TYPES = [
  { value: 'high-yield-money-market', label: 'High Yield / Money Market' },
  { value: 'traditional', label: 'Traditional Savings' },
  { value: 'checking', label: 'Checking Account' },
  { value: 'other', label: 'Other' },
]

export const accountTypeLabel = (value) =>
  [...ACCOUNT_TYPES, ...EXISTING_ACCOUNT_TYPES].find(t => t.value === value)?.label || value
