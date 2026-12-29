import test from 'node:test'
import assert from 'node:assert/strict'
import { savingsExamples, craneQuote, fidelityQuote, cashManagementSweep, sweepApy, annualEarningsCents, spaxxYear } from '@/utils/savingsRates'

const now = Date.parse('2026-12-28T18:00:00Z')
const offer = {
  institution: 'Example Bank', product: 'Savings', sourceUrl: 'https://example.org/savings', family: 'savings',
  currency: 'USD', rate: '3.61', recorded: '2026-12-28', basis: 'APY', quoteKind: 'complete',
  restricted: false, status: 'ok', listingStatus: 'active', conditions: { minimumDeposit: 50 },
}

test('bank examples are recent, sourced, uniform APYs with unique institutions', () => {
  const bad = [
    { rate: null }, { quoteKind: 'bonus' }, { restricted: true }, { maxBalance: 500 },
    { status: 'review' }, { recorded: '2026-12-12' }, { recorded: '2027-01-01' }, { basis: 'APR' },
    { conditions: { memberAdvantage: true } }, { sourceUrl: 'javascript:void(0)' }, { variant: 'First $100' },
  ].map((change, i) => ({ ...offer, institution: String(i), ...change }))
  const result = savingsExamples({ market: 'US', family: 'savings', offers: [...bad, offer, offer] }, now)
  assert.deepEqual(result, [{ bank: offer.institution, product: 'Savings', apy: 3.61, minimum: 50, date: '2026-12-28', url: offer.sourceUrl }])
  assert.deepEqual(savingsExamples({ offers: [offer] }, now), [])
})

test('outside options show only the highest eligible APY at each of the top three banks', () => {
  const offers = [
    { institution: 'A', rate: '2.4' }, { institution: 'B', rate: '4' },
    { institution: 'C', rate: '3.5' }, { institution: 'D', rate: '3.9' },
    { institution: 'A', rate: '4.1' }, { institution: 'E', rate: '6.5', maxBalance: 500 },
  ].map(item => ({ ...offer, ...item }))
  const banks = savingsExamples({ market: 'US', family: 'savings', offers }, now)
  assert.deepEqual(banks.map(bank => [bank.bank, bank.apy]), [['A', 4.1], ['B', 4], ['D', 3.9]])
})

test('Crane never substitutes the header index, effective yield or a blank gated quote for SPAXX', () => {
  const html = '<span>4.10%</span><h2>Fund Detail: Fidelity Government Money Market<span class="fund_detail_date">(as of Dec 27, 2026)</span></h2><td>7-Day Effective</td><td>3.94</td><td class="field_name">7-Day Yield</td><td>&nbsp;</td>'
  assert.equal(craneQuote(html, now), null)
  const quote = craneQuote(html.replace('&nbsp;', ' 3.77% '), now)
  assert.equal(quote.source, 'Crane Data')
  assert.equal(quote.date, '2026-12-27')
  assert.equal(quote.yield, 3.77)
  assert.equal(craneQuote(html.replace('&nbsp;', '3.77'), now + 10 * 86400000), null)
})

test('issuer fallback matches a dated 7-day yield specifically for SPAXX', () => {
  const html = '4.00% sample. Earn 3.62% on cash (7-day yield for&nbsp;<a>SPAXX</a>, as of Dec-24-2026; yield may vary)'
  assert.equal(fidelityQuote(html, now).yield, 3.62)
  assert.equal(fidelityQuote(html, now).source, 'Fidelity')
  assert.equal(fidelityQuote(html.replace('SPAXX', 'OTHER'), now), null)
  assert.equal(fidelityQuote(html.replace('2026', '2024'), now), null)
  assert.equal(fidelityQuote('no quote', now), null)
})

const lower = { tier: 1, balanceRange: '$0.00 - $99,999.99', effectiveDate: '2026-12-24', interestRate: 2.07, yieldRate: 2.09 }
const upper = { ...lower, tier: 2, balanceRange: '$100,000.00 - AND ABOVE' }
const sweepData = fdicTiers => ({ coreCashRates: {
  fdicTiers, mmTiers: [{ yieldRate: 3.86, symbol: 'SPAXX' }], fcashTiers: [{ yieldRate: 1.50 }],
} })

test('Cash Management uses FDIC APY, not nominal interest, FCASH or fund yields', () => {
  const data = sweepData([upper, lower])
  const quote = cashManagementSweep(data, now)
  assert.deepEqual(quote, { apy: 2.09, upperApy: 2.09, date: '2026-12-24' })
  assert.equal(sweepApy(quote, null), 2.09)
  assert.equal(cashManagementSweep(data, Date.parse('2026-12-23')), null)
  assert.equal(cashManagementSweep(data, Date.parse('2027-01-01')), null)
})

test('different sweep APYs use the saved dollar balance at the exact tier boundary', () => {
  const quote = cashManagementSweep(sweepData([lower, { ...upper, yieldRate: 2.25 }]), now)
  assert.equal(sweepApy(quote, 9999999), 2.09)
  assert.equal(sweepApy(quote, 10000000), 2.25)
  assert.equal(sweepApy(quote, null), null)
})

test('unverified or changed sweep tiers do not produce an earnings quote', () => {
  for (const tiers of [undefined, [], [lower], [lower, upper, upper], [upper, upper],
    [lower, { ...upper, balanceRange: '$200,000 and above' }],
    [lower, { ...upper, effectiveDate: '2026-12-23' }], [lower, { ...upper, yieldRate: null }]]) {
    assert.equal(cashManagementSweep(sweepData(tiers), now), null)
  }
})

test('one-year cash illustration uses the saved balance in cents and a percentage', () => {
  assert.equal(annualEarningsCents(230000, 3.79), 8717)
  assert.equal(annualEarningsCents(230000, 2.09), 4807)
  assert.equal(annualEarningsCents(120123, 3.79), 4553)
  assert.equal(annualEarningsCents(0, 3.79), null)
  assert.equal(annualEarningsCents(null, 3.79), null)
  assert.equal(annualEarningsCents(230000, undefined), null)
  assert.equal(annualEarningsCents(230000, 0), 0)
})

test('SPAXX separates 12 monthly deposits from earnings and reinvests dividends', () => {
  assert.deepEqual(spaxxYear(230000, 10000, 3.79), {
    deposits: 120000, depositEarnings: 2107, earnings: 10977, endingBalance: 360977,
  })
  assert.equal(spaxxYear(230000, 0, 3.79).earnings, 8870)
  assert.deepEqual(spaxxYear(0, 10000, 3.79), {
    deposits: 120000, depositEarnings: 2107, earnings: 2107, endingBalance: 122107,
  })
})

test('SPAXX counts deposits at zero yield and skips incomplete projections', () => {
  assert.deepEqual(spaxxYear(45000, 10025, 0), {
    deposits: 120300, depositEarnings: 0, earnings: 0, endingBalance: 165300,
  })
  assert.equal(spaxxYear(null, 10000, 3.79), null)
  assert.equal(spaxxYear(10000, -1, 3.79), null)
  assert.equal(spaxxYear(10000, 10000, undefined), null)
  assert.equal(spaxxYear(0, 0, 3.79), null)
})
