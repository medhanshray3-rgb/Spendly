import * as Crypto from "expo-crypto"
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite"
import {
  DEFAULT_PREFERENCES,
  type Preferences,
} from "../../../shared/types/preferences"
import { isCurrencyCode } from "../../../shared/utils/money"
import type {
  CategoryBudgetRow,
  CategoryRow,
  DailyBudgetRow,
  MonthlyBudgetRow,
} from "../mappers"
import type { QueueStore } from "./queue.ts"
import type {
  LocalSyncState,
  LocalTransaction,
  QueueItem,
  TransactionColumnsPayload,
  TransactionRow,
} from "./types.ts"

/*
 * SQLite offline store for Spendly mobile.
 *
 * The database file is `spendly.db` in the app's private storage folder.
 * It holds:
 *   transactions, daily_budgets, monthly_budgets, category_budgets,
 *   user_preferences  — the last data loaded from Supabase plus local changes
 *   categories        — built-in and custom categories (read-only copy)
 *   sync_queue        — changes that still have to reach Supabase
 *   meta              — last sync time per user
 *
 * Every row carries the signed-in user id, and the app only reads rows for the
 * current session. Explicit sign out deletes every row (clearAllLocalData).
 * Money stays in integer minor units, the same as Supabase and the web app.
 */

const DB_NAME = "spendly.db"
const SCHEMA_VERSION = 1

let dbPromise: Promise<SQLiteDatabase> | null = null

export function openOfflineDb(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await openDatabaseAsync(DB_NAME)
      await db.execAsync("PRAGMA journal_mode = WAL;")
      await migrate(db)
      return db
    })().catch((error) => {
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version"
  )
  const version = row?.user_version ?? 0
  if (version >= SCHEMA_VERSION) return

  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        name TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT 'tag',
        color TEXT NOT NULL DEFAULT '#A1A1AA',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        amount INTEGER NOT NULL,
        type TEXT NOT NULL,
        category_id TEXT,
        date TEXT NOT NULL,
        method TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'synced'
      );
      CREATE INDEX IF NOT EXISTS transactions_user_date_idx
        ON transactions (user_id, date DESC, created_at DESC);

      CREATE TABLE IF NOT EXISTS daily_budgets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        budget_date TEXT NOT NULL,
        amount INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (user_id, budget_date)
      );

      CREATE TABLE IF NOT EXISTS monthly_budgets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        month TEXT NOT NULL,
        amount INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (user_id, month)
      );

      CREATE TABLE IF NOT EXISTS category_budgets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        category_id TEXT NOT NULL,
        month TEXT NOT NULL,
        amount INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (user_id, category_id, month)
      );

      CREATE TABLE IF NOT EXISTS user_preferences (
        user_id TEXT PRIMARY KEY,
        currency TEXT NOT NULL,
        notify_budget_warnings INTEGER NOT NULL DEFAULT 1,
        notify_group_activity INTEGER NOT NULL DEFAULT 1,
        notify_weekly_summary INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        entity TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        op TEXT NOT NULL,
        payload TEXT,
        base_updated_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        last_error TEXT,
        server_row TEXT
      );
      CREATE INDEX IF NOT EXISTS sync_queue_user_idx
        ON sync_queue (user_id);

      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      PRAGMA user_version = 1;
    `)
  }
}

// --- Queue store --------------------------------------------------------------

type QueueRow = {
  id: string
  user_id: string
  entity: string
  entity_id: string
  op: string
  payload: string | null
  base_updated_at: string | null
  created_at: string
  updated_at: string
  attempts: number
  status: string
  last_error: string | null
  server_row: string | null
}

function parseJson<T>(raw: string | null): T | undefined {
  if (raw === null) return undefined
  try {
    return JSON.parse(raw) as T
  } catch {
    return undefined
  }
}

function toQueueItem(row: QueueRow): QueueItem {
  const serverRow = parseJson<TransactionRow | null>(row.server_row)
  return {
    id: row.id,
    userId: row.user_id,
    entity: row.entity as QueueItem["entity"],
    entityId: row.entity_id,
    op: row.op as QueueItem["op"],
    payload: parseJson<unknown>(row.payload) ?? null,
    baseUpdatedAt: row.base_updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    attempts: row.attempts,
    status: row.status as QueueItem["status"],
    lastError: row.last_error,
    ...(serverRow !== undefined ? { serverRow } : {}),
  }
}

export const offlineQueueStore: QueueStore = {
  async get(key: string): Promise<QueueItem | undefined> {
    const db = await openOfflineDb()
    const row = await db.getFirstAsync<QueueRow>(
      "SELECT * FROM sync_queue WHERE id = ?",
      key
    )
    return row ? toQueueItem(row) : undefined
  },

  async put(item: QueueItem): Promise<void> {
    const db = await openOfflineDb()
    await db.runAsync(
      `INSERT INTO sync_queue
         (id, user_id, entity, entity_id, op, payload, base_updated_at,
          created_at, updated_at, attempts, status, last_error, server_row)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         entity = excluded.entity,
         entity_id = excluded.entity_id,
         op = excluded.op,
         payload = excluded.payload,
         base_updated_at = excluded.base_updated_at,
         created_at = excluded.created_at,
         updated_at = excluded.updated_at,
         attempts = excluded.attempts,
         status = excluded.status,
         last_error = excluded.last_error,
         server_row = excluded.server_row`,
      item.id,
      item.userId,
      item.entity,
      item.entityId,
      item.op,
      item.payload === null || item.payload === undefined
        ? null
        : JSON.stringify(item.payload),
      item.baseUpdatedAt,
      item.createdAt,
      item.updatedAt,
      item.attempts,
      item.status,
      item.lastError,
      item.serverRow === undefined ? null : JSON.stringify(item.serverRow)
    )
  },

  async delete(key: string): Promise<void> {
    const db = await openOfflineDb()
    await db.runAsync("DELETE FROM sync_queue WHERE id = ?", key)
  },

  async list(userId: string): Promise<QueueItem[]> {
    const db = await openOfflineDb()
    const rows = await db.getAllAsync<QueueRow>(
      "SELECT * FROM sync_queue WHERE user_id = ? ORDER BY created_at ASC, id ASC",
      userId
    )
    return rows.map(toQueueItem)
  },
}

export async function listLocalQueue(userId: string): Promise<QueueItem[]> {
  return offlineQueueStore.list(userId)
}

// --- Reading local finance data -----------------------------------------------

export type LocalFinance = {
  categories: CategoryRow[]
  transactions: LocalTransaction[]
  daily: DailyBudgetRow[]
  monthly: MonthlyBudgetRow[]
  category: CategoryBudgetRow[]
  preferences: Preferences | null
  lastSyncAt: string | null
}

type PreferencesRow = {
  currency: string
  notify_budget_warnings: number
  notify_group_activity: number
  notify_weekly_summary: number
}

export async function loadLocalFinance(userId: string): Promise<LocalFinance> {
  const db = await openOfflineDb()
  const [categories, transactions, daily, monthly, category, prefsRow, meta] =
    await Promise.all([
      db.getAllAsync<CategoryRow>(
        "SELECT id, user_id, name, icon, color, sort_order, created_at, updated_at FROM categories ORDER BY sort_order ASC"
      ),
      db.getAllAsync<LocalTransaction>(
        "SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, created_at DESC",
        userId
      ),
      db.getAllAsync<DailyBudgetRow>(
        "SELECT * FROM daily_budgets WHERE user_id = ? ORDER BY budget_date DESC",
        userId
      ),
      db.getAllAsync<MonthlyBudgetRow>(
        "SELECT * FROM monthly_budgets WHERE user_id = ? ORDER BY month ASC",
        userId
      ),
      db.getAllAsync<CategoryBudgetRow>(
        "SELECT * FROM category_budgets WHERE user_id = ? ORDER BY month ASC",
        userId
      ),
      db.getFirstAsync<PreferencesRow>(
        "SELECT currency, notify_budget_warnings, notify_group_activity, notify_weekly_summary FROM user_preferences WHERE user_id = ?",
        userId
      ),
      db.getFirstAsync<{ value: string }>(
        "SELECT value FROM meta WHERE key = ?",
        `last_sync:${userId}`
      ),
    ])

  const preferences: Preferences | null = prefsRow
    ? {
        currency: isCurrencyCode(prefsRow.currency)
          ? prefsRow.currency
          : DEFAULT_PREFERENCES.currency,
        notifyBudgetWarnings: Boolean(prefsRow.notify_budget_warnings),
        notifyGroupActivity: Boolean(prefsRow.notify_group_activity),
        notifyWeeklySummary: Boolean(prefsRow.notify_weekly_summary),
      }
    : null

  return {
    categories,
    transactions,
    daily,
    monthly,
    category,
    preferences,
    lastSyncAt: meta?.value ?? null,
  }
}

// --- Local transaction writes -------------------------------------------------

export async function insertLocalTransaction(
  row: TransactionRow,
  syncStatus: LocalSyncState = "pending"
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    `INSERT INTO transactions
       (id, user_id, title, amount, type, category_id, date, method,
        description, created_at, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    row.id,
    row.user_id,
    row.title,
    row.amount,
    row.type,
    row.category_id,
    row.date,
    row.method,
    row.description,
    row.created_at,
    row.updated_at,
    syncStatus
  )
}

/** Insert or replace a server row (used after a successful sync or pull). */
export async function replaceLocalTransaction(
  row: TransactionRow,
  syncStatus: LocalSyncState = "synced"
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    `INSERT INTO transactions
       (id, user_id, title, amount, type, category_id, date, method,
        description, created_at, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       amount = excluded.amount,
       type = excluded.type,
       category_id = excluded.category_id,
       date = excluded.date,
       method = excluded.method,
       description = excluded.description,
       created_at = excluded.created_at,
       updated_at = excluded.updated_at,
       sync_status = excluded.sync_status`,
    row.id,
    row.user_id,
    row.title,
    row.amount,
    row.type,
    row.category_id,
    row.date,
    row.method,
    row.description,
    row.created_at,
    row.updated_at,
    syncStatus
  )
}

export async function updateLocalTransaction(
  userId: string,
  id: string,
  columns: TransactionColumnsPayload,
  updatedAt: string,
  syncStatus: LocalSyncState = "pending"
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    `UPDATE transactions SET
       title = ?, amount = ?, type = ?, category_id = ?, date = ?,
       method = ?, description = ?, updated_at = ?, sync_status = ?
     WHERE id = ? AND user_id = ?`,
    columns.title,
    columns.amount,
    columns.type,
    columns.category_id,
    columns.date,
    columns.method,
    columns.description,
    updatedAt,
    syncStatus,
    id,
    userId
  )
}

export async function deleteLocalTransaction(
  userId: string,
  id: string
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    "DELETE FROM transactions WHERE id = ? AND user_id = ?",
    id,
    userId
  )
}

export async function getLocalTransaction(
  userId: string,
  id: string
): Promise<LocalTransaction | null> {
  const db = await openOfflineDb()
  return db.getFirstAsync<LocalTransaction>(
    "SELECT * FROM transactions WHERE id = ? AND user_id = ?",
    id,
    userId
  )
}

export async function setLocalTransactionStatus(
  userId: string,
  id: string,
  status: LocalSyncState
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    "UPDATE transactions SET sync_status = ? WHERE id = ? AND user_id = ?",
    status,
    id,
    userId
  )
}

// --- Local budget writes ------------------------------------------------------

export async function saveLocalDailyBudget(
  userId: string,
  date: string,
  amount: number,
  now: string
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    `INSERT INTO daily_budgets
       (id, user_id, budget_date, amount, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, budget_date) DO UPDATE SET
       amount = excluded.amount,
       updated_at = excluded.updated_at`,
    Crypto.randomUUID(),
    userId,
    date,
    amount,
    now,
    now
  )
}

export async function saveLocalMonthlyBudget(
  userId: string,
  month: string,
  amount: number,
  now: string
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    `INSERT INTO monthly_budgets
       (id, user_id, month, amount, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, month) DO UPDATE SET
       amount = excluded.amount,
       updated_at = excluded.updated_at`,
    Crypto.randomUUID(),
    userId,
    month,
    amount,
    now,
    now
  )
}

export async function saveLocalCategoryBudget(
  userId: string,
  categoryId: string,
  month: string,
  amount: number,
  now: string
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    `INSERT INTO category_budgets
       (id, user_id, category_id, month, amount, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, category_id, month) DO UPDATE SET
       amount = excluded.amount,
       updated_at = excluded.updated_at`,
    Crypto.randomUUID(),
    userId,
    categoryId,
    month,
    amount,
    now,
    now
  )
}

export async function deleteLocalCategoryBudget(
  userId: string,
  categoryId: string,
  month: string
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    "DELETE FROM category_budgets WHERE user_id = ? AND category_id = ? AND month = ?",
    userId,
    categoryId,
    month
  )
}

// --- Local preference writes --------------------------------------------------

export async function saveLocalPreferences(
  userId: string,
  preferences: Preferences
): Promise<void> {
  const db = await openOfflineDb()
  await db.runAsync(
    `INSERT INTO user_preferences
       (user_id, currency, notify_budget_warnings, notify_group_activity, notify_weekly_summary)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       currency = excluded.currency,
       notify_budget_warnings = excluded.notify_budget_warnings,
       notify_group_activity = excluded.notify_group_activity,
       notify_weekly_summary = excluded.notify_weekly_summary`,
    userId,
    preferences.currency,
    preferences.notifyBudgetWarnings ? 1 : 0,
    preferences.notifyGroupActivity ? 1 : 0,
    preferences.notifyWeeklySummary ? 1 : 0
  )
}

// --- Applying a server snapshot -----------------------------------------------

export type ServerSnapshot = {
  categories: CategoryRow[]
  transactions: TransactionRow[]
  daily: DailyBudgetRow[]
  monthly: MonthlyBudgetRow[]
  category: CategoryBudgetRow[]
  preferences: Preferences
}

/**
 * Merge a fresh copy of the user's Supabase data into SQLite.
 *
 * Rows that have a queued change (pending, failed or conflict) are never
 * overwritten. Everything else is replaced, so rows deleted on another device
 * also disappear here, and a retry cannot create a second copy of a local row.
 */
export async function applyServerSnapshot(
  userId: string,
  snapshot: ServerSnapshot
): Promise<void> {
  const db = await openOfflineDb()
  const queue = await offlineQueueStore.list(userId)
  const protectedTx = new Set(
    queue.filter((q) => q.entity === "transaction").map((q) => q.entityId)
  )
  const protectedDaily = new Set(
    queue.filter((q) => q.entity === "daily_budget").map((q) => q.entityId)
  )
  const protectedMonthly = new Set(
    queue.filter((q) => q.entity === "monthly_budget").map((q) => q.entityId)
  )
  const protectedCategory = new Set(
    queue.filter((q) => q.entity === "category_budget").map((q) => q.entityId)
  )
  const protectedPreferences = queue.some((q) => q.entity === "preferences")
  const now = new Date().toISOString()

  await db.withTransactionAsync(async () => {
    // Categories: reference data, always safe to replace.
    await db.runAsync("DELETE FROM categories")
    for (const cat of snapshot.categories) {
      await db.runAsync(
        `INSERT OR REPLACE INTO categories
           (id, user_id, name, icon, color, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        cat.id,
        cat.user_id,
        cat.name,
        cat.icon,
        cat.color,
        cat.sort_order,
        cat.created_at,
        cat.updated_at
      )
    }

    // Transactions: replace only rows without a local change.
    await db.runAsync(
      "DELETE FROM transactions WHERE user_id = ? AND sync_status = 'synced'",
      userId
    )
    for (const row of snapshot.transactions) {
      if (protectedTx.has(row.id)) continue
      await db.runAsync(
        `INSERT OR REPLACE INTO transactions
           (id, user_id, title, amount, type, category_id, date, method,
            description, created_at, updated_at, sync_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
        row.id,
        userId,
        row.title,
        row.amount,
        row.type,
        row.category_id,
        row.date,
        row.method,
        row.description,
        row.created_at,
        row.updated_at
      )
    }

    // Daily budgets.
    const localDaily = await db.getAllAsync<{ id: string; budget_date: string }>(
      "SELECT id, budget_date FROM daily_budgets WHERE user_id = ?",
      userId
    )
    for (const row of localDaily) {
      if (!protectedDaily.has(row.budget_date)) {
        await db.runAsync("DELETE FROM daily_budgets WHERE id = ?", row.id)
      }
    }
    for (const row of snapshot.daily) {
      if (protectedDaily.has(row.budget_date)) continue
      await db.runAsync(
        `INSERT OR REPLACE INTO daily_budgets
           (id, user_id, budget_date, amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        row.id,
        userId,
        row.budget_date,
        row.amount,
        row.created_at,
        row.updated_at
      )
    }

    // Monthly budgets.
    const localMonthly = await db.getAllAsync<{ id: string; month: string }>(
      "SELECT id, month FROM monthly_budgets WHERE user_id = ?",
      userId
    )
    for (const row of localMonthly) {
      if (!protectedMonthly.has(row.month)) {
        await db.runAsync("DELETE FROM monthly_budgets WHERE id = ?", row.id)
      }
    }
    for (const row of snapshot.monthly) {
      if (protectedMonthly.has(row.month)) continue
      await db.runAsync(
        `INSERT OR REPLACE INTO monthly_budgets
           (id, user_id, month, amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        row.id,
        userId,
        row.month,
        row.amount,
        row.created_at,
        row.updated_at
      )
    }

    // Category budgets.
    const localCategory = await db.getAllAsync<{
      id: string
      category_id: string
      month: string
    }>(
      "SELECT id, category_id, month FROM category_budgets WHERE user_id = ?",
      userId
    )
    for (const row of localCategory) {
      if (!protectedCategory.has(`${row.category_id}|${row.month}`)) {
        await db.runAsync("DELETE FROM category_budgets WHERE id = ?", row.id)
      }
    }
    for (const row of snapshot.category) {
      if (protectedCategory.has(`${row.category_id}|${row.month}`)) continue
      await db.runAsync(
        `INSERT OR REPLACE INTO category_budgets
           (id, user_id, category_id, month, amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        userId,
        row.category_id,
        row.month,
        row.amount,
        row.created_at,
        row.updated_at
      )
    }

    // Preferences.
    if (!protectedPreferences) {
      const prefs = snapshot.preferences
      await db.runAsync(
        `INSERT INTO user_preferences
           (user_id, currency, notify_budget_warnings, notify_group_activity, notify_weekly_summary)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           currency = excluded.currency,
           notify_budget_warnings = excluded.notify_budget_warnings,
           notify_group_activity = excluded.notify_group_activity,
           notify_weekly_summary = excluded.notify_weekly_summary`,
        userId,
        prefs.currency,
        prefs.notifyBudgetWarnings ? 1 : 0,
        prefs.notifyGroupActivity ? 1 : 0,
        prefs.notifyWeeklySummary ? 1 : 0
      )
    }

    await db.runAsync(
      `INSERT INTO meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      `last_sync:${userId}`,
      now
    )
  })
}

// --- Sign out -----------------------------------------------------------------

/**
 * Remove every local row: finance data, queue and last sync time.
 * Called on explicit sign out so a shared phone never keeps the data.
 */
export async function clearAllLocalData(): Promise<void> {
  const db = await openOfflineDb()
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM transactions;
      DELETE FROM daily_budgets;
      DELETE FROM monthly_budgets;
      DELETE FROM category_budgets;
      DELETE FROM user_preferences;
      DELETE FROM categories;
      DELETE FROM sync_queue;
      DELETE FROM meta;
    `)
  })
}
