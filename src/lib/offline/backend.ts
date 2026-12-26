import { supabase } from "@/lib/supabase/client"
import type { Database } from "@/lib/supabase/database.types"
import type { TransactionRow } from "@/lib/data/mappers"
import type { SharedExpensePayload } from "@/lib/offline/types"
import type { SyncBackend } from "@/lib/offline/sync-engine"

/*
 * Supabase implementation of the sync backend.
 * Uses only the anon key and the signed-in user's session. Row Level Security
 * limits every request to that user's own rows.
 */

type PostgrestErrorLike = { message?: string; code?: string } | null

function fail(error: PostgrestErrorLike, fallback: string): never {
  const raw = error?.message ?? ""
  const code = error?.code ?? ""
  console.error("[spendly/sync]", code, raw)

  // Keep network messages intact so the engine can tell a lost connection
  // from a refused change.
  if (
    /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(
      raw
    ) ||
    (typeof navigator !== "undefined" && navigator.onLine === false && !code)
  ) {
    throw new Error("Failed to fetch. The network connection was lost.")
  }
  if (code === "42501" || code === "PGRST301") {
    throw new Error("Your session has expired. Sign in again, then retry.")
  }
  if (code === "23514" || code === "22023") {
    throw new Error("Spendly refused this change. Check the values and try again.")
  }
  if (code === "23503") {
    throw new Error("This record is linked to data that no longer exists.")
  }
  throw new Error(fallback)
}

async function getTransaction(
  userId: string,
  id: string
): Promise<TransactionRow | null> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle()
  if (error) fail(error, "Could not check the saved transaction.")
  return data ?? null
}

export const supabaseSyncBackend: SyncBackend = {
  async insertTransaction(row) {
    // The row id is made on the device. Upsert with ignoreDuplicates means a
    // retry after a lost reply cannot create a second transaction.
    const { data, error } = await supabase
      .from("transactions")
      .upsert(row, { onConflict: "id", ignoreDuplicates: true })
      .select("*")
    if (error) fail(error, "Could not save the transaction.")

    const saved = (data ?? [])[0]
    if (saved) return { row: saved, duplicate: false }

    const existing = await getTransaction(row.user_id, row.id)
    if (!existing) {
      throw new Error("Could not save the transaction.")
    }
    return { row: existing, duplicate: true }
  },

  async updateTransaction(userId, id, columns, baseUpdatedAt) {
    const { data, error } = await supabase
      .from("transactions")
      .update(columns as Database["public"]["Tables"]["transactions"]["Update"])
      .eq("id", id)
      .eq("user_id", userId)
      .eq("updated_at", baseUpdatedAt)
      .select("*")
      .maybeSingle()
    if (error) fail(error, "Could not update the transaction.")
    if (data) return { kind: "updated", row: data }

    const serverRow = await getTransaction(userId, id)
    return { kind: "conflict", serverRow }
  },

  async deleteTransaction(userId, id, baseUpdatedAt) {
    const { data, error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .eq("updated_at", baseUpdatedAt)
      .select("id")
    if (error) fail(error, "Could not delete the transaction.")
    if (data && data.length > 0) return { kind: "deleted" }

    const serverRow = await getTransaction(userId, id)
    if (!serverRow) return { kind: "deleted" }
    return { kind: "conflict", serverRow }
  },

  getTransaction,

  async upsertDailyBudget(userId, date, amount) {
    const { error } = await supabase
      .from("daily_budgets")
      .upsert(
        { user_id: userId, budget_date: date, amount },
        { onConflict: "user_id,budget_date" }
      )
    if (error) fail(error, "Could not save the daily limit.")
  },

  async upsertMonthlyBudget(userId, month, amount) {
    const { error } = await supabase
      .from("monthly_budgets")
      .upsert(
        { user_id: userId, month, amount },
        { onConflict: "user_id,month" }
      )
    if (error) fail(error, "Could not save the monthly budget.")
  },

  async upsertCategoryBudget(userId, categoryId, month, amount) {
    const { error } = await supabase
      .from("category_budgets")
      .upsert(
        { user_id: userId, category_id: categoryId, month, amount },
        { onConflict: "user_id,category_id,month" }
      )
    if (error) fail(error, "Could not save the category budget.")
  },

  async deleteCategoryBudget(userId, categoryId, month) {
    const { error } = await supabase
      .from("category_budgets")
      .delete()
      .eq("user_id", userId)
      .eq("category_id", categoryId)
      .eq("month", month)
    if (error) fail(error, "Could not remove the category budget.")
  },

  async insertSharedExpense(payload: SharedExpensePayload) {
    // Client ids on the expense and every participant make a retry safe:
    // rows that already reached Supabase are left as they are.
    const { error } = await supabase.from("shared_expenses").upsert(
      {
        id: payload.id,
        group_id: payload.groupId,
        created_by: payload.createdBy,
        paid_by: payload.paidBy,
        title: payload.title,
        description: payload.description,
        amount: payload.amount,
        currency: payload.currency,
        split_type: payload.splitType,
        category_id: payload.categoryId,
        expense_date: payload.expenseDate,
      },
      { onConflict: "id", ignoreDuplicates: true }
    )
    if (error) fail(error, "Could not save the shared expense.")

    for (const participant of payload.participants) {
      const { error: participantError } = await supabase
        .from("expense_participants")
        .upsert(
          {
            id: participant.id,
            expense_id: payload.id,
            user_id: participant.userId,
            amount_owed: participant.amountOwed,
            share_units: participant.shareUnits,
          },
          { onConflict: "id", ignoreDuplicates: true }
        )
      if (participantError) {
        fail(participantError, "Could not save the shared expense shares.")
      }
    }
  },
}
