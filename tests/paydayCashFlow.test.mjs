import assert from 'node:assert/strict'
import test from 'node:test'
import { cardBreakdown, checkInDraft, currentSpendingCheck, firstOpenCheckStep, localDay, needsCashFlowHelp, paydayCashFlow, paydayWindow, refillMonths, spendingSummary } from '@/utils/paydayCashFlow'

test('the window counts local calendar days up to the deposit, across month and clock changes', () => {
  assert.equal(localDay(new Date(2026, 11, 31, 23, 59)), '2026-12-31')
  assert.deepEqual(paydayWindow('2026-12-28', '2027-01-08', { food: 500, transportation: 100, rent: 1800 }),
    { days: 11, estimate: 217 })
  assert.deepEqual(paydayWindow('2026-03-07', '2026-03-09'), { days: 2, estimate: null })
  for (const day of ['', '2026-12-27', '2026-12-28']) {
    assert.equal(paydayWindow('2026-12-28', day), null)
  }
})

const today = '2026-12-28'
const payday = '2027-01-01'
const rent = { date: payday, amount: '1800' }
const card = { date: '2026-12-30', amount: '125.44' }
const laterCard = { date: '2027-01-03', amount: '450' }
const check = changes => paydayCashFlow({ payday, spending: '150', payments: [card, laterCard], ...changes }, today)

test('only count payments up to the deposit and include same-day rent unless pay is available first', () => {
  assert.deepEqual(check({}), { needed: 27544, remaining: null })
  assert.deepEqual(check({ payments: [rent, card, laterCard] }), { needed: 207544, remaining: null })
  assert.deepEqual(check({ payments: [{ ...rent, payFirst: true }, card] }), { needed: 27544, remaining: null })
  assert.equal(check({ payments: [rent, { ...rent, amount: '400', payFirst: true }] }).needed, 195000)
  assert.equal(check({ payday: '2027-01-04', payments: [{ ...rent, payFirst: true }, card, laterCard] }).needed, 252544)
  assert.equal(check({ payments: [{ date: today, amount: '5' }], spending: '0' }).needed, 500)
})

test('checking changes the projection, not the required amount', () => {
  const payments = [rent, card]
  assert.deepEqual(check({ payments, balance: '$2,000' }), { needed: 207544, remaining: -7544 })
  assert.deepEqual(check({ payments, balance: '2075.44' }), { needed: 207544, remaining: 0 })
  assert.deepEqual(check({ payments, balance: '2100' }), { needed: 207544, remaining: 2456 })
})

test('partial or invalid inputs do not produce a misleading zero', () => {
  assert.equal(paydayCashFlow({}, today), null)
  assert.equal(check({ payday: today }), null)
  assert.equal(check({ payments: [{ date: '', amount: '300' }] }), null)
  assert.equal(check({ payments: [{ date: '2026-12-26', amount: '300' }] }), null)
  assert.equal(check({ payments: [{ date: today, amount: '' }] }), null)
  assert.equal(check({ spending: '' }), null)
  assert.equal(check({ spending: '10.123' }), null)
  assert.equal(check({ balance: 'oops' }), null)
  assert.deepEqual(check({ payments: [], spending: '0', balance: '0' }), { needed: 0, remaining: 0 })
})

const full = { type: 'card', mode: 'full', reserve: '950' }
const carry = { type: 'card', mode: 'carry', reserve: '50', amount: '100', date: payday }
const example = {
  payday: '2027-01-07', balance: '2500', spending: '200', cushion: '100',
  payments: [full, { ...rent, amount: '1100' }], asOf: today,
}

test('guided check only advances through complete answers and allows skipping a cushion', () => {
  const first = draft => firstOpenCheckStep(draft, true, today)
  assert.equal(first(null), 'Payday')
  assert.equal(first({ payday }), 'Checking')
  assert.equal(firstOpenCheckStep({ payday }, false, today), 'Cards')
  assert.equal(first({ payday, balance: '0', noCards: true }), 'Essentials')
  assert.equal(first({ payday, balance: '0', noCards: true, spending: '0' }), 'Review')
  assert.equal(first({ ...example, payments: [full, { ...carry, reserve: '' }] }), 'Cards')
  assert.equal(first({ ...example, payments: [full, { ...rent, date: '' }] }), 'Bills')
  assert.equal(first({ ...example, cushion: '-10' }), 'Cushion')
  assert.equal(first({ ...example, cushion: '' }), 'Review')
})

test('moving payday later reopens payments that now need an amount', () => {
  const missing = { ...carry, date: '2027-01-03', amount: '' }
  const draft = { ...example, payday, payments: [missing] }
  assert.equal(firstOpenCheckStep(draft, true, today), 'Review')
  assert.equal(firstOpenCheckStep({ ...draft, payday: example.payday }, true, today), 'Cards')
})

test('reserve a full-pay card once across statement boundaries, alongside bills, essentials and cushion', () => {
  const expected = {
    checking: 250000, cardReserve: 95000, cardPayments: 0, bills: 110000, essentials: 20000, buffer: 10000,
    needed: 235000, remaining: 15000, daily: 1500, carrying: false, unpaid: 0,
  }
  assert.deepEqual(currentSpendingCheck(example, today), expected)
  for (const date of [today, payday, '2027-01-31']) {
    const payments = [{ ...full, date, amount: '400' }, example.payments[1]]
    assert.deepEqual(spendingSummary({ ...example, payments }, today), expected)
  }
})

test('a carried balance reserves uncovered purchases plus payments leaving before the deposit', () => {
  const summary = changes => spendingSummary({ ...example, payday, payments: [full, { ...carry, ...changes }] }, today)
  assert.equal(summary({}).cardReserve, 100000)
  assert.equal(summary({}).cardPayments, 10000)
  assert.equal(summary({}).carrying, true)
  assert.equal(summary({ payFirst: true }).cardPayments, 0)
  assert.equal(summary({ date: '2027-01-02', amount: '' }).cardReserve, 100000)
  for (const change of [{ reserve: '' }, { date: '' }, { amount: '' }, { mode: null }]) {
    assert.equal(summary(change), null)
  }
})

test('projections handle overdrafts, zero, partial data and fractional daily amounts', () => {
  const summary = changes => spendingSummary({ ...example, ...changes }, today)
  assert.equal(summary({ balance: '-10' }).remaining, -236000)
  assert.equal(summary({ balance: '2350' }).daily, 0)
  assert.equal(summary({ balance: '2350.19' }).daily, 1)
  assert.equal(summary({ balance: '' }).daily, null)
  assert.equal(summary({ cushion: '-1' }), null)
  assert.equal(summary({ payday: '2027-02-29' }), null)
  assert.equal(summary({ payments: [{ ...full, reserve: '' }] }), null)
})

test('old balances and missing checking amounts cannot become a current check-in', () => {
  assert.equal(currentSpendingCheck(example, '2026-12-29'), null)
  assert.equal(currentSpendingCheck({ ...example, balance: '' }, today), null)
  assert.equal(currentSpendingCheck({ ...example, asOf: example.payday }, example.payday), null)
})

test('refresh checking, card balances and remaining needs when revisiting the optional tool', () => {
  const tomorrow = '2026-12-29'
  const edit = checkInDraft(example, today)
  assert.equal(edit.payments[0].current, '950')
  assert.equal(edit.payments[0].statement, '')
  assert.equal(firstOpenCheckStep(edit, true, today), 'Cards')
  const fresh = checkInDraft(example, tomorrow)
  assert.equal(fresh.balance, '')
  assert.equal(fresh.spending, '')
  assert.equal(fresh.payments[0].current, '')
  assert.deepEqual(fresh.payments[1], example.payments[1])
  assert.equal(checkInDraft(example, example.payday), null)
})

test('shortfalls and zero room prioritize bills, preserving an existing confirmed plan', () => {
  for (const status of ['shortfall', 'balanced']) {
    assert.equal(needsCashFlowHelp({ status }, null, null), true)
    assert.equal(needsCashFlowHelp({ status }, {}, null), false)
  }
  assert.equal(needsCashFlowHelp({ status: 'unknown' }, null, null), false)
  assert.equal(needsCashFlowHelp({ status: 'surplus' }, {}, { remaining: -10 }), true)
  assert.equal(needsCashFlowHelp({ status: 'surplus' }, {}, { remaining: 0 }), true)
  assert.equal(needsCashFlowHelp({ status: 'surplus' }, {}, { remaining: 10 }), false)
})

test('time to replace savings rounds up to a whole deposit and requires a positive pace', () => {
  assert.equal(refillMonths('2000', '400'), 5)
  assert.equal(refillMonths('$2,000.01', '400'), 6)
  assert.equal(refillMonths('', '100'), null)
  assert.equal(refillMonths('2000', '0'), null)
})

const billed = { type: 'card', mode: 'full', current: '950', statement: '700', date: payday }
test('the remaining statement is included in the current balance, even when payday changes', () => {
  const draft = { ...example, payday, payments: [billed] }
  assert.equal(checkInDraft(draft, today), draft)
  assert.deepEqual(cardBreakdown(billed, payday, today), { newer: 25000, payment: 70000, later: 25000, unpaid: 0 })
  for (const change of [{ payFirst: true }, { date: '2027-01-03' }, { statement: '0', date: '', mode: '' }]) {
    const result = spendingSummary({ ...draft, payments: [{ ...billed, ...change }] }, today)
    assert.equal(result.cardPayments, 0)
    assert.equal(result.cardReserve, 95000)
    assert.equal(result.remaining, 125000)
  }
  assert.equal(checkInDraft(draft, '2026-12-29').payments[0].statement, '')
})

test('mixed cards count the planned payment and newer spending once, disclosing unpaid debt', () => {
  const partial = { ...billed, mode: 'carry', amount: '75.25' }
  assert.deepEqual(cardBreakdown(partial, payday, today), { newer: 25000, payment: 7525, later: 25000, unpaid: 62475 })
  const result = spendingSummary({ ...example, payday, payments: [billed, { ...partial, payFirst: true }] }, today)
  assert.equal(result.cardPayments, 70000)
  assert.equal(result.cardReserve, 57525)
  assert.equal(result.carrying, true)
  assert.equal(result.unpaid, 62475)
  assert.equal(result.remaining, 92475)
})

test('cards need real figures and payment timing before advancing', () => {
  for (const change of [{ current: '' }, { statement: '' }, { statement: '951' }, { mode: '' }, { date: '' },
    { mode: 'carry', amount: '' }, { mode: 'carry', amount: '701' }, { date: '2026-12-01' }]) {
    assert.equal(firstOpenCheckStep({ ...example, payments: [{ ...billed, ...change }] }, true, today), 'Cards')
  }
  assert.equal(firstOpenCheckStep({ ...example, payments: [], noCards: false }, true, today), 'Cards')
  assert.equal(firstOpenCheckStep({ ...example, payments: [billed] }, true, today), 'Review')
})
