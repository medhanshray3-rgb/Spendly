import type { Transaction } from "@/lib/transactions"
import type { Preferences } from "@/lib/preferences"
import type { BudgetState } from "@/lib/budget"
import type { CategoryRow, DbPaymentMethod, TransactionRow } from "@/lib/data/mappers"

/*
 * Shared types for the offline layer.
 * Only type imports are used here, so the test runner can load the queue
 * and sync engine without the browser modules.
 */

export type SyncStatus = "online" | "offline" | "syncing" | "pending" | "failed"

export type QueueStatus = "pending" | "failed" | "conflict"

export type SyncEntity =
  | "transaction"
  | "daily_budget"
  | "monthly_budget"
  | "category_budget"
  | "shared_expense"

export type SyncOp = "create" | "update" | "delete" | "upsert"

/** Columns the app writes to a transaction row in Supabase. */
export type TransactionColumnsPayload = {
  title: string
  amount: number
  type: Transaction["type"]
  category_id: string | null
  date: string
  method: DbPaymentMethod
  description: string
}

export type SharedExpenseParticipantPayload = {
  id: string
  userId: string
  amountOwed: number
  shareUnits: number | null
}

export type SharedExpensePayload = {
  id: string
  groupId: string
  createdBy: string
  title: string
  description: string
  amount: number
  currency: string
  splitType: "equal" | "exact" | "percentage" | "shares"
  categoryId: string | null
  expenseDate: string
  paidBy: string
  participants: SharedExpenseParticipantPayload[]
}

export type QueueItem = {
  /** `userId|entity|entityId` — one item per record, so edits merge. */
  id: string
  userId: string
  entity: SyncEntity
  entityId: string
  op: SyncOp
  payload: unknown
  /** Server updated_at the local edit was made against (transactions only). */
  baseUpdatedAt: string | null
  createdAt: string
  updatedAt: string
  attempts: number
  status: QueueStatus
  lastError: string | null
  /** Server copy kept when a conflict is found. Null when it was deleted. */
  serverRow?: TransactionRow | null
}

/** Everything stored in IndexedDB for one signed-in user. */
export type UserSnapshot = {
  userId: string
  transactions: Transaction[]
  /** Last known server updated_at for each transaction id. */
  transactionUpdatedAt: Record<string, string>
  budgetState: BudgetState
  categories: CategoryRow[]
  preferences: Preferences
  unreadNotifications: number
  savedAt: string
}

export type { TransactionRow }
