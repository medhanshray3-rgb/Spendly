import { test } from "node:test"
import assert from "node:assert/strict"
import {
  computeBalances,
  balancesSumToZero,
  minimizeSettlements,
  calculateSettlements,
  splitEqually,
  splitByPercentage,
  splitByShares,
} from "./settlement.ts"

function makeExpense(id, payer, amount, shares) {
  return { id, payers: [{ userId: payer, amount }], shares }
}

test("equal splitting: balances sum to zero", () => {
  const shares = splitEqually(1000, ["a", "b"])
  const exp = makeExpense("e1", "a", 1000, shares)
  const result = calculateSettlements([exp])
  const balances = result.balances
  assert.equal(balances.a, 500)
  assert.equal(balances.b, -500)
  assert.equal(balancesSumToZero(balances), true)
})

test("minimizeSettlements produces one transaction", () => {
  const shares = splitEqually(1000, ["a", "b"])
  const exp = makeExpense("e1", "a", 1000, shares)
  const result = calculateSettlements([exp])
  const transactions = result.transactions
  assert.equal(transactions.length, 1)
  assert.deepEqual(transactions[0], { from: "b", to: "a", amount: 500 })
})

test("unequal splitting", () => {
  const exp = makeExpense("e1", "a", 1000, { a: 300, b: 700 })
  const result = calculateSettlements([exp])
  const balances = result.balances
  assert.equal(balances.a, 700)
  assert.equal(balances.b, -700)
  assert.equal(balancesSumToZero(balances), true)
})

test("multiple payers", () => {
  const exp = {
    id: "e1",
    payers: [
      { userId: "a", amount: 600 },
      { userId: "b", amount: 400 },
    ],
    shares: { a: 500, b: 500 },
  }
  const result = calculateSettlements([exp])
  const balances = result.balances
  assert.equal(balances.a, 100)
  assert.equal(balances.b, -100)
  assert.equal(balancesSumToZero(balances), true)
})

test("multiple participants", () => {
  const shares = splitEqually(3000, ["a", "b", "c", "d"])
  const exp = makeExpense("e1", "a", 3000, shares)
  const result = calculateSettlements([exp])
  const balances = result.balances
  const transactions = result.transactions
  assert.equal(balances.a, 2250)
  assert.equal(balances.b, -750)
  assert.equal(balances.c, -750)
  assert.equal(balances.d, -750)
  assert.equal(balancesSumToZero(balances), true)
  assert.equal(transactions.length, 3)
})

test("partial settlements reduce balances", () => {
  const shares = splitEqually(1000, ["a", "b"])
  const exp = makeExpense("e1", "a", 1000, shares)
  const payments = [{ from: "b", to: "a", amount: 200, status: "confirmed" }]
  const result = calculateSettlements([exp], payments)
  const balances = result.balances
  assert.equal(balances.a, 300)
  assert.equal(balances.b, -300)
  assert.equal(balancesSumToZero(balances), true)
})

test("pending payments do not affect balances", () => {
  const shares = splitEqually(1000, ["a", "b"])
  const exp = makeExpense("e1", "a", 1000, shares)
  const payments = [{ from: "b", to: "a", amount: 200, status: "pending" }]
  const result = calculateSettlements([exp], payments)
  const balances = result.balances
  assert.equal(balances.a, 500)
  assert.equal(balances.b, -500)
})

test("rounding differences sum to total", () => {
  const shares = splitEqually(100, ["a", "b", "c"])
  const sum = Object.values(shares).reduce((s, v) => s + v, 0)
  assert.equal(sum, 100)
  assert.deepEqual(shares, { a: 34, b: 33, c: 33 })
})

test("splitByPercentage sums to total", () => {
  const res = splitByPercentage(100, { a: 33, b: 33, c: 34 })
  const sum = Object.values(res).reduce((s, v) => s + v, 0)
  assert.equal(sum, 100)
})

test("splitByShares sums to total", () => {
  const res = splitByShares(100, { a: 1, b: 2 })
  const sum = Object.values(res).reduce((s, v) => s + v, 0)
  assert.equal(sum, 100)
  assert.equal(res.a, 33)
  assert.equal(res.b, 67)
})

test("expense deletion: recompute without expense", () => {
  const e1 = makeExpense("e1", "a", 1000, { a: 500, b: 500 })
  const e2 = makeExpense("e2", "b", 600, { a: 300, b: 300 })
  const withBoth = calculateSettlements([e1, e2]).balances
  const withoutE2 = calculateSettlements([e1]).balances
  assert.notDeepEqual(withBoth, withoutE2)
  assert.equal(balancesSumToZero(withoutE2), true)
})

test("expense modification: change amount", () => {
  const original = makeExpense("e1", "a", 1000, { a: 500, b: 500 })
  const modified = makeExpense("e1", "a", 1200, { a: 600, b: 600 })
  const b1 = calculateSettlements([original]).balances
  const b2 = calculateSettlements([modified]).balances
  assert.notEqual(b1.a, b2.a)
  assert.equal(balancesSumToZero(b2), true)
})

test("minimizeSettlements minimizes transaction count", () => {
  const balances = { a: 300, b: -100, c: -100, d: -100 }
  const txs = minimizeSettlements(balances)
  assert.equal(txs.length, 3)
  const total = txs.reduce((s, t) => s + t.amount, 0)
  assert.equal(total, 300)
})

test("invalid expense throws", () => {
  const exp = makeExpense("e1", "a", 1000, { a: 400, b: 400 })
  assert.throws(() => calculateSettlements([exp]), /payer total/)
})

test("all balances sum to zero property", () => {
  const e1 = makeExpense("e1", "a", 1000, { a: 500, b: 500 })
  const e2 = makeExpense("e2", "b", 2000, { a: 1000, b: 1000 })
  const result = calculateSettlements([e1, e2])
  const balances = result.balances
  assert.equal(balancesSumToZero(balances), true)
})
