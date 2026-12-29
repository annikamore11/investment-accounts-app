import assert from 'node:assert/strict'
import test from 'node:test'
import { localDay, paydayCashFlow, paydayWindow } from '@/utils/paydayCashFlow'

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
