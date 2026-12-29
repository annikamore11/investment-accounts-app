import test from 'node:test'
import assert from 'node:assert/strict'
import { guideFunds, nasdaqSymbols, mutualFundSymbols, searchInvestments } from '@/utils/symbolDirectory'
import { validateHoldings } from '@/utils/retirementInvestments'

const directory = [
  'Nasdaq Traded|Symbol|Security Name|Listing Exchange|ETF|Test Issue',
  'Y|AAPB|Example AAPL ETF|Q|Y|N',
  'Y|AAPL|Apple Inc. - Common Stock|Q|N|N',
  'Y|XYZW|XYZ Warrants for common stock|N|N|N',
  'Y|VOO|Vanguard S&P 500 ETF|P|Y|N',
  'Y|ZZZ|Example Test Issue|P|Y|Y',
  'N|NO|Inactive security|Q|N|N',
  'File Creation Time: 1228202615:41|||||',
].join('\r\n')

test('Nasdaq directory rejects tests, inactive rows, HTML and incomplete downloads', () => {
  const items = nasdaqSymbols(directory)
  assert.deepEqual(items.map(item => item.type), ['ETF', 'Company stock', 'Other', 'ETF'])
  assert.deepEqual(nasdaqSymbols('<html>not found</html>'), [])
  assert.deepEqual(nasdaqSymbols(directory.split('File Creation')[0]), [])
  assert.ok(validateHoldings(items.map(item => ({ name: item.symbol, type: item.type }))).holdings)
})

test('search prioritizes exact symbols over other funds containing the ticker', () => {
  const items = [...guideFunds, ...nasdaqSymbols(directory)]
  assert.equal(searchInvestments(items, ' aapl ')[0].symbol, 'AAPL')
  assert.equal(searchInvestments(items, 'vanguard 500')[0].symbol, 'VOO')
  assert.equal(searchInvestments(items, 'spaxx')[0].type, 'Cash or money market')
  assert.equal(searchInvestments(items, 'FSKAX')[0].type, 'U.S. stock fund')
  assert.equal(searchInvestments(items, 'FTIHX')[0].type, 'International stock fund')
  assert.equal(searchInvestments(items, 'FXNAX')[0].type, 'Bond fund')
  assert.deepEqual(searchInvestments(items, ''), [])
})

test('SEC fund search handles quoted names, skips ambiguous tickers and leaves ETFs to Nasdaq', () => {
  const data = 'ID,Series Name,Class Ticker\n1,"Example, Inc. Fund",ABCDX\n2,Target Retirement 2055 Fund,VFFVX\n3,Money Market Fund,MMXXX\n4,Example,AAAA\n5,Other,XXXXX\n6,Duplicate,XXXXX'
  const items = mutualFundSymbols(data)
  assert.deepEqual(items.map(item => item.type), ['Mutual fund', 'Target-date fund', 'Cash or money market'])
  assert.equal(items[0].name, 'Example, Inc. Fund')
  assert.deepEqual(mutualFundSymbols('Access denied'), [])
})
