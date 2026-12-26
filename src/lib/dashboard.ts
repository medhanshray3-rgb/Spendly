import {
  format,
  parseISO,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns"
import {
  getMonthSpending,
  getMonthlySummary,
  monthKey,
  type BudgetState,
  type MonthlyBudgetSummary,
} from "@/lib/budget"
import {
  TRANSACTION_CATEGORIES,
  type Transaction,
  type TransactionCategory,
} from "@/lib/transactions"

/*
 * Dashboard numbers, calculated from the user's own transactions and budgets.
 * Every value is derived on each render, so adding, editing or deleting a
 * transaction updates the totals at once.
 */

export const CATEGORY_COLORS: Record<TransactionCategory, string> = {
  Food: "#22C55E",
  Shopping: "#86EFAC",
  Travel: "#2DD4BF",
  Transportation: "#F59E0B",
  Education: "#A1A1AA",
  Healthcare: "#EF4444",
  Entertainment: "#71717A",
  Bills: "#FB923C",
  Groceries: "#4ADE80",
  Other: "#52525B",
}

export type MonthFlowPoint = {
  /** YYYY-MM */
  key: string
  /** Short month name for the axis, for example "Dec". */
  month: string
  /** Full label, for example "Dec 2026". */
  label: string
  income: number
  expenses: number
}

/** Income and expenses for the last `months` calendar months, oldest first. */
export function getMonthlyFlow(
  transactions: Transaction[],
  now: Date = new Date(),
  months = 6
): MonthFlowPoint[] {
  const points: MonthFlowPoint[] = []

  for (let index = months - 1; index >= 0; index -= 1) {
    const date = subMonths(startOfMonth(now), index)
    const key = monthKey(date)
    let income = 0
    let expenses = 0

    for (const transaction of transactions) {
      if (!transaction.date.startsWith(key)) continue
      if (transaction.type === "income") income += transaction.amount
      else expenses += transaction.amount
    }

    points.push({
      key,
      month: format(date, "MMM"),
      label: format(date, "MMM yyyy"),
      income,
      expenses,
    })
  }

  return points
}

export function getRangeTotal(points: MonthFlowPoint[]) {
  return points.reduce(
    (sum, point) => {
      sum.income += point.income
      sum.expenses += point.expenses
      return sum
    },
    { income: 0, expenses: 0 }
  )
}

export type CategorySpendPoint = {
  category: TransactionCategory
  amount: number
  /** Share of the month's expenses, rounded to a whole percent. */
  share: number
  color: string
}

/**
 * Expense totals per category for the month of `now`, largest first.
 * Categories outside the top `limit` are folded into Other.
 */
export function getCategorySpend(
  transactions: Transaction[],
  now: Date = new Date(),
  limit = 5
): { total: number; items: CategorySpendPoint[] } {
  const { total, byCategory } = getMonthSpending(transactions, now)
  if (total <= 0) return { total: 0, items: [] }

  const sorted = TRANSACTION_CATEGORIES.map((category) => ({
    category,
    amount: byCategory[category],
  }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount)

  const top = sorted.slice(0, limit)
  const rest = sorted.slice(limit)
  const folded = top

  if (rest.length > 0) {
    const restTotal = rest.reduce((sum, item) => sum + item.amount, 0)
    const other = folded.find((item) => item.category === "Other")
    if (other) other.amount += restTotal
    else folded.push({ category: "Other", amount: restTotal })
  }

  return {
    total,
    items: folded.map((item) => ({
      category: item.category,
      amount: item.amount,
      share: Math.round((item.amount / total) * 100),
      color: CATEGORY_COLORS[item.category],
    })),
  }
}

export type DailySpendPoint = {
  /** YYYY-MM-DD */
  date: string
  /** Day number for the axis, for example "21". */
  day: string
  /** Full label, for example "21 Dec 2026". */
  label: string
  amount: number
}

/** Expense totals for each of the last `days` days, oldest first. */
export function getDailySpending(
  transactions: Transaction[],
  now: Date = new Date(),
  days = 14
): DailySpendPoint[] {
  const byDate = new Map<string, number>()

  for (const transaction of transactions) {
    if (transaction.type !== "expense") continue
    byDate.set(transaction.date, (byDate.get(transaction.date) ?? 0) + transaction.amount)
  }

  const points: DailySpendPoint[] = []
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = subDays(now, index)
    const iso = format(date, "yyyy-MM-dd")
    points.push({
      date: iso,
      day: format(date, "d"),
      label: format(date, "d MMM yyyy"),
      amount: byDate.get(iso) ?? 0,
    })
  }

  return points
}

export type DashboardSummary = {
  /** All income minus all expenses, in minor units. */
  totalBalance: number
  monthIncome: number
  monthExpenses: number
  previousMonthLabel: string
  /** Percent change against last month. Null when last month had no value. */
  incomeChangePercent: number | null
  expensesChangePercent: number | null
  monthly: MonthlyBudgetSummary
  /** Spent this month divided by the days that have passed. */
  dailyAverage: number
}

function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

/** Headline numbers for the dashboard cards. */
export function getDashboardSummary(
  transactions: Transaction[],
  state: BudgetState,
  now: Date = new Date()
): DashboardSummary {
  const currentKey = monthKey(now)
  const previousDate = subMonths(startOfMonth(now), 1)
  const previousKey = monthKey(previousDate)

  let totalBalance = 0
  let monthIncome = 0
  let monthExpenses = 0
  let previousIncome = 0
  let previousExpenses = 0

  for (const transaction of transactions) {
    if (transaction.type === "income") totalBalance += transaction.amount
    else totalBalance -= transaction.amount

    const key = transaction.date.slice(0, 7)
    if (key === currentKey) {
      if (transaction.type === "income") monthIncome += transaction.amount
      else monthExpenses += transaction.amount
    } else if (key === previousKey) {
      if (transaction.type === "income") previousIncome += transaction.amount
      else previousExpenses += transaction.amount
    }
  }

  const monthly = getMonthlySummary(transactions, state, now)

  return {
    totalBalance,
    monthIncome,
    monthExpenses,
    previousMonthLabel: format(previousDate, "MMMM"),
    incomeChangePercent: percentChange(monthIncome, previousIncome),
    expensesChangePercent: percentChange(monthExpenses, previousExpenses),
    monthly,
    dailyAverage: Math.round(monthly.spent / Math.max(1, now.getDate())),
  }
}

/** Newest transactions first, limited to `limit` rows. */
export function getRecentTransactions(
  transactions: Transaction[],
  limit = 6
): Transaction[] {
  return [...transactions]
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    )
    .slice(0, limit)
}

/** "21 Dec 2026" from an ISO date. */
export function formatDateLabel(isoDate: string): string {
  return format(parseISO(isoDate), "d MMM yyyy")
}
