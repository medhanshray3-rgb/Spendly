import {
  endOfMonth,
  format,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns"
import type {
  PaymentMethod,
  Transaction,
  TransactionCategory,
} from "../types/transactions"

export type CategoryFilter = TransactionCategory | "all"
export type MethodFilter = PaymentMethod | "all"
export type DatePreset =
  | "all"
  | "today"
  | "7d"
  | "this-month"
  | "last-month"
  | "custom"
export type SortOption =
  | "newest"
  | "oldest"
  | "amount-desc"
  | "amount-asc"
  | "title-asc"

export type TransactionQuery = {
  search: string
  category: CategoryFilter
  method: MethodFilter
  datePreset: DatePreset
  fromDate: string
  toDate: string
  sort: SortOption
}

export const defaultTransactionQuery: TransactionQuery = {
  search: "",
  category: "all",
  method: "all",
  datePreset: "all",
  fromDate: "",
  toDate: "",
  sort: "newest",
}

function iso(date: Date): string {
  return format(date, "yyyy-MM-dd")
}

export function getDateRange(
  preset: DatePreset,
  fromDate: string,
  toDate: string
): { from?: string; to?: string } {
  const today = new Date()

  switch (preset) {
    case "today":
      return { from: iso(today), to: iso(today) }
    case "7d":
      return { from: iso(subDays(today, 6)), to: iso(today) }
    case "this-month":
      return { from: iso(startOfMonth(today)), to: iso(endOfMonth(today)) }
    case "last-month": {
      const lastMonth = subMonths(today, 1)
      return {
        from: iso(startOfMonth(lastMonth)),
        to: iso(endOfMonth(lastMonth)),
      }
    }
    case "custom":
      return { from: fromDate || undefined, to: toDate || undefined }
    default:
      return {}
  }
}

export function getCustomRangeError(
  preset: DatePreset,
  fromDate: string,
  toDate: string
): string | null {
  if (preset !== "custom" || !fromDate || !toDate) return null
  return fromDate > toDate ? "The start date is after the end date." : null
}

export function queryTransactions(
  transactions: Transaction[],
  query: TransactionQuery
): Transaction[] {
  const needle = query.search.trim().toLowerCase()
  const { from, to } = getDateRange(
    query.datePreset,
    query.fromDate,
    query.toDate
  )

  const filtered = transactions.filter((transaction) => {
    if (query.category !== "all" && transaction.category !== query.category) {
      return false
    }
    if (query.method !== "all" && transaction.method !== query.method) {
      return false
    }
    if (from && transaction.date < from) return false
    if (to && transaction.date > to) return false

    if (needle) {
      const haystack = [
        transaction.title,
        transaction.description,
        transaction.category,
        transaction.method,
      ]
        .join(" ")
        .toLowerCase()
      if (!haystack.includes(needle)) return false
    }

    return true
  })

  const byNewest = (a: Transaction, b: Transaction) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)

  const sorted = [...filtered]

  switch (query.sort) {
    case "oldest":
      sorted.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.createdAt.localeCompare(b.createdAt)
      )
      break
    case "amount-desc":
      sorted.sort((a, b) => b.amount - a.amount || byNewest(a, b))
      break
    case "amount-asc":
      sorted.sort((a, b) => a.amount - b.amount || byNewest(a, b))
      break
    case "title-asc":
      sorted.sort(
        (a, b) => a.title.localeCompare(b.title) || byNewest(a, b)
      )
      break
    default:
      sorted.sort(byNewest)
  }

  return sorted
}
