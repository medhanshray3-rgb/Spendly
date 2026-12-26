import { supabase } from "./supabase"
import type { TransactionInput } from "../../shared/types/transactions"
import type { Preferences } from "../../shared/types/preferences"
import { mapPreferencesRow } from "./preferences"
import {
  toTransactionColumns,
  type CategoryBudgetRow,
  type CategoryRow,
  type DailyBudgetRow,
  type MonthlyBudgetRow,
  type TransactionRow,
} from "./mappers"

/*
 * Data access for the personal finance tables.
 * Every query runs as the signed-in user, so Row Level Security limits each
 * request to that user's own rows. The user_id filters below are an extra
 * guard and let the database use the user indexes.
 */

export class FinanceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "FinanceError"
  }
}

type PostgrestErrorLike = { message?: string; code?: string } | null

function fail(error: PostgrestErrorLike, fallback: string): never {
  const raw = error?.message ?? ""
  const code = error?.code ?? ""
  console.error("[spendly/data]", code, raw)

  if (
    code === "42501" ||
    code === "PGRST301" ||
    /jwt|row-level security|permission denied|not authenticated/i.test(raw)
  ) {
    throw new FinanceError(
      "Access was refused. Sign in again, then try once more."
    )
  }
  if (code === "23514") {
    throw new FinanceError("The value is not allowed. Check the amount and the date.")
  }
  if (code === "23505") {
    throw new FinanceError("That record already exists.")
  }
  if (code === "23503") {
    throw new FinanceError("This record is linked to missing data. Reload the page.")
  }
  throw new FinanceError(fallback)
}

// --- Categories ---------------------------------------------------------------
export async function fetchCategories(): Promise<CategoryRow[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true })

  if (error) fail(error, "Could not load your categories.")
  return data ?? []
}

// --- Transactions -------------------------------------------------------------
export async function fetchTransactions(
  userId: string
): Promise<TransactionRow[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })

  if (error) fail(error, "Could not load your transactions.")
  return data ?? []
}

export async function insertTransaction(
  userId: string,
  input: TransactionInput,
  categories: CategoryRow[]
): Promise<TransactionRow> {
  const { data, error } = await supabase
    .from("transactions")
    .insert({ user_id: userId, ...toTransactionColumns(input, categories) })
    .select("*")
    .single()

  if (error) fail(error, "Could not save the transaction.")
  return data
}

export async function updateTransactionRow(
  userId: string,
  id: string,
  input: TransactionInput,
  categories: CategoryRow[]
): Promise<TransactionRow> {
  const { data, error } = await supabase
    .from("transactions")
    .update(toTransactionColumns(input, categories))
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single()

  if (error) fail(error, "Could not update the transaction.")
  return data
}

export async function deleteTransactionRow(
  userId: string,
  id: string
): Promise<void> {
  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")

  if (error) fail(error, "Could not delete the transaction.")
  if (!data || data.length === 0) {
    throw new FinanceError("This transaction no longer exists.")
  }
}

// --- Budgets ------------------------------------------------------------------
export async function fetchDailyBudgets(
  userId: string
): Promise<DailyBudgetRow[]> {
  const { data, error } = await supabase
    .from("daily_budgets")
    .select("*")
    .eq("user_id", userId)
    .order("budget_date", { ascending: false })

  if (error) fail(error, "Could not load your daily budgets.")
  return data ?? []
}

export async function fetchMonthlyBudgets(
  userId: string
): Promise<MonthlyBudgetRow[]> {
  const { data, error } = await supabase
    .from("monthly_budgets")
    .select("*")
    .eq("user_id", userId)
    .order("month", { ascending: true })

  if (error) fail(error, "Could not load your monthly budgets.")
  return data ?? []
}

export async function fetchCategoryBudgets(
  userId: string,
  monthIso: string
): Promise<CategoryBudgetRow[]> {
  const { data, error } = await supabase
    .from("category_budgets")
    .select("*")
    .eq("user_id", userId)
    .eq("month", monthIso)

  if (error) fail(error, "Could not load your category budgets.")
  return data ?? []
}

export async function upsertDailyBudget(
  userId: string,
  dateIso: string,
  amount: number
): Promise<void> {
  const { error } = await supabase
    .from("daily_budgets")
    .upsert(
      { user_id: userId, budget_date: dateIso, amount },
      { onConflict: "user_id,budget_date" }
    )

  if (error) fail(error, "Could not save the daily limit.")
}

export async function upsertMonthlyBudget(
  userId: string,
  monthIso: string,
  amount: number
): Promise<void> {
  const { error } = await supabase
    .from("monthly_budgets")
    .upsert(
      { user_id: userId, month: monthIso, amount },
      { onConflict: "user_id,month" }
    )

  if (error) fail(error, "Could not save the monthly budget.")
}

export async function upsertCategoryBudget(
  userId: string,
  categoryId: string,
  monthIso: string,
  amount: number
): Promise<void> {
  const { error } = await supabase
    .from("category_budgets")
    .upsert(
      { user_id: userId, category_id: categoryId, month: monthIso, amount },
      { onConflict: "user_id,category_id,month" }
    )

  if (error) fail(error, "Could not save the category budget.")
}

export async function deleteCategoryBudgetRow(
  userId: string,
  categoryId: string,
  monthIso: string
): Promise<void> {
  const { error } = await supabase
    .from("category_budgets")
    .delete()
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .eq("month", monthIso)

  if (error) fail(error, "Could not remove the category budget.")
}

// --- Preferences --------------------------------------------------------------
export async function fetchPreferences(userId: string): Promise<Preferences> {
  const { data, error } = await supabase
    .from("user_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle()

  if (error) fail(error, "Could not load your preferences.")
  if (data) return mapPreferencesRow(data)

  // Fallback for accounts created before migration 07.
  const { data: created, error: insertError } = await supabase
    .from("user_preferences")
    .insert({ user_id: userId })
    .select("*")
    .single()

  if (insertError) fail(insertError, "Could not create your preferences.")
  return mapPreferencesRow(created)
}

export async function savePreferencesRow(
  userId: string,
  preferences: Preferences
): Promise<Preferences> {
  const { data, error } = await supabase
    .from("user_preferences")
    .update({
      currency: preferences.currency,
      notify_budget_warnings: preferences.notifyBudgetWarnings,
      notify_group_activity: preferences.notifyGroupActivity,
      notify_weekly_summary: preferences.notifyWeeklySummary,
    })
    .eq("user_id", userId)
    .select("*")
    .single()

  if (error) fail(error, "Could not save your preferences.")
  return mapPreferencesRow(data)
}

// --- Profile ------------------------------------------------------------------
export async function saveProfileName(
  userId: string,
  fullName: string
): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName })
    .eq("id", userId)

  if (error) fail(error, "Could not save your profile.")
}

// --- Notifications ------------------------------------------------------------
export async function fetchUnreadNotificationCount(
  userId: string
): Promise<number> {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null)

  if (error) {
    console.error("[spendly/data] unread notifications", error.message)
    return 0
  }
  return count ?? 0
}
