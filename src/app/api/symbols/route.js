import { mutualFundSymbols, nasdaqSymbols } from '@/utils/symbolDirectory'

const url = 'https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt'
// The SEC's annual report exceeds the Next.js fetch cache limit. Keep
// only the parsed symbol list per server instance, never a failed response.
const fundUrl = 'https://www.sec.gov/files/investment/data/other/investment-company-series-class-information/investment-company-series-class-2026.csv'
let funds
async function fundDirectory() {
  if (!funds) {
    funds = fetch(fundUrl, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
      .then(async response => response.ok ? mutualFundSymbols(await response.text()) : [])
      .catch(() => [])
  }
  const result = await funds
  if (!result.length) funds = null
  return result
}

// Load once for local search. No holding names, balances or queries leave
// the browser for this lookup.
export async function GET(request) {
  try {
    let symbols
    if (new URL(request.url).searchParams.get('group') === 'funds') {
      symbols = await fundDirectory()
    } else {
      const response = await fetch(url, { next: { revalidate: 43200 }, signal: AbortSignal.timeout(10000) })
      if (response.ok) symbols = nasdaqSymbols(await response.text())
    }
    if (symbols?.length) return Response.json(symbols, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=43200' } })
  } catch {
    // The manual entry form and built-in funds work independently.
  }
  return Response.json([], { status: 503, headers: { 'Cache-Control': 'no-store' } })
}
