export const WORKPLACE_PROVIDERS = [
  'ADP', 'Alight', 'American Funds', 'Ascensus', 'Charles Schwab', 'Empower',
  'Fidelity', 'Guideline', 'Human Interest', 'John Hancock', 'Merrill', 'Nationwide',
  'Paychex', 'Principal', 'T. Rowe Price', 'TIAA', 'Transamerica', 'Vanguard', 'Voya',
]

export const ROTH_PROVIDERS = [
  'Acorns', 'Ally Invest', 'American Funds', 'Betterment', 'Charles Schwab',
  'E*TRADE', 'Edward Jones', 'Fidelity', 'Interactive Brokers', 'J.P. Morgan',
  'M1 Finance', 'Merrill', 'Morgan Stanley', 'Robinhood', 'SoFi', 'T. Rowe Price',
  'TIAA', 'Vanguard', 'Wealthfront', 'Wells Fargo',
]

export const UNKNOWN_PROVIDER = 'Not sure'

// Match older typed answers conservatively. Keep an unlisted name available
// in its original dropdown so reviewing an answer never discards it.
export function savedProvider(value, providers) {
  const name = value?.trim() || ''
  const key = name.toLowerCase()
  if (key === 'fidelity investments') return 'Fidelity'
  if (key === 'schwab') return 'Charles Schwab'
  return [...providers, 'Other', UNKNOWN_PROVIDER].find((item) => item.toLowerCase() === key) ?? name
}
