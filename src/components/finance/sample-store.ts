import { createSeedTransactions } from "@/data/seed-transactions"
import { createSeedBudgetState } from "@/data/seed-budgets"
import { DEFAULT_PREFERENCES, type Preferences } from "@/lib/preferences"
import { isCurrencyCode } from "@/lib/money"
import type { BudgetState } from "@/lib/budget"
import {
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  type Transaction,
} from "@/lib/transactions"

/*
 * Browser sample data, used only when Supabase is not configured.
 * When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set, every screen reads
 * and writes the user's Supabase rows instead and this file is not used.
 */

const TRANSACTIONS_KEY = "spendly.mock.transactions.v1"
const BUDGETS_KEY = "spendly.mock.budgets.v1"
const PREFERENCES_KEY = "spendly.mock.preferences.v1"

function isStoredTransaction(value: unknown): value is Transaction {
  if (typeof value !== "object" || value === null) return false
  const item = value as Record<string, unknown>

  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.amount === "number" &&
    typeof item.description === "string" &&
    typeof item.date === "string" &&
    typeof item.createdAt === "string" &&
    (TRANSACTION_TYPES as readonly unknown[]).includes(item.type) &&
    (TRANSACTION_CATEGORIES as readonly unknown[]).includes(item.category) &&
    (PAYMENT_METHODS as readonly unknown[]).includes(item.method)
  )
}

export function loadSampleTransactions(): Transaction[] {
  try {
    const raw = window.localStorage.getItem(TRANSACTIONS_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.every(isStoredTransaction)) {
        return parsed
      }
    }
  } catch {
    // Local storage can be blocked or hold bad data. Use the seed list.
  }
  return createSeedTransactions()
}

export function saveSampleTransactions(transactions: Transaction[]): void {
  try {
    window.localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(transactions))
  } catch {
    // Ignore storage errors. The list still works for this session.
  }
}

function isPositiveAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
}

function isStoredBudgetState(value: unknown): value is BudgetState {
  if (typeof value !== "object" || value === null) return false
  const item = value as Record<string, unknown>

  if (
    typeof item.dailyLimit !== "number" ||
    !Number.isFinite(item.dailyLimit) ||
    item.dailyLimit < 0 ||
    typeof item.monthlyBudget !== "number" ||
    !Number.isFinite(item.monthlyBudget) ||
    item.monthlyBudget < 0
  ) {
    return false
  }

  const categoryBudgets = item.categoryBudgets
  if (
    typeof categoryBudgets !== "object" ||
    categoryBudgets === null ||
    Array.isArray(categoryBudgets)
  ) {
    return false
  }
  for (const [category, amount] of Object.entries(categoryBudgets)) {
    if (!(TRANSACTION_CATEGORIES as readonly string[]).includes(category)) {
      return false
    }
    if (!isPositiveAmount(amount)) return false
  }

  if (!Array.isArray(item.history)) return false
  return item.history.every((entry) => {
    if (typeof entry !== "object" || entry === null) return false
    const record = entry as Record<string, unknown>
    return (
      typeof record.month === "string" &&
      /^\d{4}-\d{2}$/.test(record.month) &&
      typeof record.budget === "number" &&
      Number.isFinite(record.budget) &&
      record.budget >= 0
    )
  })
}

export function loadSampleBudgets(): BudgetState {
  try {
    const raw = window.localStorage.getItem(BUDGETS_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (isStoredBudgetState(parsed)) return parsed
    }
  } catch {
    // Local storage can be blocked or hold bad data. Use the seed values.
  }
  return createSeedBudgetState()
}

export function saveSampleBudgets(state: BudgetState): void {
  try {
    window.localStorage.setItem(BUDGETS_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage errors. Budgets still work for this session.
  }
}

export function loadSamplePreferences(): Preferences {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed === "object" && parsed !== null) {
        const item = parsed as Record<string, unknown>
        return {
          currency: isCurrencyCode(item.currency)
            ? item.currency
            : DEFAULT_PREFERENCES.currency,
          notifyBudgetWarnings:
            typeof item.notifyBudgetWarnings === "boolean"
              ? item.notifyBudgetWarnings
              : DEFAULT_PREFERENCES.notifyBudgetWarnings,
          notifyGroupActivity:
            typeof item.notifyGroupActivity === "boolean"
              ? item.notifyGroupActivity
              : DEFAULT_PREFERENCES.notifyGroupActivity,
          notifyWeeklySummary:
            typeof item.notifyWeeklySummary === "boolean"
              ? item.notifyWeeklySummary
              : DEFAULT_PREFERENCES.notifyWeeklySummary,
        }
      }
    }
  } catch {
    // Use the defaults.
  }
  return DEFAULT_PREFERENCES
}

export function saveSamplePreferences(preferences: Preferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
  } catch {
    // Ignore storage errors.
  }
}
