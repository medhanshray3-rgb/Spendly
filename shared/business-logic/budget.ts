import {
  differenceInCalendarDays,
  endOfMonth,
  format,
  parseISO,
  startOfMonth,
  subMonths,
} from "date-fns"
import {
  TRANSACTION_CATEGORIES,
  type Transaction,
  type TransactionCategory,
} from "../types/transactions"

/*
 * Budget rules and calculations, shared by web and mobile.
 * Warning points: 70%, 90% and 100% of a limit.
 */

export const BUDGET_THRESHOLDS = {
  warning: 70,
  alert: 90,
  exceeded: 100,
} as const

export const BUDGET_HISTORY_MONTHS = 6

export type BudgetTier = "safe" | "warning" | "alert" | "exceeded"

/** Labels and colours for each warning tier. */
export const BUDGET_TIER_META: Record<
  BudgetTier,
  { label: string; text: string; badge: string; bar: string; dot: string }
> = {
  safe: {
    label: "On track",
    text: "text-primary",
    badge: "border-primary/30 bg-primary/10 text-primary",
    bar: "bg-primary",
    dot: "bg-primary",
  },
  warning: {
    label: "Watch spending",
    text: "text-warning",
    badge: "border-warning/30 bg-warning/10 text-warning",
    bar: "bg-warning",
    dot: "bg-warning",
  },
  alert: {
    label: "Near limit",
    text: "text-[#fb923c]",
    badge: "border-[#fb923c]/30 bg-[#fb923c]/10 text-[#fb923c]",
    bar: "bg-[#fb923c]",
    dot: "bg-[#fb923c]",
  },
  exceeded: {
    label: "Over budget",
    text: "text-destructive",
    badge: "border-destructive/30 bg-destructive/10 text-destructive",
    bar: "bg-destructive",
    dot: "bg-destructive",
  },
}

export function getBudgetTier(percent: number): BudgetTier {
  if (percent >= BUDGET_THRESHOLDS.exceeded) return "exceeded"
  if (percent >= BUDGET_THRESHOLDS.alert) return "alert"
  if (percent >= BUDGET_THRESHOLDS.warning) return "warning"
  return "safe"
}

export function getPercentUsed(spent: number, limit: number): number {
  if (limit <= 0) return spent > 0 ? 100 : 0
  return (spent / limit) * 100
}

export function formatPercent(percent: number): string {
  if (!Number.isFinite(percent) || percent <= 0) return "0%"
  if (percent >= 100) return `${Math.round(Math.min(percent, 999))}%`
  const rounded = Math.round(percent * 10) / 10
  if (rounded >= 100) return "99.9%"
  return `${rounded.toFixed(1).replace(/\.0$/, "")}%`
}

export function monthKey(date: Date): string {
  return format(date, "yyyy-MM")
}

export function monthLabel(key: string): string {
  return format(parseISO(`${key}-01`), "MMMM yyyy")
}

export type BudgetHistoryRecord = {
  month: string
  budget: number
}

export type BudgetState = {
  dailyLimit: number
  monthlyBudget: number
  categoryBudgets: Partial<Record<TransactionCategory, number>>
  history: BudgetHistoryRecord[]
}

export type MonthSpending = {
  total: number
  byCategory: Record<TransactionCategory, number>
}

function emptyCategoryTotals(): Record<TransactionCategory, number> {
  return Object.fromEntries(
    TRANSACTION_CATEGORIES.map((category) => [category, 0])
  ) as Record<TransactionCategory, number>
}

export function getMonthSpending(
  transactions: Transaction[],
  month: Date
): MonthSpending {
  const from = format(startOfMonth(month), "yyyy-MM-dd")
  const to = format(endOfMonth(month), "yyyy-MM-dd")
  const byCategory = emptyCategoryTotals()
  let total = 0

  for (const transaction of transactions) {
    if (
      transaction.type !== "expense" ||
      transaction.date < from ||
      transaction.date > to
    ) {
      continue
    }
    total += transaction.amount
    byCategory[transaction.category] += transaction.amount
  }

  return { total, byCategory }
}

export function getDayExpenses(
  transactions: Transaction[],
  isoDate: string
): Transaction[] {
  return transactions.filter(
    (transaction) =>
      transaction.type === "expense" && transaction.date === isoDate
  )
}

export function getExpensesByDay(
  transactions: Transaction[],
  month: Date
): Record<string, Transaction[]> {
  const from = format(startOfMonth(month), "yyyy-MM-dd")
  const to = format(endOfMonth(month), "yyyy-MM-dd")
  const byDay: Record<string, Transaction[]> = {}

  for (const transaction of transactions) {
    if (
      transaction.type !== "expense" ||
      transaction.date < from ||
      transaction.date > to
    ) {
      continue
    }
    ;(byDay[transaction.date] ??= []).push(transaction)
  }

  return byDay
}

export type DailyBudgetSummary = {
  date: string
  spent: number
  remaining: number
  percent: number
  tier: BudgetTier
  expenses: Transaction[]
}

export function getDailySummary(
  transactions: Transaction[],
  dailyLimit: number,
  date: Date = new Date()
): DailyBudgetSummary {
  const isoDate = format(date, "yyyy-MM-dd")
  const expenses = getDayExpenses(transactions, isoDate)
  const spent = expenses.reduce((sum, item) => sum + item.amount, 0)
  const percent = getPercentUsed(spent, dailyLimit)

  return {
    date: isoDate,
    spent,
    remaining: dailyLimit - spent,
    percent,
    tier: getBudgetTier(percent),
    expenses,
  }
}

export type MonthlyBudgetSummary = {
  month: string
  label: string
  budget: number
  spent: number
  remaining: number
  percent: number
  tier: BudgetTier
  daysLeft: number
  safeDailySpend: number
  byCategory: Record<TransactionCategory, number>
}

export function getMonthlySummary(
  transactions: Transaction[],
  state: BudgetState,
  now: Date = new Date()
): MonthlyBudgetSummary {
  const { total, byCategory } = getMonthSpending(transactions, now)
  const budget = state.monthlyBudget
  const remaining = budget - total
  const percent = getPercentUsed(total, budget)
  const daysLeft = Math.max(0, differenceInCalendarDays(endOfMonth(now), now))

  return {
    month: monthKey(now),
    label: format(now, "MMMM yyyy"),
    budget,
    spent: total,
    remaining,
    percent,
    tier: getBudgetTier(percent),
    daysLeft,
    safeDailySpend:
      remaining > 0 ? Math.floor(remaining / Math.max(1, daysLeft)) : 0,
    byCategory,
  }
}

export type MonthHistoryRow = {
  month: string
  label: string
  budget: number
  spent: number
  percent: number
  tier: BudgetTier
  isCurrent: boolean
}

export function buildBudgetHistory(
  transactions: Transaction[],
  state: BudgetState,
  now: Date = new Date()
): MonthHistoryRow[] {
  const rows: MonthHistoryRow[] = []

  for (let index = 0; index < BUDGET_HISTORY_MONTHS; index += 1) {
    const date = subMonths(now, index)
    const key = monthKey(date)
    const record = state.history.find((entry) => entry.month === key)
    const budget = index === 0 ? state.monthlyBudget : (record?.budget ?? 0)
    const spent = getMonthSpending(transactions, date).total
    const percent = getPercentUsed(spent, budget)

    rows.push({
      month: key,
      label: monthLabel(key),
      budget,
      spent,
      percent,
      tier: getBudgetTier(percent),
      isCurrent: index === 0,
    })
  }

  return rows
}

export type MonthComparison = {
  currentMonth: string
  previousMonth: string
  currentLabel: string
  previousLabel: string
  currentSpent: number
  previousSpent: number
  currentBudget: number
  previousBudget: number
  currentPercent: number
  previousPercent: number
  currentTier: BudgetTier
  previousTier: BudgetTier
  spentChange: number
  spentChangePercent: number | null
  budgetChange: number
}

export function getMonthComparison(
  transactions: Transaction[],
  state: BudgetState,
  now: Date = new Date()
): MonthComparison {
  const currentDate = startOfMonth(now)
  const previousDate = subMonths(currentDate, 1)
  const currentSpent = getMonthSpending(transactions, currentDate).total
  const previousSpent = getMonthSpending(transactions, previousDate).total
  const currentBudget = state.monthlyBudget
  const previousBudget =
    state.history.find((entry) => entry.month === monthKey(previousDate))
      ?.budget ?? 0
  const spentChange = currentSpent - previousSpent
  const currentPercent = getPercentUsed(currentSpent, currentBudget)
  const previousPercent = getPercentUsed(previousSpent, previousBudget)

  return {
    currentMonth: monthKey(currentDate),
    previousMonth: monthKey(previousDate),
    currentLabel: format(currentDate, "MMMM yyyy"),
    previousLabel: format(previousDate, "MMMM yyyy"),
    currentSpent,
    previousSpent,
    currentBudget,
    previousBudget,
    currentPercent,
    previousPercent,
    currentTier: getBudgetTier(currentPercent),
    previousTier: getBudgetTier(previousPercent),
    spentChange,
    spentChangePercent:
      previousSpent > 0 ? (spentChange / previousSpent) * 100 : null,
    budgetChange: currentBudget - previousBudget,
  }
}
