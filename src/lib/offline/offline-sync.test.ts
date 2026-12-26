import assert from "node:assert/strict"
import test from "node:test"
import {
  enqueueCategoryBudget,
  enqueueCategoryBudgetDelete,
  enqueueDailyBudget,
  enqueueMonthlyBudget,
  enqueueSharedExpense,
  enqueueTransactionCreate,
  enqueueTransactionDelete,
  enqueueTransactionUpdate,
  requeueConflictAsCreate,
  requeueConflictKeepLocal,
  type QueueStore,
} from "./queue.ts"
import { processQueue, type SyncBackend } from "./sync-engine.ts"
import { deriveSyncStatus, SYNC_STATUS_LABEL } from "./status.ts"
import type {
  QueueItem,
  SharedExpensePayload,
  TransactionColumnsPayload,
  TransactionRow,
} from "./types.ts"

const USER = "user-1"
const NOW = "2026-12-25T10:00:00.000Z"

class MemoryQueue implements QueueStore {
  items = new Map<string, QueueItem>()

  async get(key: string) {
    const item = this.items.get(key)
    return item ? { ...item } : undefined
  }
  async put(item: QueueItem) {
    this.items.set(item.id, { ...item })
  }
  async delete(key: string) {
    this.items.delete(key)
  }
  async list(userId: string) {
    return [...this.items.values()]
      .filter((item) => item.userId === userId)
      .map((item) => ({ ...item }))
  }
}

function makeRow(
  id: string,
  overrides: Partial<TransactionRow> = {}
): TransactionRow {
  return {
    id,
    user_id: USER,
    title: "Coffee",
    amount: 25000,
    type: "expense",
    category_id: null,
    date: "2026-12-25",
    method: "upi",
    description: "",
    created_at: "2026-12-25T00:00:00.000Z",
    updated_at: "2026-12-25T00:00:00.000Z",
    ...overrides,
  }
}

function columns(title: string): TransactionColumnsPayload {
  return {
    title,
    amount: 30000,
    type: "expense",
    category_id: null,
    date: "2026-12-25",
    method: "upi",
    description: "",
  }
}

function makeBackend(initial: TransactionRow[] = []) {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]))
  const sharedExpenses = new Map<string, SharedExpensePayload>()
  const participants = new Map<string, { expenseId: string; userId: string }>()
  const calls = {
    insert: 0,
    update: 0,
    delete: 0,
    daily: [] as { date: string; amount: number }[],
    monthly: [] as { month: string; amount: number }[],
    category: [] as { categoryId: string; month: string; amount: number }[],
    categoryDelete: [] as { categoryId: string; month: string }[],
    shared: 0,
  }
  const state: {
    failNextInsert: "network" | "server" | null
    failNextInsertAfterWrite: boolean
    failNextSharedAfterWrite: boolean
  } = {
    failNextInsert: null,
    failNextInsertAfterWrite: false,
    failNextSharedAfterWrite: false,
  }
  let tick = 1
  const nextTime = () =>
    new Date(Date.UTC(2026, 11, 26, 0, 0, tick++)).toISOString()

  const backend: SyncBackend = {
    async insertTransaction(row) {
      calls.insert += 1
      if (state.failNextInsert === "network") {
        state.failNextInsert = null
        throw new Error("Failed to fetch")
      }
      if (state.failNextInsert === "server") {
        state.failNextInsert = null
        throw new Error("Spendly refused this change.")
      }
      const existing = rows.get(row.id)
      if (existing) return { row: { ...existing }, duplicate: true }
      const saved = { ...row, updated_at: nextTime() }
      rows.set(saved.id, saved)
      if (state.failNextInsertAfterWrite) {
        state.failNextInsertAfterWrite = false
        throw new Error("Failed to fetch")
      }
      return { row: { ...saved }, duplicate: false }
    },
    async updateTransaction(userId, id, updateColumns, baseUpdatedAt) {
      calls.update += 1
      const existing = rows.get(id)
      if (!existing || existing.user_id !== userId) {
        return { kind: "conflict", serverRow: null }
      }
      if (existing.updated_at !== baseUpdatedAt) {
        return { kind: "conflict", serverRow: { ...existing } }
      }
      const saved = {
        ...existing,
        ...updateColumns,
        updated_at: nextTime(),
      }
      rows.set(id, saved)
      return { kind: "updated", row: { ...saved } }
    },
    async deleteTransaction(userId, id, baseUpdatedAt) {
      calls.delete += 1
      const existing = rows.get(id)
      if (!existing || existing.user_id !== userId) {
        return { kind: "deleted" }
      }
      if (existing.updated_at !== baseUpdatedAt) {
        return { kind: "conflict", serverRow: { ...existing } }
      }
      rows.delete(id)
      return { kind: "deleted" }
    },
    async getTransaction(userId, id) {
      const existing = rows.get(id)
      return existing && existing.user_id === userId ? { ...existing } : null
    },
    async upsertDailyBudget(_userId, date, amount) {
      calls.daily.push({ date, amount })
    },
    async upsertMonthlyBudget(_userId, month, amount) {
      calls.monthly.push({ month, amount })
    },
    async upsertCategoryBudget(_userId, categoryId, month, amount) {
      calls.category.push({ categoryId, month, amount })
    },
    async deleteCategoryBudget(_userId, categoryId, month) {
      calls.categoryDelete.push({ categoryId, month })
    },
    async insertSharedExpense(payload) {
      calls.shared += 1
      if (!sharedExpenses.has(payload.id)) {
        sharedExpenses.set(payload.id, payload)
        for (const participant of payload.participants) {
          participants.set(participant.id, {
            expenseId: payload.id,
            userId: participant.userId,
          })
        }
      }
      if (state.failNextSharedAfterWrite) {
        state.failNextSharedAfterWrite = false
        throw new Error("Failed to fetch")
      }
    },
  }

  return { backend, rows, sharedExpenses, participants, calls, state }
}

async function run(
  queue: MemoryQueue,
  backend: SyncBackend,
  online = true
) {
  return processQueue({
    userId: USER,
    store: queue,
    backend,
    isOnline: () => online,
    now: () => NOW,
  })
}

test("new transaction is queued offline and syncs when the connection returns", async () => {
  const queue = new MemoryQueue()
  const { backend, rows, calls } = makeBackend()
  const row = makeRow("11111111-1111-4111-8111-111111111111")

  await enqueueTransactionCreate(queue, USER, row, NOW)
  assert.equal((await queue.list(USER)).length, 1)
  assert.equal((await queue.list(USER))[0].status, "pending")

  const offline = await run(queue, backend, false)
  assert.equal(offline.synced, 0)
  assert.equal(offline.remaining, 1)
  assert.equal(calls.insert, 0)
  assert.equal(rows.size, 0)

  const online = await run(queue, backend, true)
  assert.equal(online.synced, 1)
  assert.equal(online.remaining, 0)
  assert.equal(calls.insert, 1)
  assert.equal(rows.size, 1)
  assert.equal((await queue.list(USER)).length, 0)
})

test("retry after a lost reply does not create a duplicate transaction", async () => {
  const queue = new MemoryQueue()
  const { backend, rows, state } = makeBackend()
  const row = makeRow("22222222-2222-4222-8222-222222222222")

  await enqueueTransactionCreate(queue, USER, row, NOW)
  state.failNextInsertAfterWrite = true

  const first = await run(queue, backend)
  assert.equal(first.failed, 1)
  assert.equal(first.remaining, 1)
  assert.equal(rows.size, 1)

  const second = await run(queue, backend)
  assert.equal(second.synced, 1)
  assert.equal(second.remaining, 0)
  const synced = second.outcomes[0]
  assert.equal(synced.kind, "synced")
  if (synced.kind === "synced") assert.equal(synced.duplicate, true)
  assert.equal(rows.size, 1)
})

test("an edit to an unsynced transaction merges into its pending create", async () => {
  const queue = new MemoryQueue()
  const { backend, rows, calls } = makeBackend()
  const row = makeRow("33333333-3333-4333-8333-333333333333")

  await enqueueTransactionCreate(queue, USER, row, NOW)
  await enqueueTransactionUpdate(
    queue,
    USER,
    row.id,
    columns("Coffee with milk"),
    null,
    NOW
  )

  const queued = await queue.list(USER)
  assert.equal(queued.length, 1)
  assert.equal(queued[0].op, "create")
  assert.equal((queued[0].payload as TransactionRow).title, "Coffee with milk")

  await run(queue, backend)
  assert.equal(calls.insert, 1)
  assert.equal(calls.update, 0)
  assert.equal(rows.get(row.id)?.title, "Coffee with milk")
})

test("deleting an unsynced transaction cancels the queued create", async () => {
  const queue = new MemoryQueue()
  const { backend, calls } = makeBackend()
  const row = makeRow("44444444-4444-4444-8444-444444444444")

  await enqueueTransactionCreate(queue, USER, row, NOW)
  const result = await enqueueTransactionDelete(queue, USER, row.id, NOW)
  assert.equal(result.enqueued, false)
  assert.equal((await queue.list(USER)).length, 0)

  await run(queue, backend)
  assert.equal(calls.insert, 0)
  assert.equal(calls.delete, 0)
})

test("a conflicting edit does not overwrite the server row", async () => {
  const queue = new MemoryQueue()
  const base = makeRow("55555555-5555-4555-8555-555555555555")
  const { backend, rows } = makeBackend([base])
  rows.set(base.id, {
    ...base,
    title: "Other device edit",
    updated_at: "2026-12-25T12:00:00.000Z",
  })

  await enqueueTransactionUpdate(
    queue,
    USER,
    base.id,
    columns("My offline edit"),
    base.updated_at,
    NOW
  )
  const result = await run(queue, backend)
  assert.equal(result.conflicts, 1)
  assert.equal(result.remaining, 1)
  assert.equal(rows.get(base.id)?.title, "Other device edit")

  const [item] = await queue.list(USER)
  assert.equal(item.status, "conflict")
  assert.equal(item.serverRow?.title, "Other device edit")

  // The user picks "Keep mine".
  await requeueConflictKeepLocal(queue, item, NOW)
  const retry = await run(queue, backend)
  assert.equal(retry.synced, 1)
  assert.equal(retry.remaining, 0)
  assert.equal(rows.get(base.id)?.title, "My offline edit")
})

test("a conflict with a deleted server row can be saved as a new row", async () => {
  const queue = new MemoryQueue()
  const base = makeRow("66666666-6666-4666-8666-666666666666")
  const { backend, rows } = makeBackend([])

  await enqueueTransactionUpdate(
    queue,
    USER,
    base.id,
    columns("Still here"),
    base.updated_at,
    NOW
  )
  const result = await run(queue, backend)
  assert.equal(result.conflicts, 1)
  const [item] = await queue.list(USER)
  assert.equal(item.status, "conflict")
  assert.equal(item.serverRow, null)

  await requeueConflictAsCreate(queue, item, {
    ...base,
    title: "Still here",
  })
  const retry = await run(queue, backend)
  assert.equal(retry.synced, 1)
  assert.equal(rows.size, 1)
  assert.equal(rows.get(base.id)?.title, "Still here")
})

test("a delete of a row that changed on the server does not delete it silently", async () => {
  const queue = new MemoryQueue()
  const base = makeRow("77777777-7777-4777-8777-777777777777")
  const { backend, rows } = makeBackend([base])
  rows.set(base.id, {
    ...base,
    updated_at: "2026-12-25T13:00:00.000Z",
  })

  await enqueueTransactionDelete(queue, USER, base.id, base.updated_at, NOW)
  const result = await run(queue, backend)
  assert.equal(result.conflicts, 1)
  assert.equal(rows.has(base.id), true)

  const [item] = await queue.list(USER)
  await requeueConflictKeepLocal(queue, item, NOW)
  const retry = await run(queue, backend)
  assert.equal(retry.synced, 1)
  assert.equal(rows.has(base.id), false)
})

test("a failed change stays queued and succeeds on retry", async () => {
  const queue = new MemoryQueue()
  const { backend, rows, state } = makeBackend()
  const row = makeRow("88888888-8888-4888-8888-888888888888")
  await enqueueTransactionCreate(queue, USER, row, NOW)
  state.failNextInsert = "server"

  const first = await run(queue, backend)
  assert.equal(first.failed, 1)
  const [failedItem] = await queue.list(USER)
  assert.equal(failedItem.status, "failed")
  assert.equal(failedItem.lastError, "Spendly refused this change.")
  assert.equal(failedItem.attempts, 1)
  assert.equal(rows.size, 0)

  const second = await run(queue, backend)
  assert.equal(second.synced, 1)
  assert.equal(second.remaining, 0)
  assert.equal(rows.size, 1)
})

test("a network error stops the run and keeps later changes pending", async () => {
  const queue = new MemoryQueue()
  const { backend, rows, state } = makeBackend()
  const firstRow = makeRow("99999999-9999-4999-8999-999999999999")
  const secondRow = makeRow("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
    title: "Bus ticket",
  })
  await enqueueTransactionCreate(queue, USER, firstRow, NOW)
  await enqueueTransactionCreate(queue, USER, secondRow, NOW)
  state.failNextInsert = "network"

  const result = await run(queue, backend)
  assert.equal(result.failed, 1)
  assert.equal(result.offline, true)
  assert.equal(result.remaining, 2)
  assert.equal(rows.size, 0)

  const items = await queue.list(USER)
  const failed = items.find((item) => item.status === "failed")
  const pending = items.find((item) => item.status === "pending")
  assert.ok(failed)
  assert.ok(pending)

  const retry = await run(queue, backend)
  assert.equal(retry.synced, 2)
  assert.equal(retry.remaining, 0)
  assert.equal(rows.size, 2)
})

test("budget changes merge into one item per period and sync", async () => {
  const queue = new MemoryQueue()
  const { backend, calls } = makeBackend()

  await enqueueDailyBudget(queue, USER, "2026-12-25", 1000, NOW)
  await enqueueDailyBudget(queue, USER, "2026-12-25", 2000, NOW)
  await enqueueMonthlyBudget(queue, USER, "2026-12-01", 50000, NOW)
  await enqueueCategoryBudget(queue, USER, "cat-food", "2026-12-01", 5000, NOW)
  await enqueueCategoryBudget(queue, USER, "cat-food", "2026-12-01", 7000, NOW)
  await enqueueCategoryBudgetDelete(queue, USER, "cat-food", "2026-12-01", NOW)

  const items = await queue.list(USER)
  assert.equal(items.filter((item) => item.entity === "daily_budget").length, 1)
  assert.equal(
    items.filter((item) => item.entity === "category_budget").length,
    1
  )
  const categoryItem = items.find(
    (item) => item.entity === "category_budget"
  )
  assert.equal(categoryItem?.op, "delete")

  const result = await run(queue, backend)
  assert.equal(result.synced, 3)
  assert.equal(result.remaining, 0)
  assert.deepEqual(calls.daily, [{ date: "2026-12-25", amount: 2000 }])
  assert.deepEqual(calls.monthly, [{ month: "2026-12-01", amount: 50000 }])
  assert.deepEqual(calls.category, [])
  assert.deepEqual(calls.categoryDelete, [
    { categoryId: "cat-food", month: "2026-12-01" },
  ])
})

test("an offline shared expense syncs once after a lost reply", async () => {
  const queue = new MemoryQueue()
  const { backend, sharedExpenses, participants, state } = makeBackend()
  const payload: SharedExpensePayload = {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    groupId: "group-1",
    createdBy: USER,
    title: "Dinner",
    description: "",
    amount: 60000,
    currency: "INR",
    splitType: "equal",
    categoryId: null,
    expenseDate: "2026-12-25",
    paidBy: USER,
    participants: [
      {
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        userId: USER,
        amountOwed: 30000,
        shareUnits: null,
      },
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        userId: "user-2",
        amountOwed: 30000,
        shareUnits: null,
      },
    ],
  }
  await enqueueSharedExpense(queue, USER, payload, NOW)
  state.failNextSharedAfterWrite = true

  const first = await run(queue, backend)
  assert.equal(first.failed, 1)
  assert.equal(first.remaining, 1)
  assert.equal(sharedExpenses.size, 1)

  const second = await run(queue, backend)
  assert.equal(second.synced, 1)
  assert.equal(second.remaining, 0)
  assert.equal(sharedExpenses.size, 1)
  assert.equal(participants.size, 2)
})

test("sync status shows each required state", () => {
  assert.equal(SYNC_STATUS_LABEL.online, "Online")
  assert.equal(SYNC_STATUS_LABEL.offline, "Offline")
  assert.equal(SYNC_STATUS_LABEL.syncing, "Syncing")
  assert.equal(SYNC_STATUS_LABEL.pending, "Changes pending")
  assert.equal(SYNC_STATUS_LABEL.failed, "Sync failed")

  assert.equal(
    deriveSyncStatus({
      online: true,
      syncing: false,
      pendingCount: 0,
      failedCount: 0,
      conflictCount: 0,
    }),
    "online"
  )
  assert.equal(
    deriveSyncStatus({
      online: false,
      syncing: false,
      pendingCount: 0,
      failedCount: 0,
      conflictCount: 0,
    }),
    "offline"
  )
  assert.equal(
    deriveSyncStatus({
      online: true,
      syncing: true,
      pendingCount: 2,
      failedCount: 1,
      conflictCount: 0,
    }),
    "syncing"
  )
  assert.equal(
    deriveSyncStatus({
      online: true,
      syncing: false,
      pendingCount: 2,
      failedCount: 0,
      conflictCount: 0,
    }),
    "pending"
  )
  assert.equal(
    deriveSyncStatus({
      online: true,
      syncing: false,
      pendingCount: 0,
      failedCount: 1,
      conflictCount: 0,
    }),
    "failed"
  )
  assert.equal(
    deriveSyncStatus({
      online: true,
      syncing: false,
      pendingCount: 0,
      failedCount: 0,
      conflictCount: 1,
    }),
    "failed"
  )
})
