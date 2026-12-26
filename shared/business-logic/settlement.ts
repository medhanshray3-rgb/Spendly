// Reusable settlement calculation engine, shared by web and mobile.
// All money values are integers in minor units (paise). Never use floats.

export type MemberId = string

export type Payer = {
  userId: MemberId
  amount: number
}

export type Expense = {
  id: string
  payers: Payer[]
  shares: Record<MemberId, number>
}

export type PaymentStatus = "pending" | "confirmed"

export type Payment = {
  from: MemberId
  to: MemberId
  amount: number
  status: PaymentStatus
}

export type Transaction = {
  from: MemberId
  to: MemberId
  amount: number
}

export type Balances = Record<MemberId, number>

function assertInteger(value: number, label: string): void {
  if (!Number.isInteger(value)) {
    throw new Error(label + " must be an integer (paise), got " + value)
  }
}

function validateExpense(expense: Expense): void {
  const payerTotal = expense.payers.reduce((s, p) => s + p.amount, 0)
  const shareTotal = Object.values(expense.shares).reduce((s, v) => s + v, 0)
  if (payerTotal !== shareTotal) {
    throw new Error(
      "Expense " +
        expense.id +
        ": payer total " +
        payerTotal +
        " != share total " +
        shareTotal
    )
  }
  for (const p of expense.payers) {
    assertInteger(p.amount, "payer amount for " + p.userId)
  }
  for (const [uid, amt] of Object.entries(expense.shares)) {
    assertInteger(amt, "share for " + uid)
  }
}

export function computeBalances(
  expenses: Expense[],
  payments: Payment[] = []
): Balances {
  const balances: Balances = {}

  const ensure = (id: MemberId) => {
    if (balances[id] === undefined) balances[id] = 0
  }

  for (const expense of expenses) {
    validateExpense(expense)
    for (const payer of expense.payers) {
      ensure(payer.userId)
      balances[payer.userId] += payer.amount
    }
    for (const [uid, share] of Object.entries(expense.shares)) {
      ensure(uid)
      balances[uid] -= share
    }
  }

  for (const payment of payments) {
    if (payment.status !== "confirmed") continue
    assertInteger(payment.amount, "payment amount")
    ensure(payment.from)
    ensure(payment.to)
    balances[payment.from] += payment.amount
    balances[payment.to] -= payment.amount
  }

  return balances
}

export function balancesSumToZero(balances: Balances): boolean {
  const sum = Object.values(balances).reduce((s, v) => s + v, 0)
  return sum === 0
}

export function minimizeSettlements(balances: Balances): Transaction[] {
  const debtors: { id: MemberId; amount: number }[] = []
  const creditors: { id: MemberId; amount: number }[] = []

  for (const [id, amt] of Object.entries(balances)) {
    if (amt < 0) debtors.push({ id, amount: -amt })
    else if (amt > 0) creditors.push({ id, amount: amt })
  }

  debtors.sort((a, b) => b.amount - a.amount)
  creditors.sort((a, b) => b.amount - a.amount)

  const transactions: Transaction[] = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i]
    const c = creditors[j]
    const pay = Math.min(d.amount, c.amount)
    if (pay > 0) {
      transactions.push({ from: d.id, to: c.id, amount: pay })
    }
    d.amount -= pay
    c.amount -= pay
    if (d.amount === 0) i++
    if (c.amount === 0) j++
  }

  return transactions
}

export function calculateSettlements(
  expenses: Expense[],
  payments: Payment[] = []
): { balances: Balances; transactions: Transaction[] } {
  const balances = computeBalances(expenses, payments)
  if (!balancesSumToZero(balances)) {
    throw new Error("Balances do not sum to zero")
  }
  const transactions = minimizeSettlements(balances)
  return { balances, transactions }
}

export function splitEqually(
  total: number,
  memberIds: MemberId[]
): Record<MemberId, number> {
  assertInteger(total, "total")
  if (memberIds.length === 0) throw new Error("No members")
  const per = Math.floor(total / memberIds.length)
  const remainder = total - per * memberIds.length
  const result: Record<MemberId, number> = {}
  memberIds.forEach((id, idx) => {
    result[id] = per + (idx < remainder ? 1 : 0)
  })
  return result
}

export function splitByPercentage(
  total: number,
  percentages: Record<MemberId, number>
): Record<MemberId, number> {
  assertInteger(total, "total")
  const ids = Object.keys(percentages)
  const pctTotal = ids.reduce((s, id) => s + percentages[id], 0)
  if (pctTotal !== 100) {
    throw new Error("Percentages sum to " + pctTotal + ", expected 100")
  }
  const amounts = ids.map((id) => ({
    id,
    raw: (total * percentages[id]) / 100,
  }))
  let allocated = 0
  const floored = amounts.map((a) => {
    const f = Math.floor(a.raw)
    allocated += f
    return { id: a.id, floor: f, frac: a.raw - f }
  })
  let remainder = total - allocated
  const order = floored
    .map((a, i) => ({ i, frac: a.frac }))
    .sort((a, b) => b.frac - a.frac)
  for (let r = 0; r < remainder; r++) {
    floored[order[r % order.length].i].floor += 1
  }
  const result: Record<MemberId, number> = {}
  floored.forEach((a) => {
    result[a.id] = a.floor
  })
  return result
}

export function splitByShares(
  total: number,
  shares: Record<MemberId, number>
): Record<MemberId, number> {
  assertInteger(total, "total")
  const ids = Object.keys(shares)
  const totalShares = ids.reduce((s, id) => s + shares[id], 0)
  if (totalShares <= 0) throw new Error("Total shares must be > 0")
  const amounts = ids.map((id) => ({
    id,
    raw: (total * shares[id]) / totalShares,
  }))
  let allocated = 0
  const floored = amounts.map((a) => {
    const f = Math.floor(a.raw)
    allocated += f
    return { id: a.id, floor: f, frac: a.raw - f }
  })
  let remainder = total - allocated
  const order = floored
    .map((a, i) => ({ i, frac: a.frac }))
    .sort((a, b) => b.frac - a.frac)
  for (let r = 0; r < remainder; r++) {
    floored[order[r % order.length].i].floor += 1
  }
  const result: Record<MemberId, number> = {}
  floored.forEach((a) => {
    result[a.id] = a.floor
  })
  return result
}
