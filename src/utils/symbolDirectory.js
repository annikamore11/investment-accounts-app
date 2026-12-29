import { FUNDS } from '@/utils/fundCatalog'

// Open-end mutual funds aren't listed in nasdaqtraded.txt. Keep the funds
// from the existing guides available even if the directory is unavailable.
export const guideFunds = Object.values(FUNDS).map(fund => ({
  symbol: fund.name,
  name: fund.fullName,
  type: fund.type ?? (fund.riskLevel === 'money-market' ? 'Cash or money market'
    : fund.riskLevel === 'stocks' ? 'U.S. stock fund' : 'Balanced fund'),
}))

export function nasdaqSymbols(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/)
  const columns = header.split('|')
  const indices = ['Nasdaq Traded', 'Symbol', 'Security Name', 'ETF', 'Test Issue'].map(key => columns.indexOf(key))
  if (indices.includes(-1) || !lines.at(-1)?.startsWith('File Creation Time:')) return []
  const result = []
  for (const line of lines) {
    const cells = line.split('|')
    const [traded, symbol, name, etf, test] = indices.map(index => cells[index]?.trim())
    if (traded !== 'Y' || test !== 'N' || !symbol || !name) continue
    // Nasdaq marks ETFs but does not supply portfolio exposures. Avoid
    // guessing an asset class (or treating warrants and notes as stocks).
    const stock = /\b(common (stock|shares)|ordinary shares|american depositary (shares|receipts)|class [a-z] shares|preferred stock)\b/i.test(name)
      && !/\b(warrants?|units?|rights?|notes?|debentures?)\b/i.test(name)
    const type = etf === 'Y' ? 'ETF' : stock ? 'Company stock' : 'Other'
    result.push({ symbol, name, type })
  }
  return result
}

// Series and class names can contain commas and escaped quotes. The SEC
// report has one record per line. Skip malformed or ambiguous symbols.
export function mutualFundSymbols(csv) {
  const [header, ...rows] = csv.split(/\r?\n/)
  const columns = header.replace(/^\uFEFF/, '').split(',')
  const ticker = columns.indexOf('Class Ticker')
  const series = columns.indexOf('Series Name')
  if (ticker < 0 || series < 0) return []
  const funds = new Map()
  for (const row of rows) {
    const cells = row.match(/(?:^|,)(?:"(?:[^"]|"")*"|[^",]*)/g)
    if (cells?.length !== columns.length) continue
    const read = index => cells[index].replace(/^,/, '').replace(/^"|"$/g, '').replaceAll('""', '"').trim()
    const symbol = read(ticker)
    const name = read(series)
    if (!/^[A-Z]{4}X$/.test(symbol) || !name) continue
    if (funds.has(symbol) && funds.get(symbol)?.name !== name) {
      funds.set(symbol, null)
      continue
    }
    const type = /\bmoney (market|fund)|\bcash reserves\b/i.test(name) ? 'Cash or money market'
      : /\b(target (date|retirement)|freedom (index )?20\d\d)\b/i.test(name) ? 'Target-date fund'
        : 'Mutual fund'
    funds.set(symbol, { symbol, name, type })
  }
  return [...funds.values()].filter(Boolean)
}

export function searchInvestments(directory, query) {
  const term = query.trim().toUpperCase()
  if (!term) return []
  const terms = term.split(/\s+/)
  const exact = [], prefix = [], names = [], matches = []
  for (const item of directory) {
    if (item.symbol === term) exact.push(item)
    else if (item.symbol.startsWith(term)) prefix.push(item)
    else if (term.length >= 2) {
      const name = item.name.toUpperCase()
      if (name.startsWith(term)) names.push(item)
      else if (terms.every(word => name.includes(word))) matches.push(item)
    }
  }
  return [...exact, ...names, ...prefix, ...matches].slice(0, 8)
}
