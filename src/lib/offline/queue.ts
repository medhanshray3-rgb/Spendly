import type {
  QueueItem,
  SharedExpenseParticipantPayload,
  SharedExpensePayload,
  SyncEntity,
  TransactionColumnsPayload,
  TransactionRow,
} from "./types.ts"

/*
 * Offline change queue.
 *
 * One queue item exists for each record (key = user + entity + record id).
 * Repeated edits merge into the same item, so a reconnect sends only the
 * latest change. All functions accept a QueueStore, which keeps this module
 * free of browser APIs and easy to test.
 */

export type QueueStore = {
  get(key: string): Promise<QueueItem | undefined>
  put(item: QueueItem): Promise<void>
  delete(key: string): Promise<void>
  list(userId: string): Promise<QueueItem[]>
}

export function queueKey(
  userId: string,
  entity: SyncEntity,
  entityId: string
): string {
  return `${userId}|${entity}|${entityId}`
}

function emptyItem(input: {
  userId: string
  entity: SyncEntity
  entityId: string
  op: QueueItem["op"]
  payload: unknown
  baseUpdatedAt: string | null
  now: string
  createdAt?: string
}): QueueItem {
  return {
    id: queueKey(input.userId, input.entity, input.entityId),
    userId: input.userId,
    entity: input.entity,
    entityId: input.entityId,
    op: input.op,
    payload: input.payload,
    baseUpdatedAt: input.baseUpdatedAt,
    createdAt: input.createdAt ?? input.now,
    updatedAt: input.now,
    attempts: 0,
    status: "pending",
    lastError: null,
  }
}

export async function getQueueItem(
  store: QueueStore,
  key: string
): Promise<QueueItem | undefined> {
  return store.get(key)
}

export async function listUserQueue(
  store: QueueStore,
  userId: string
): Promise<QueueItem[]> {
  const items = await store.list(userId)
  return items
    .filter((item) => item.userId === userId)
    .sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
    )
}

// --- Transactions -------------------------------------------------------------

export async function enqueueTransactionCreate(
  store: QueueStore,
  userId: string,
  row: TransactionRow,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  const existing = await store.get(queueKey(userId, "transaction", row.id))
  const item = emptyItem({
    userId,
    entity: "transaction",
    entityId: row.id,
    op: "create",
    payload: { ...row, user_id: userId },
    baseUpdatedAt: null,
    now,
    createdAt: existing?.createdAt,
  })
  await store.put(item)
  return item
}

/**
 * Queue an edit. If the transaction was created offline and has not reached
 * Supabase yet, the edit is merged into the pending create.
 */
export async function enqueueTransactionUpdate(
  store: QueueStore,
  userId: string,
  id: string,
  columns: TransactionColumnsPayload,
  baseUpdatedAt: string | null,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  const key = queueKey(userId, "transaction", id)
  const existing = await store.get(key)

  if (existing && existing.op === "create") {
    const row = existing.payload as TransactionRow
    const item: QueueItem = {
      ...existing,
      payload: { ...row, ...columns, updated_at: now },
      status: "pending",
      lastError: null,
      serverRow: undefined,
      updatedAt: now,
      attempts: 0,
    }
    await store.put(item)
    return item
  }

  const item = emptyItem({
    userId,
    entity: "transaction",
    entityId: id,
    op: "update",
    payload: columns,
    baseUpdatedAt: existing?.baseUpdatedAt ?? baseUpdatedAt,
    now,
    createdAt: existing?.createdAt,
  })
  await store.put(item)
  return item
}

/**
 * Queue a delete. If the transaction was created offline and never synced,
 * the pending create is removed instead, so nothing is sent to the server.
 */
export async function enqueueTransactionDelete(
  store: QueueStore,
  userId: string,
  id: string,
  baseUpdatedAt: string | null,
  now: string = new Date().toISOString()
): Promise<{ enqueued: boolean; item: QueueItem | null }> {
  const key = queueKey(userId, "transaction", id)
  const existing = await store.get(key)

  if (existing && existing.op === "create") {
    await store.delete(existing.id)
    return { enqueued: false, item: null }
  }

  const item = emptyItem({
    userId,
    entity: "transaction",
    entityId: id,
    op: "delete",
    payload: null,
    baseUpdatedAt: existing?.baseUpdatedAt ?? baseUpdatedAt,
    now,
    createdAt: existing?.createdAt,
  })
  await store.put(item)
  return { enqueued: true, item }
}

// --- Budgets ------------------------------------------------------------------

async function enqueueBudgetUpsert(
  store: QueueStore,
  userId: string,
  entity: "daily_budget" | "monthly_budget" | "category_budget",
  entityId: string,
  payload: unknown,
  now: string
): Promise<QueueItem> {
  const existing = await store.get(queueKey(userId, entity, entityId))
  const item = emptyItem({
    userId,
    entity,
    entityId,
    op: "upsert",
    payload,
    baseUpdatedAt: null,
    now,
    createdAt: existing?.createdAt,
  })
  await store.put(item)
  return item
}

export function enqueueDailyBudget(
  store: QueueStore,
  userId: string,
  date: string,
  amount: number,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  return enqueueBudgetUpsert(
    store,
    userId,
    "daily_budget",
    date,
    { date, amount },
    now
  )
}

export function enqueueMonthlyBudget(
  store: QueueStore,
  userId: string,
  month: string,
  amount: number,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  return enqueueBudgetUpsert(
    store,
    userId,
    "monthly_budget",
    month,
    { month, amount },
    now
  )
}

export function categoryBudgetId(categoryId: string, month: string): string {
  return `${categoryId}|${month}`
}

export function enqueueCategoryBudget(
  store: QueueStore,
  userId: string,
  categoryId: string,
  month: string,
  amount: number,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  return enqueueBudgetUpsert(
    store,
    userId,
    "category_budget",
    categoryBudgetId(categoryId, month),
    { categoryId, month, amount },
    now
  )
}

export async function enqueueCategoryBudgetDelete(
  store: QueueStore,
  userId: string,
  categoryId: string,
  month: string,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  const entityId = categoryBudgetId(categoryId, month)
  const existing = await store.get(queueKey(userId, "category_budget", entityId))
  const item = emptyItem({
    userId,
    entity: "category_budget",
    entityId,
    op: "delete",
    payload: { categoryId, month },
    baseUpdatedAt: null,
    now,
    createdAt: existing?.createdAt,
  })
  await store.put(item)
  return item
}

// --- Shared expenses ----------------------------------------------------------

export function makeSharedExpenseParticipants(
  participants: {
    userId: string
    amountOwed: number
    shareUnits: number | null
  }[],
  makeId: () => string
): SharedExpenseParticipantPayload[] {
  return participants.map((participant) => ({
    id: makeId(),
    userId: participant.userId,
    amountOwed: participant.amountOwed,
    shareUnits: participant.shareUnits,
  }))
}

export async function enqueueSharedExpense(
  store: QueueStore,
  userId: string,
  payload: SharedExpensePayload,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  const existing = await store.get(
    queueKey(userId, "shared_expense", payload.id)
  )
  const item = emptyItem({
    userId,
    entity: "shared_expense",
    entityId: payload.id,
    op: "create",
    payload: { ...payload, createdBy: userId },
    baseUpdatedAt: null,
    now,
    createdAt: existing?.createdAt,
  })
  await store.put(item)
  return item
}

// --- Conflict handling --------------------------------------------------------

/**
 * User chose "Keep mine" for a conflict where the server row still exists.
 * The queued change is retried against the current server version.
 */
export async function requeueConflictKeepLocal(
  store: QueueStore,
  item: QueueItem,
  now: string = new Date().toISOString()
): Promise<QueueItem | null> {
  if (!item.serverRow) return null
  const next: QueueItem = {
    ...item,
    baseUpdatedAt: item.serverRow.updated_at,
    status: "pending",
    lastError: null,
    serverRow: undefined,
    updatedAt: now,
    attempts: 0,
  }
  await store.put(next)
  return next
}

/**
 * User chose "Keep mine" after the row was deleted on the server.
 * The local row is queued again as a new create with the same id.
 */
export async function requeueConflictAsCreate(
  store: QueueStore,
  item: QueueItem,
  row: TransactionRow,
  now: string = new Date().toISOString()
): Promise<QueueItem> {
  const next: QueueItem = {
    ...item,
    op: "create",
    payload: { ...row, user_id: item.userId },
    baseUpdatedAt: null,
    status: "pending",
    lastError: null,
    serverRow: undefined,
    updatedAt: now,
    attempts: 0,
  }
  await store.put(next)
  return next
}
