import { format, startOfMonth } from "date-fns"
import {
  TRANSACTION_CATEGORIES,
  type PaymentMethod,
  type Transaction,
  type TransactionCategory,
  type TransactionInput,
} from "../../shared/types/transactions"
import type { BudgetState } from "../../shared/business-logic/budget"
import type { Database } from "../types/database.types"

/*
 * Mapping between database rows and the types used by the screens.
 * Amounts stay in minor units (paise / cents) in both places.
 */

type Tables = Database["public"]["Tables"]

export type CategoryRow = Tables["categories"]["Row"]
export type TransactionRow = Tables["transactions"]["Row"]
export type DailyBudgetRow = Tables["daily_budgets"]["Row"]
export type MonthlyBudgetRow = Tables["monthly_budgets"]["Row"]
export type CategoryBudgetRow = Tables["category_budgets"]["Row"]
export type DbPaymentMethod = Database["public"]["Enums"]["payment_method"]

/** Fixed ids of the built-in categories from migration 02. */
export const BUILT_IN_CATEGORY_IDS: Record<TransactionCategory, string> = {
  Food: "00000000-0000-4000-8000-000000000001",
  Shopping: "00000000-0000-4000-8000-000000000002",
  Travel: "00000000-0000-4000-8000-000000000003",
  Transportation: "00000000-0000-4000-8000-000000000004",
  Education: "00000000-0000-4000-8000-000000000005",
  Healthcare: "00000000-0000-4000-8000-000000000006",
  Entertainment: "00000000-0000-4000-8000-000000000007",
  Bills: "00000000-0000-4000-8000-000000000008",
  Groceries: "00000000-0000-4000-8000-000000000009",
  Other: "00000000-0000-4000-8000-000000000010",
}

const METHOD_TO_DB: Record<PaymentMethod, DbPaymentMethod> = {
  UPI: "upi",
  "Credit Card": "credit_card",
  "Debit Card": "debit_card",
  Cash: "cash",
  "Bank Transfer": "bank_transfer",
  Wallet: "wallet",
}

const METHOD_FROM_DB: Record<DbPaymentMethod, PaymentMethod> = {
  upi: "UPI",
  credit_card: "Credit Card",
  debit_card: "Debit Card",
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  wallet: "Wallet",
}

export function toDbPaymentMethod(method: PaymentMethod): DbPaymentMethod {
  return METHOD_TO_DB[method] ?? "upi"
}

export function fromDbPaymentMethod(
  method: DbPaymentMethod | string
): PaymentMethod {
  return METHOD_FROM_DB[method as DbPaymentMethod] ?? "UPI"
}

export function isTransactionCategory(
  value: string
): value is TransactionCategory {
  return (TRANSACTION_CATEGORIES as readonly string[]).includes(value)
}

/** Map a category row to the fixed Spendly category name. Unknown names → Other. */
export function categoryNameFromRow(
  categories: CategoryRow[],
  categoryId: string | null
): TransactionCategory {
  if (!categoryId) return "Other"
  const row = categories.find((item) => item.id === categoryId)
  if (row && isTransactionCategory(row.name)) return row.name
  const builtIn = (Object.keys(BUILT_IN_CATEGORY_IDS) as TransactionCategory[]).find(
    (name) => BUILT_IN_CATEGORY_IDS[name] === categoryId
  )
  return builtIn ?? "Other"
}

/** Find the category id that matches one of the Spendly category names. */
export function resolveCategoryId(
  categories: CategoryRow[],
  category: TransactionCategory
): string {
  const own = categories.find(
    (item) => item.user_id !== null && item.name === category
  )
  if (own) return own.id
  const builtIn = categories.find(
    (item) => item.user_id === null && item.name === category
  )
  if (builtIn) return builtIn.id
  return BUILT_IN_CATEGORY_IDS[category]
}

export function mapTransactionRow(
  row: TransactionRow,
  categories: CategoryRow[]
): Transaction {
  return {
    id: row.id,
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    category: categoryNameFromRow(categories, row.category_id),
    date: row.date,
    method: fromDbPaymentMethod(row.method),
    description: row.description,
    createdAt: row.created_at,
  }
}

export function toTransactionColumns(
  input: TransactionInput,
  categories: CategoryRow[]
) {
  return {
    title: input.title,
    amount: input.amount,
    type: input.type,
    category_id: resolveCategoryId(categories, input.category),
    date: input.date,
    method: toDbPaymentMethod(input.method),
    description: input.description,
  }
}

/** First day of the month as YYYY-MM-01, the format of the budget tables. */
export function monthStartISO(date: Date = new Date()): string {
  return format(startOfMonth(date), "yyyy-MM-dd")
}

export function emptyBudgetState(): BudgetState {
  return {
    dailyLimit: 0,
    monthlyBudget: 0,
    categoryBudgets: {},
    history: [],
  }
}

type BudgetRows = {
  daily: DailyBudgetRow[]
  monthly: MonthlyBudgetRow[]
  category: CategoryBudgetRow[]
}

/**
 * Build the budget state used by the screens from database rows.
 * - Daily limit: today's row, or the latest row before today.
 * - Monthly budget: this month's row.
 * - Category budgets: this month's rows, matched to category names.
 * - History: every monthly budget row, oldest to newest.
 */
export function buildBudgetState(
  rows: BudgetRows,
  categories: CategoryRow[],
  now: Date = new Date()
): BudgetState {
  const todayIso = format(now, "yyyy-MM-dd")
  const thisMonth = monthStartISO(now)

  const dailySorted = [...rows.daily].sort((a, b) =>
    b.budget_date.localeCompare(a.budget_date)
  )
  const dailyRow =
    dailySorted.find((row) => row.budget_date === todayIso) ??
    dailySorted.find((row) => row.budget_date <= todayIso)

  const monthlySorted = [...rows.monthly].sort((a, b) =>
    a.month.localeCompare(b.month)
  )
  const monthlyRow = monthlySorted.find((row) => row.month === thisMonth)

  const categoryBudgets: Partial<Record<TransactionCategory, number>> = {}
  for (const row of rows.category) {
    if (row.month !== thisMonth) continue
    const known = categories.find((item) => item.id === row.category_id)
    const builtIn = (
      Object.keys(BUILT_IN_CATEGORY_IDS) as TransactionCategory[]
    ).find((name) => BUILT_IN_CATEGORY_IDS[name] === row.category_id)
    const name =
      known && isTransactionCategory(known.name)
        ? known.name
        : (builtIn ?? null)
    if (!name) continue
    categoryBudgets[name] = Number(row.amount)
  }

  return {
    dailyLimit: dailyRow ? Number(dailyRow.amount) : 0,
    monthlyBudget: monthlyRow ? Number(monthlyRow.amount) : 0,
    categoryBudgets,
    history: monthlySorted.map((row) => ({
      month: row.month.slice(0, 7),
      budget: Number(row.amount),
    })),
  }
}
