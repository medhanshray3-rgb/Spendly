import type { DbPaymentMethod } from "../mappers"

/*
 * Shared types for the mobile offline layer.
 * Only type imports are used here, so the test runner can load the queue and
 * sync engine without React Native modules.
 */

export type SyncStatus = "online" | "offline" | "syncing" | "pending" | "failed"

export type QueueStatus = "pending" | "failed" | "conflict"

/** Sync state kept next to each local transaction row. */
export type LocalSyncState = "synced" | "pending" | "failed" | "conflict"

export type SyncEntity =
  | "transaction"
  | "daily_budget"
  | "monthly_budget"
  | "category_budget"
  | "preferences"

export type SyncOp = "create" | "update" | "delete" | "upsert"

/** Mirror of one Supabase transactions row. Amounts are integer minor units. */
export type TransactionRow = {
  id: string
  user_id: string
  title: string
  amount: number
  type: "expense" | "income"
  category_id: string | null
  date: string
  method: DbPaymentMethod
  description: string
  created_at: string
  updated_at: string
}

/** Columns the app writes to a transaction row in Supabase. */
export type TransactionColumnsPayload = {
  title: string
  amount: number
  type: "expense" | "income"
  category_id: string | null
  date: string
  method: DbPaymentMethod
  description: string
}

export type QueueItem = {
  /** `userId|entity|entityId` — one item per record, so repeated edits merge. */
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

/** A transaction row stored in SQLite with its local sync state. */
export type LocalTransaction = TransactionRow & { sync_status: LocalSyncState }
