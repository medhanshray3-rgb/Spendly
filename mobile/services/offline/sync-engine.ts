import type {
  QueueItem,
  TransactionColumnsPayload,
  TransactionRow,
} from "./types.ts"
import type { QueueStore } from "./queue.ts"
import { listUserQueue } from "./queue.ts"

/*
 * Offline sync engine for the mobile app.
 *
 * It walks the pending queue in order and sends each change to a backend.
 * - Creates use a client-generated id, so a retry after a lost reply cannot
 *   make a duplicate row.
 * - Updates and deletes only apply when the server row still has the
 *   updated_at the edit was based on. If it changed, the item becomes a
 *   conflict and the server copy is kept untouched for the user to review.
 * - A network failure stops the run and marks the item as failed. It is
 *   tried again on the next sync or reconnect.
 */

export type SyncBackend = {
  insertTransaction(
    row: TransactionRow
  ): Promise<{ row: TransactionRow; duplicate: boolean }>
  updateTransaction(
    userId: string,
    id: string,
    columns: TransactionColumnsPayload,
    baseUpdatedAt: string
  ): Promise<
    | { kind: "updated"; row: TransactionRow }
    | { kind: "conflict"; serverRow: TransactionRow | null }
  >
  deleteTransaction(
    userId: string,
    id: string,
    baseUpdatedAt: string
  ): Promise<
    | { kind: "deleted" }
    | { kind: "conflict"; serverRow: TransactionRow | null }
  >
  getTransaction(userId: string, id: string): Promise<TransactionRow | null>
  upsertDailyBudget(userId: string, date: string, amount: number): Promise<void>
  upsertMonthlyBudget(userId: string, month: string, amount: number): Promise<void>
  upsertCategoryBudget(
    userId: string,
    categoryId: string,
    month: string,
    amount: number
  ): Promise<void>
  deleteCategoryBudget(
    userId: string,
    categoryId: string,
    month: string
  ): Promise<void>
  savePreferences(
    userId: string,
    preferences: {
      currency: string
      notifyBudgetWarnings: boolean
      notifyGroupActivity: boolean
      notifyWeeklySummary: boolean
    }
  ): Promise<void>
}

export type SyncItemOutcome =
  | {
      kind: "synced"
      item: QueueItem
      row?: TransactionRow
      duplicate?: boolean
    }
  | { kind: "failed"; item: QueueItem; error: string; network: boolean }
  | {
      kind: "conflict"
      item: QueueItem
      serverRow: TransactionRow | null
      message: string
    }

export type ProcessQueueResult = {
  synced: number
  failed: number
  conflicts: number
  /** Items that still sit in the queue after this run. */
  remaining: number
  /** True when the run stopped because the network went away. */
  offline: boolean
  outcomes: SyncItemOutcome[]
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return "Sync failed."
}

export function isNetworkError(error: unknown): boolean {
  const message = errorMessage(error)
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|err_network|offline|timed out|timeout/i.test(
    message
  )
}

type AppliedItem =
  | { kind: "done"; row?: TransactionRow; duplicate?: boolean }
  | { kind: "conflict"; serverRow: TransactionRow | null; message: string }

async function applyItem(
  item: QueueItem,
  backend: SyncBackend
): Promise<AppliedItem> {
  const userId = item.userId

  if (item.entity === "transaction") {
    if (item.op === "create") {
      const row = item.payload as TransactionRow
      const result = await backend.insertTransaction({
        ...row,
        user_id: userId,
      })
      return { kind: "done", row: result.row, duplicate: result.duplicate }
    }

    if (item.op === "update") {
      if (!item.baseUpdatedAt) {
        const serverRow = await backend.getTransaction(userId, item.entityId)
        return {
          kind: "conflict",
          serverRow,
          message:
            "Spendly could not confirm the saved version. Choose which copy to keep.",
        }
      }
      const result = await backend.updateTransaction(
        userId,
        item.entityId,
        item.payload as TransactionColumnsPayload,
        item.baseUpdatedAt
      )
      if (result.kind === "updated") {
        return { kind: "done", row: result.row }
      }
      return {
        kind: "conflict",
        serverRow: result.serverRow,
        message: result.serverRow
          ? "This transaction changed on another device after you edited it here."
          : "This transaction was deleted on another device after you edited it here.",
      }
    }

    if (!item.baseUpdatedAt) {
      const serverRow = await backend.getTransaction(userId, item.entityId)
      return {
        kind: "conflict",
        serverRow,
        message:
          "Spendly could not confirm the saved version. Choose which copy to keep.",
      }
    }
    const result = await backend.deleteTransaction(
      userId,
      item.entityId,
      item.baseUpdatedAt
    )
    if (result.kind === "deleted") return { kind: "done" }
    return {
      kind: "conflict",
      serverRow: result.serverRow,
      message: result.serverRow
        ? "This transaction changed on another device after you deleted it here."
        : "Spendly could not check the saved version. Choose which copy to keep.",
    }
  }

  if (item.entity === "daily_budget") {
    const payload = item.payload as { date: string; amount: number }
    await backend.upsertDailyBudget(userId, payload.date, payload.amount)
    return { kind: "done" }
  }

  if (item.entity === "monthly_budget") {
    const payload = item.payload as { month: string; amount: number }
    await backend.upsertMonthlyBudget(userId, payload.month, payload.amount)
    return { kind: "done" }
  }

  if (item.entity === "category_budget") {
    const payload = item.payload as {
      categoryId: string
      month: string
      amount?: number
    }
    if (item.op === "delete") {
      await backend.deleteCategoryBudget(
        userId,
        payload.categoryId,
        payload.month
      )
      return { kind: "done" }
    }
    await backend.upsertCategoryBudget(
      userId,
      payload.categoryId,
      payload.month,
      payload.amount ?? 0
    )
    return { kind: "done" }
  }

  if (item.entity === "preferences") {
    await backend.savePreferences(
      userId,
      item.payload as {
        currency: string
        notifyBudgetWarnings: boolean
        notifyGroupActivity: boolean
        notifyWeeklySummary: boolean
      }
    )
    return { kind: "done" }
  }

  throw new Error("Unknown change type.")
}

export async function processQueue(input: {
  userId: string
  store: QueueStore
  backend: SyncBackend
  isOnline?: () => boolean
  now?: () => string
  onOutcome?: (outcome: SyncItemOutcome) => void | Promise<void>
}): Promise<ProcessQueueResult> {
  const { userId, store, backend } = input
  const isOnline = input.isOnline ?? (() => true)
  const now = input.now ?? (() => new Date().toISOString())

  const items = await listUserQueue(store, userId)
  const outcomes: SyncItemOutcome[] = []
  let synced = 0
  let failed = 0
  let conflicts = 0
  let offline = false

  for (const item of items) {
    // Conflicts wait for the user to pick a copy.
    if (item.status === "conflict") continue
    if (!isOnline()) {
      offline = true
      break
    }

    try {
      const applied = await applyItem(item, backend)
      if (applied.kind === "conflict") {
        const stored: QueueItem = {
          ...item,
          status: "conflict",
          serverRow: applied.serverRow,
          lastError: applied.message,
          attempts: item.attempts + 1,
          updatedAt: now(),
        }
        await store.put(stored)
        conflicts += 1
        const outcome: SyncItemOutcome = {
          kind: "conflict",
          item: stored,
          serverRow: applied.serverRow,
          message: applied.message,
        }
        outcomes.push(outcome)
        await input.onOutcome?.(outcome)
        continue
      }

      await store.delete(item.id)
      synced += 1
      const outcome: SyncItemOutcome = {
        kind: "synced",
        item,
        row: applied.row,
        duplicate: applied.duplicate,
      }
      outcomes.push(outcome)
      await input.onOutcome?.(outcome)
    } catch (caught) {
      const network = isNetworkError(caught)
      const message = network
        ? "Could not reach Spendly. This change will sync when you are online."
        : errorMessage(caught)
      const stored: QueueItem = {
        ...item,
        status: "failed",
        attempts: item.attempts + 1,
        lastError: message,
        updatedAt: now(),
      }
      await store.put(stored)
      failed += 1
      const outcome: SyncItemOutcome = {
        kind: "failed",
        item: stored,
        error: message,
        network,
      }
      outcomes.push(outcome)
      await input.onOutcome?.(outcome)
      if (network) {
        offline = true
        break
      }
    }
  }

  const remaining = (await store.list(userId)).filter(
    (item) => item.userId === userId
  ).length

  return { synced, failed, conflicts, remaining, offline, outcomes }
}
