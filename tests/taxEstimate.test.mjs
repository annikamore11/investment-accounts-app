// The estimator decides what number the whole product shows someone about
// their own pay, so these lock down the behaviour that is easy to break
// silently: the effective-vs-marginal choice, the pre-tax/post-tax
// asymmetry, the FICA edges, and the inverse actually inverting.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  estimateAnnualTax,
  estimateNetMonthly,
  estimateGrossMonthly,
  getStateRate,
  isNoIncomeTaxState,
  STATE_OPTIONS,
} from '@/utils/taxEstimate'

const STANDARD_DEDUCTION = 16100
const BRACKETS = [
  [12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24],
  [256225, 0.32], [640600, 0.35], [Infinity, 0.37],
]

// An independent restatement of the published 2026 rules, so the test
// fails if the constants drift rather than agreeing with whatever the
// module happens to say.
const federalOn = (gross) => {
  let taxable = Math.max(0, gross - STANDARD_DEDUCTION)
  let tax = 0
  let floor = 0
  for (const [upTo, rate] of BRACKETS) {
    if (taxable <= floor) break
    tax += (Math.min(taxable, upTo) - floor) * rate
    floor = upTo
  }
  return tax
}
const ficaOn = (gross, selfEmployed = false) =>
  (Math.min(gross, 184500) * 0.062 + gross * 0.0145) * (selfEmployed ? 2 : 1)
  + Math.max(0, gross - 200000) * 0.009

test('federal tax fills the low brackets first, not the top one', () => {
  // $73,020/yr sits in the 22% bracket but should pay far less than 22%.
  const gross = 73020
  const federal = federalOn(gross)
  assert.ok(federal / gross < 0.13, `effective federal was ${(federal / gross * 100).toFixed(1)}%`)
  // No state, no deductions: everything the module takes off is federal + FICA.
  assert.equal(
    Math.round(estimateAnnualTax(gross, { stateCode: 'TX' })),
    Math.round(federal + ficaOn(gross)),
  )
})

test('income below the standard deduction owes no federal tax, but still owes FICA', () => {
  const gross = 15000
  assert.equal(federalOn(gross), 0)
  assert.equal(Math.round(estimateAnnualTax(gross, { stateCode: 'TX' })), Math.round(ficaOn(gross)))
})

test('Social Security stops at the wage base; Medicare does not', () => {
  const below = estimateAnnualTax(184500, { stateCode: 'TX' })
  const above = estimateAnnualTax(185500, { stateCode: 'TX' })
  const extra = above - below
  // The extra $1,000 is taxed for Medicare (1.45%) and federal (32% band
  // at this income), but NOT for Social Security (6.2%).
  assert.ok(extra < 1000 * (0.32 + 0.0145 + 0.062), 'social security was still being charged above the wage base')
  assert.ok(extra > 1000 * 0.0145, 'medicare stopped too')
})

test('the additional Medicare surcharge starts at $200k and is not doubled for the self-employed', () => {
  const employee = ficaOn(250000)
  const selfEmployed = ficaOn(250000, true)
  const surcharge = Math.max(0, 250000 - 200000) * 0.009
  // The surcharge appears once in each, so doubling the rest leaves it alone.
  assert.equal(Math.round(selfEmployed - surcharge), Math.round((employee - surcharge) * 2))
  assert.equal(
    Math.round(estimateAnnualTax(250000, { stateCode: 'TX', selfEmployed: true })),
    Math.round(federalOn(250000) + selfEmployed),
  )
})

test('self-employment roughly doubles the payroll-tax side', () => {
  const employee = estimateNetMonthly(6085, { stateCode: 'CA' })
  const own = estimateNetMonthly(6085, { stateCode: 'CA', selfEmployed: true })
  const difference = (employee - own) * 12
  // Each monthly figure is rounded to whole dollars, so a year of them can
  // sit up to ~$12 either side of the exact amount.
  assert.ok(Math.abs(difference - ficaOn(6085 * 12)) < 12, `difference was ${difference}`)
})

test('a traditional contribution costs less take-home than it puts in; a Roth costs exactly what it puts in', () => {
  const gross = 6085
  const contribution = Math.round(gross * 0.05)
  const plain = estimateNetMonthly(gross, { stateCode: 'CA' })
  const traditional = estimateNetMonthly(gross, { stateCode: 'CA', preTaxRate: 5 })
  const roth = estimateNetMonthly(gross, { stateCode: 'CA', postTaxRate: 5 })

  assert.equal(plain - roth, contribution, 'Roth should cost the full contribution')
  assert.ok(plain - traditional < contribution, 'traditional should cost less than it contributes')
  assert.ok(plain - traditional > contribution * 0.6, 'traditional relief looks implausibly large')
  // The gap is tax no longer withheld.
  assert.ok(roth < traditional, 'Roth take-home should be lower than traditional at the same rate')
})

test('payroll tax is still owed on a contribution, pre-tax or not', () => {
  // If a pre-tax contribution escaped FICA, 5% pre-tax would save
  // 5% * (fed + fica + state). It should only save 5% * (fed + state).
  const gross = 6085 * 12
  const plain = estimateAnnualTax(gross, { stateCode: 'CA' })
  const withPreTax = estimateAnnualTax(gross, { stateCode: 'CA', preTaxRate: 5 })
  const saved = plain - withPreTax
  assert.ok(saved < gross * 0.05 * (0.22 + 0.04 + 0.0765), 'contribution appears to escape FICA')
  assert.ok(saved > 0, 'pre-tax contribution saved no tax at all')
})

// The real guarantee the inverse can offer: the gross it returns nets
// exactly the figure it was handed. It cannot promise to return the
// original gross, because net is rounded to whole dollars and at high
// deduction rates one dollar of net spans many dollars of gross.
test('net -> gross returns a gross that nets exactly that amount', () => {
  const cases = [
    { stateCode: 'TX' },
    { stateCode: 'CA', preTaxRate: 5 },
    { stateCode: 'NY', preTaxRate: 10, postTaxRate: 3 },
    { stateCode: 'TX', selfEmployed: true },
    { stateCode: 'OR', preTaxRate: 20 },
    { preTaxRate: 50 },
    { stateCode: 'CA', postTaxRate: 40 },
  ]
  for (const gross of [2000, 4000, 6085, 12000, 25000]) {
    for (const options of cases) {
      const net = estimateNetMonthly(gross, options)
      const back = estimateGrossMonthly(net, options)
      assert.equal(
        estimateNetMonthly(back, options),
        net,
        `gross ${gross} ${JSON.stringify(options)}: net ${net} inverted to ${back}, which nets ${estimateNetMonthly(back, options)}`,
      )
      // And it is the SMALLEST such gross — no overshoot.
      assert.ok(
        estimateNetMonthly(back - 1, options) < net,
        `gross ${gross} ${JSON.stringify(options)}: ${back} overshoots; ${back - 1} also nets ${net}`,
      )
    }
  }
})

test('the inverse finds its own upper bound instead of returning a ceiling', () => {
  // A 90% deduction rate puts real gross far above the 3x the search starts
  // at. Before the bound was searched for, this returned 3x the net.
  const net = estimateNetMonthly(20000, { stateCode: 'CA', preTaxRate: 90 })
  const gross = estimateGrossMonthly(net, { stateCode: 'CA', preTaxRate: 90 })
  assert.ok(gross > net * 3, `inverse returned ${gross}, at or under its starting ceiling`)
  assert.equal(estimateNetMonthly(gross, { stateCode: 'CA', preTaxRate: 90 }), net)
  // Within rounding: at a 90% rate one dollar of net is ~$16 of gross.
  assert.ok(Math.abs(gross - 20000) <= 20, `inverse returned ${gross}, expected ~20000`)
})

test('deduction rates are clamped so the inverse always has something to solve for', () => {
  // 60 + 60 would otherwise take 120% of pay.
  const net = estimateNetMonthly(10000, { preTaxRate: 60, postTaxRate: 60 })
  assert.ok(net >= 0, 'net went negative')
  assert.equal(net, estimateNetMonthly(10000, { preTaxRate: 60, postTaxRate: 30 }))
})

test('nonsense input returns zero rather than NaN', () => {
  for (const bad of [0, -100, NaN, undefined, null, 'abc']) {
    assert.equal(estimateNetMonthly(bad, { stateCode: 'CA' }), 0, `net for ${String(bad)}`)
    assert.equal(estimateGrossMonthly(bad, { stateCode: 'CA' }), 0, `gross for ${String(bad)}`)
    assert.equal(estimateAnnualTax(bad, { stateCode: 'CA' }), 0, `tax for ${String(bad)}`)
  }
  // A rate that isn't a number is treated as no deduction, not as NaN.
  assert.equal(
    estimateNetMonthly(6085, { stateCode: 'CA', preTaxRate: 'abc' }),
    estimateNetMonthly(6085, { stateCode: 'CA' }),
  )
})

test('state rates: every option has a rate, unknown states fall back, no-tax states are flagged', () => {
  assert.equal(STATE_OPTIONS.length, 51, 'expected 50 states plus DC')
  for (const { code } of STATE_OPTIONS) {
    assert.equal(typeof getStateRate(code), 'number', `${code} has no rate`)
    assert.ok(getStateRate(code) >= 0 && getStateRate(code) < 15, `${code} rate out of range`)
  }
  assert.equal(getStateRate('ZZ'), 4.0, 'unknown state should fall back to the middle')
  assert.equal(getStateRate(undefined), 4.0, 'no state should fall back to the middle')
  assert.ok(isNoIncomeTaxState('TX'))
  assert.ok(!isNoIncomeTaxState('CA'))
  // Not knowing the state is not the same as living somewhere with no tax.
  assert.ok(!isNoIncomeTaxState(undefined))
  assert.ok(!isNoIncomeTaxState(''))
})

test('a no-tax state really takes nothing', () => {
  const taxed = estimateAnnualTax(73020, { stateCode: 'CA' })
  const untaxed = estimateAnnualTax(73020, { stateCode: 'TX' })
  assert.ok(taxed > untaxed)
  assert.equal(Math.round(untaxed), Math.round(federalOn(73020) + ficaOn(73020)))
})
