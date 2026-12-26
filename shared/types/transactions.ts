// Transaction types and constants shared by web and mobile.
// Icons stay in each app, because web and mobile use different icon sets.

export const TRANSACTION_CATEGORIES = [
  "Food",
  "Shopping",
  "Travel",
  "Transportation",
  "Education",
  "Healthcare",
  "Entertainment",
  "Bills",
  "Groceries",
  "Other",
] as const

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number]

export const PAYMENT_METHODS = [
  "UPI",
  "Credit Card",
  "Debit Card",
  "Cash",
  "Bank Transfer",
  "Wallet",
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const TRANSACTION_TYPES = ["expense", "income"] as const

export type TransactionType = (typeof TRANSACTION_TYPES)[number]

export type Transaction = {
  id: string
  title: string
  /** Always a positive number of paise. The type gives the sign. */
  amount: number
  type: TransactionType
  category: TransactionCategory
  /** ISO date without time: YYYY-MM-DD */
  date: string
  method: PaymentMethod
  description: string
  createdAt: string
}

/** Fields a user can set when they add or edit a transaction. */
export type TransactionInput = Omit<Transaction, "id" | "createdAt">

/** Today as an ISO date (YYYY-MM-DD) in the local time zone. */
export function todayISO(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/** Format an ISO date (YYYY-MM-DD) as "21 Sep 2026". */
export function formatTransactionDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(date.getTime())) return isoDate
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}
