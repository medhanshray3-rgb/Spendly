import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { mockUnreadNotifications } from "@/data/mock-dashboard"
import {
  FinanceContext,
  type FinanceContextValue,
  type SaveResult,
  type SaveSyncState,
} from "@/lib/finance/finance-context"
import { useAuth } from "@/lib/auth/auth-context"
import { isSupabaseConfigured } from "@/lib/supabase/client"
import { monthKey, type BudgetState } from "@/lib/budget"
import { DEFAULT_PREFERENCES, type Preferences } from "@/lib/preferences"
import { setActiveCurrency } from "@/lib/money"
import {
  todayISO,
  type Transaction,
  type TransactionCategory,
  type TransactionInput,
} from "@/lib/transactions"
import {
  buildBudgetState,
  emptyBudgetState,
  mapTransactionRow,
  monthStartISO,
  resolveCategoryId,
  toTransactionColumns,
  type CategoryRow,
  type TransactionRow,
} from "@/lib/data/mappers"
import {
  FinanceError,
  fetchCategories,
  fetchCategoryBudgets,
  fetchDailyBudgets,
  fetchMonthlyBudgets,
  fetchPreferences,
  fetchTransactions,
  fetchUnreadNotificationCount,
  savePreferencesRow,
  saveProfileName as saveProfileNameRow,
} from "@/lib/data/finance-service"
import {
  loadSampleBudgets,
  loadSamplePreferences,
  loadSampleTransactions,
  saveSampleBudgets,
  saveSamplePreferences,
  saveSampleTransactions,
} from "@/components/finance/sample-store"
import {
  enqueueCategoryBudget,
  enqueueCategoryBudgetDelete,
  enqueueDailyBudget,
  enqueueMonthlyBudget,
  enqueueTransactionCreate,
  enqueueTransactionDelete,
  enqueueTransactionUpdate,
  getQueueItem,
  listUserQueue,
  queueKey,
  requeueConflictAsCreate,
  requeueConflictKeepLocal,
} from "@/lib/offline/queue"
import { idbQueueStore } from "@/lib/offline/idb-queue-store"
import { loadSnapshot, saveSnapshot } from "@/lib/offline/snapshot"
import { supabaseSyncBackend } from "@/lib/offline/backend"
import { processQueue } from "@/lib/offline/sync-engine"
import { deriveSyncStatus } from "@/lib/offline/status"
import { useOnlineStatus } from "@/lib/offline/use-online-status"
import {
  loadSplitGroup,
  markCachedExpenseSynced,
  saveSplitGroup,
} from "@/lib/offline/split-cache"
import type {
  QueueItem,
  TransactionColumnsPayload,
  UserSnapshot,
} from "@/lib/offline/types"

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  const random = Math.random().toString(16).slice(2, 10).padEnd(8, "0")
  return `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, "0").slice(-12)}${random}`.slice(0, 36)
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

function browserOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine
}

/**
 * Holds the user's personal finance data for the whole signed-in layout.
 *
 * With Supabase configured, the data is stored in IndexedDB first when the
 * device is offline. Every change goes into a sync queue and reaches Supabase
 * when the connection is back. A transaction is only marked as synced after
 * Supabase confirms it.
 *
 * Without Supabase values, the screens use browser sample data so the app
 * still works.
 */
export function FinanceProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured
  const { user, refreshProfile } = useAuth()
  const userId = user?.id ?? null
  const online = useOnlineStatus()

  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    configured ? [] : loadSampleTransactions()
  )
  const [budgetState, setBudgetState] = useState<BudgetState>(() =>
    configured ? emptyBudgetState() : loadSampleBudgets()
  )
  const [preferences, setPreferences] = useState<Preferences>(() => {
    if (configured) return DEFAULT_PREFERENCES
    const sample = loadSamplePreferences()
    setActiveCurrency(sample.currency)
    return sample
  })
  const [unreadNotifications, setUnreadNotifications] = useState<number>(
    configured ? 0 : mockUnreadNotifications
  )
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [loading, setLoading] = useState(configured)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  // Offline queue state for the sync badge and the details dialog.
  const [queueItems, setQueueItems] = useState<QueueItem[]>([])
  const [syncing, setSyncing] = useState(false)

  // Refs keep the latest data available to the async sync code.
  const transactionsRef = useRef(transactions)
  const budgetStateRef = useRef(budgetState)
  const preferencesRef = useRef(preferences)
  const categoriesRef = useRef(categories)
  const unreadRef = useRef(unreadNotifications)
  const updatedAtRef = useRef<Record<string, string>>({})
  const activeUserRef = useRef<string | null>(userId)
  const hasLoadedRef = useRef(false)
  const syncPromiseRef = useRef<Promise<unknown> | null>(null)

  useEffect(() => {
    transactionsRef.current = transactions
  }, [transactions])
  useEffect(() => {
    budgetStateRef.current = budgetState
  }, [budgetState])
  useEffect(() => {
    preferencesRef.current = preferences
  }, [preferences])
  useEffect(() => {
    categoriesRef.current = categories
  }, [categories])
  useEffect(() => {
    unreadRef.current = unreadNotifications
  }, [unreadNotifications])

  // Currency formatting follows the saved preference.
  useEffect(() => {
    setActiveCurrency(preferences.currency)
  }, [preferences.currency])

  // Sample mode: keep the browser copy in step with the screens.
  useEffect(() => {
    if (!configured) saveSampleTransactions(transactions)
  }, [configured, transactions])

  useEffect(() => {
    if (!configured) saveSampleBudgets(budgetState)
  }, [configured, budgetState])

  useEffect(() => {
    if (!configured) saveSamplePreferences(preferences)
  }, [configured, preferences])

  const applySnapshot = useCallback((snapshot: UserSnapshot) => {
    transactionsRef.current = snapshot.transactions
    budgetStateRef.current = snapshot.budgetState
    preferencesRef.current = snapshot.preferences
    categoriesRef.current = snapshot.categories
    unreadRef.current = snapshot.unreadNotifications
    updatedAtRef.current = { ...snapshot.transactionUpdatedAt }

    setActiveCurrency(snapshot.preferences.currency)
    setCategories(snapshot.categories)
    setTransactions(snapshot.transactions)
    setBudgetState(snapshot.budgetState)
    setPreferences(snapshot.preferences)
    setUnreadNotifications(snapshot.unreadNotifications)
  }, [])

  const persistSnapshot = useCallback(async (uid: string) => {
    if (!isSupabaseConfigured) return
    await saveSnapshot({
      userId: uid,
      transactions: transactionsRef.current,
      transactionUpdatedAt: { ...updatedAtRef.current },
      budgetState: budgetStateRef.current,
      categories: categoriesRef.current,
      preferences: preferencesRef.current,
      unreadNotifications: unreadRef.current,
      savedAt: new Date().toISOString(),
    })
  }, [])

  const refreshQueue = useCallback(async (uid: string) => {
    try {
      const items = await listUserQueue(idbQueueStore, uid)
      if (activeUserRef.current === uid) setQueueItems(items)
    } catch (caught) {
      console.warn("[spendly/offline] could not read the queue", caught)
    }
  }, [])

  const runSync = useCallback(
    async (uid: string): Promise<{ remaining: number; synced: number } | null> => {
      if (!browserOnline()) {
        await refreshQueue(uid)
        return null
      }
      if (syncPromiseRef.current) {
        return syncPromiseRef.current as Promise<{
          remaining: number
          synced: number
        } | null>
      }

      const run = (async () => {
        setSyncing(true)
        try {
          const result = await processQueue({
            userId: uid,
            store: idbQueueStore,
            backend: supabaseSyncBackend,
            onOutcome: async (outcome) => {
              if (outcome.kind !== "synced") return

              if (outcome.row) {
                const row = outcome.row
                updatedAtRef.current = {
                  ...updatedAtRef.current,
                  [row.id]: row.updated_at,
                }
                const mapped = mapTransactionRow(row, categoriesRef.current)
                const exists = transactionsRef.current.some(
                  (transaction) => transaction.id === row.id
                )
                const next = exists
                  ? transactionsRef.current.map((transaction) =>
                      transaction.id === row.id ? mapped : transaction
                    )
                  : [mapped, ...transactionsRef.current]
                transactionsRef.current = next
                setTransactions(next)
              }

              if (outcome.item.entity === "shared_expense") {
                const payload = outcome.item.payload as { groupId?: string }
                if (payload.groupId) {
                  await markCachedExpenseSynced(
                    uid,
                    payload.groupId,
                    outcome.item.entityId
                  )
                }
              }
            },
          })
          await persistSnapshot(uid)
          await refreshQueue(uid)
          return { remaining: result.remaining, synced: result.synced }
        } catch (caught) {
          console.warn("[spendly/sync] queue run failed", caught)
          await refreshQueue(uid)
          return null
        } finally {
          setSyncing(false)
        }
      })()

      syncPromiseRef.current = run
      try {
        return await run
      } finally {
        if (syncPromiseRef.current === run) syncPromiseRef.current = null
      }
    },
    [persistSnapshot, refreshQueue]
  )

  async function fetchServerSnapshot(uid: string): Promise<UserSnapshot> {
    const monthIso = monthStartISO(new Date())
    const cats = await fetchCategories()
    const [txRows, daily, monthly, category, prefs, unread] =
      await Promise.all([
        fetchTransactions(uid),
        fetchDailyBudgets(uid),
        fetchMonthlyBudgets(uid),
        fetchCategoryBudgets(uid, monthIso),
        fetchPreferences(uid),
        fetchUnreadNotificationCount(uid),
      ])

    const updatedAt: Record<string, string> = {}
    for (const row of txRows) updatedAt[row.id] = row.updated_at

    return {
      userId: uid,
      transactions: txRows.map((row) => mapTransactionRow(row, cats)),
      transactionUpdatedAt: updatedAt,
      budgetState: buildBudgetState(
        { daily, monthly, category },
        cats,
        new Date()
      ),
      categories: cats,
      preferences: prefs,
      unreadNotifications: unread,
      savedAt: new Date().toISOString(),
    }
  }

  // Database mode: load local data first, sync pending changes, then refresh.
  useEffect(() => {
    if (!configured) return

    if (!userId) {
      activeUserRef.current = null
      hasLoadedRef.current = false
      updatedAtRef.current = {}
      transactionsRef.current = []
      budgetStateRef.current = emptyBudgetState()
      preferencesRef.current = DEFAULT_PREFERENCES
      categoriesRef.current = []
      unreadRef.current = 0
      setActiveCurrency(DEFAULT_PREFERENCES.currency)
      setTransactions([])
      setBudgetState(emptyBudgetState())
      setPreferences(DEFAULT_PREFERENCES)
      setUnreadNotifications(0)
      setCategories([])
      setQueueItems([])
      setError(null)
      setLoading(false)
      return
    }

    let active = true
    activeUserRef.current = userId
    if (!hasLoadedRef.current) setLoading(true)
    setError(null)

    async function load(uid: string) {
      const cached = await loadSnapshot(uid)
      if (!active) return
      if (cached) {
        applySnapshot(cached)
        hasLoadedRef.current = true
      }

      const onlineNow = browserOnline()
      if (onlineNow) {
        await refreshQueue(uid)
        const result = await runSync(uid)
        if (!active) return
        if (result && result.remaining > 0) {
          // Keep the local copy (with unsynced or conflicting changes)
          // until the user resolves them.
          const latest = await loadSnapshot(uid)
          if (!active) return
          if (latest) applySnapshot(latest)
          hasLoadedRef.current = true
          setLoading(false)
          return
        }

        try {
          const fresh = await fetchServerSnapshot(uid)
          if (!active) return
          applySnapshot(fresh)
          await saveSnapshot(fresh)
          hasLoadedRef.current = true
          setLoading(false)
          return
        } catch (caught) {
          console.warn("[spendly] server load failed", caught)
          if (!active) return
          if (cached || hasLoadedRef.current) {
            setLoading(false)
            return
          }
          setError(errorMessage(caught, "Could not load your financial data."))
          setLoading(false)
          return
        }
      }

      if (cached) {
        hasLoadedRef.current = true
        setLoading(false)
        return
      }

      setError(
        "You are offline and no saved data is on this device yet. Connect to the internet once to load your data."
      )
      setLoading(false)
    }

    void load(userId).catch((caught) => {
      if (!active) return
      setError(errorMessage(caught, "Could not load your financial data."))
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [configured, userId, reloadToken, applySnapshot, refreshQueue, runSync])

  // When the connection returns, sync pending changes and refresh.
  const wasOnlineRef = useRef(online)
  useEffect(() => {
    const wasOnline = wasOnlineRef.current
    wasOnlineRef.current = online
    if (!configured || !userId) return
    if (online && !wasOnline) {
      setReloadToken((value) => value + 1)
    }
  }, [online, configured, userId])

  const reload = useCallback(() => {
    setReloadToken((value) => value + 1)
  }, [])

  async function transactionSyncState(
    uid: string,
    id: string
  ): Promise<SaveSyncState> {
    try {
      const item = await getQueueItem(
        idbQueueStore,
        queueKey(uid, "transaction", id)
      )
      if (!item) return "synced"
      return item.status === "pending" ? "pending" : "failed"
    } catch {
      return "failed"
    }
  }

  // --- Transactions -----------------------------------------------------------
  const addTransaction = useCallback(
    async (input: TransactionInput): Promise<SaveResult<Transaction>> => {
      if (!configured || !userId) {
        const transaction: Transaction = {
          ...input,
          id: createId(),
          createdAt: new Date().toISOString(),
        }
        setTransactions((previous) => [transaction, ...previous])
        return { value: transaction, sync: "synced" }
      }

      const now = new Date().toISOString()
      const row: TransactionRow = {
        id: createId(),
        user_id: userId,
        ...toTransactionColumns(input, categoriesRef.current),
        created_at: now,
        updated_at: now,
      }
      const saved = mapTransactionRow(row, categoriesRef.current)
      updatedAtRef.current = { ...updatedAtRef.current, [row.id]: now }
      const next = [saved, ...transactionsRef.current]
      transactionsRef.current = next
      setTransactions(next)

      await enqueueTransactionCreate(idbQueueStore, userId, row, now)
      await persistSnapshot(userId)
      await refreshQueue(userId)
      if (browserOnline()) await runSync(userId)
      const sync = await transactionSyncState(userId, row.id)
      return { value: saved, sync }
    },
    [configured, userId, persistSnapshot, refreshQueue, runSync]
  )

  const updateTransaction = useCallback(
    async (
      id: string,
      input: TransactionInput
    ): Promise<SaveResult<void>> => {
      if (!configured || !userId) {
        setTransactions((previous) =>
          previous.map((transaction) =>
            transaction.id === id ? { ...transaction, ...input } : transaction
          )
        )
        return { value: undefined, sync: "synced" }
      }

      const columns: TransactionColumnsPayload = toTransactionColumns(
        input,
        categoriesRef.current
      )
      const next = transactionsRef.current.map((transaction) =>
        transaction.id === id ? { ...transaction, ...input } : transaction
      )
      transactionsRef.current = next
      setTransactions(next)

      const baseUpdatedAt = updatedAtRef.current[id] ?? null
      await enqueueTransactionUpdate(
        idbQueueStore,
        userId,
        id,
        columns,
        baseUpdatedAt
      )
      await persistSnapshot(userId)
      await refreshQueue(userId)
      if (browserOnline()) await runSync(userId)
      const sync = await transactionSyncState(userId, id)
      return { value: undefined, sync }
    },
    [configured, userId, persistSnapshot, refreshQueue, runSync]
  )

  const deleteTransaction = useCallback(
    async (id: string): Promise<SaveResult<void>> => {
      if (!configured || !userId) {
        setTransactions((previous) =>
          previous.filter((transaction) => transaction.id !== id)
        )
        return { value: undefined, sync: "synced" }
      }

      const next = transactionsRef.current.filter(
        (transaction) => transaction.id !== id
      )
      transactionsRef.current = next
      setTransactions(next)

      const baseUpdatedAt = updatedAtRef.current[id] ?? null
      const queued = await enqueueTransactionDelete(
        idbQueueStore,
        userId,
        id,
        baseUpdatedAt
      )
      if (queued.enqueued) {
        delete updatedAtRef.current[id]
      } else {
        delete updatedAtRef.current[id]
      }
      await persistSnapshot(userId)
      await refreshQueue(userId)
      if (browserOnline()) await runSync(userId)
      const sync = queued.enqueued
        ? await transactionSyncState(userId, id)
        : "synced"
      return { value: undefined, sync }
    },
    [configured, userId, persistSnapshot, refreshQueue, runSync]
  )

  // --- Budgets -----------------------------------------------------------------
  const setDailyLimit = useCallback(
    async (amount: number): Promise<void> => {
      if (!configured || !userId) {
        setBudgetState((previous) => ({ ...previous, dailyLimit: amount }))
        return
      }
      const today = todayISO()
      const next = { ...budgetStateRef.current, dailyLimit: amount }
      budgetStateRef.current = next
      setBudgetState(next)
      await enqueueDailyBudget(idbQueueStore, userId, today, amount)
      await persistSnapshot(userId)
      await refreshQueue(userId)
      if (browserOnline()) await runSync(userId)
    },
    [configured, userId, persistSnapshot, refreshQueue, runSync]
  )

  const setMonthlyBudget = useCallback(
    async (amount: number): Promise<void> => {
      const key = monthKey(new Date())
      const previous = budgetStateRef.current
      const exists = previous.history.some((entry) => entry.month === key)
      const history = exists
        ? previous.history.map((entry) =>
            entry.month === key ? { ...entry, budget: amount } : entry
          )
        : [...previous.history, { month: key, budget: amount }].sort((a, b) =>
            a.month.localeCompare(b.month)
          )
      const next: BudgetState = { ...previous, monthlyBudget: amount, history }
      budgetStateRef.current = next
      setBudgetState(next)

      if (configured && userId) {
        await enqueueMonthlyBudget(
          idbQueueStore,
          userId,
          monthStartISO(new Date()),
          amount
        )
        await persistSnapshot(userId)
        await refreshQueue(userId)
        if (browserOnline()) await runSync(userId)
      }
    },
    [configured, userId, persistSnapshot, refreshQueue, runSync]
  )

  const setCategoryBudget = useCallback(
    async (category: TransactionCategory, amount: number): Promise<void> => {
      const previous = budgetStateRef.current
      const next: BudgetState = {
        ...previous,
        categoryBudgets: { ...previous.categoryBudgets, [category]: amount },
      }
      budgetStateRef.current = next
      setBudgetState(next)

      if (configured && userId) {
        const categoryId = resolveCategoryId(categoriesRef.current, category)
        await enqueueCategoryBudget(
          idbQueueStore,
          userId,
          categoryId,
          monthStartISO(new Date()),
          amount
        )
        await persistSnapshot(userId)
        await refreshQueue(userId)
        if (browserOnline()) await runSync(userId)
      }
    },
    [configured, userId, persistSnapshot, refreshQueue, runSync]
  )

  const removeCategoryBudget = useCallback(
    async (category: TransactionCategory): Promise<void> => {
      const previous = budgetStateRef.current
      const categoryBudgets = { ...previous.categoryBudgets }
      delete categoryBudgets[category]
      const next: BudgetState = { ...previous, categoryBudgets }
      budgetStateRef.current = next
      setBudgetState(next)

      if (configured && userId) {
        const categoryId = resolveCategoryId(categoriesRef.current, category)
        await enqueueCategoryBudgetDelete(
          idbQueueStore,
          userId,
          categoryId,
          monthStartISO(new Date())
        )
        await persistSnapshot(userId)
        await refreshQueue(userId)
        if (browserOnline()) await runSync(userId)
      }
    },
    [configured, userId, persistSnapshot, refreshQueue, runSync]
  )

  // --- Preferences and profile -------------------------------------------------
  const savePreferences = useCallback(
    async (patch: Partial<Preferences>): Promise<void> => {
      const next: Preferences = { ...preferencesRef.current, ...patch }

      if (configured && userId) {
        const saved = await savePreferencesRow(userId, next)
        preferencesRef.current = saved
        setPreferences(saved)
        setActiveCurrency(saved.currency)
        await persistSnapshot(userId)
        return
      }

      preferencesRef.current = next
      setPreferences(next)
      setActiveCurrency(next.currency)
    },
    [configured, userId, persistSnapshot]
  )

  const saveProfileName = useCallback(
    async (fullName: string): Promise<void> => {
      if (!configured || !userId) {
        throw new FinanceError(
          "Your profile can be changed after Supabase is configured."
        )
      }
      await saveProfileNameRow(userId, fullName)
      await refreshProfile()
    },
    [configured, userId, refreshProfile]
  )

  // --- Offline queue actions ---------------------------------------------------
  const syncNow = useCallback(() => {
    setReloadToken((value) => value + 1)
  }, [])

  const discardChange = useCallback(
    async (itemId: string): Promise<void> => {
      if (!configured || !userId) return
      const item = await getQueueItem(idbQueueStore, itemId)
      if (!item) return
      await idbQueueStore.delete(itemId)

      if (item.entity === "transaction") {
        if (item.op === "create") {
          const next = transactionsRef.current.filter(
            (transaction) => transaction.id !== item.entityId
          )
          transactionsRef.current = next
          setTransactions(next)
          delete updatedAtRef.current[item.entityId]
        } else {
          const serverRow =
            item.serverRow ??
            (browserOnline()
              ? await supabaseSyncBackend.getTransaction(userId, item.entityId)
              : null)
          if (serverRow) {
            const mapped = mapTransactionRow(serverRow, categoriesRef.current)
            updatedAtRef.current = {
              ...updatedAtRef.current,
              [serverRow.id]: serverRow.updated_at,
            }
            const exists = transactionsRef.current.some(
              (transaction) => transaction.id === serverRow.id
            )
            const next = exists
              ? transactionsRef.current.map((transaction) =>
                  transaction.id === serverRow.id ? mapped : transaction
                )
              : [mapped, ...transactionsRef.current]
            transactionsRef.current = next
            setTransactions(next)
          }
        }
      } else if (item.entity === "shared_expense") {
        const payload = item.payload as { groupId?: string }
        if (payload.groupId) {
          const cached = await loadSplitGroup(userId, payload.groupId)
          if (cached) {
            await saveSplitGroup(userId, payload.groupId, {
              ...cached,
              expenses: cached.expenses.filter(
                (expense) => expense.id !== item.entityId
              ),
            })
          }
        }
      }

      await persistSnapshot(userId)
      await refreshQueue(userId)
      setReloadToken((value) => value + 1)
    },
    [configured, userId, persistSnapshot, refreshQueue]
  )

  const resolveConflict = useCallback(
    async (itemId: string, choice: "local" | "server"): Promise<void> => {
      if (!configured || !userId) return
      const item = await getQueueItem(idbQueueStore, itemId)
      if (!item || item.status !== "conflict") return

      if (choice === "server") {
        if (item.entity === "transaction") {
          const serverRow = item.serverRow ?? null
          if (serverRow) {
            const mapped = mapTransactionRow(serverRow, categoriesRef.current)
            updatedAtRef.current = {
              ...updatedAtRef.current,
              [serverRow.id]: serverRow.updated_at,
            }
            const exists = transactionsRef.current.some(
              (transaction) => transaction.id === serverRow.id
            )
            const next = exists
              ? transactionsRef.current.map((transaction) =>
                  transaction.id === serverRow.id ? mapped : transaction
                )
              : [mapped, ...transactionsRef.current]
            transactionsRef.current = next
            setTransactions(next)
          } else {
            const next = transactionsRef.current.filter(
              (transaction) => transaction.id !== item.entityId
            )
            transactionsRef.current = next
            setTransactions(next)
            delete updatedAtRef.current[item.entityId]
          }
        }
        await idbQueueStore.delete(itemId)
        await persistSnapshot(userId)
        await refreshQueue(userId)
        setReloadToken((value) => value + 1)
        return
      }

      // Keep the local copy.
      if (item.entity === "transaction") {
        if (item.op === "update" || item.op === "delete") {
          if (item.serverRow) {
            await requeueConflictKeepLocal(idbQueueStore, item)
          } else if (item.op === "update") {
            const local = transactionsRef.current.find(
              (transaction) => transaction.id === item.entityId
            )
            if (!local) {
              await idbQueueStore.delete(itemId)
            } else {
              const row: TransactionRow = {
                id: local.id,
                user_id: userId,
                ...toTransactionColumns(local, categoriesRef.current),
                created_at: local.createdAt,
                updated_at: new Date().toISOString(),
              }
              await requeueConflictAsCreate(idbQueueStore, item, row)
            }
          } else {
            await idbQueueStore.delete(itemId)
          }
        }
      }

      await persistSnapshot(userId)
      await refreshQueue(userId)
      setReloadToken((value) => value + 1)
    },
    [configured, userId, persistSnapshot, refreshQueue]
  )

  const pendingCount = queueItems.filter(
    (item) => item.status === "pending"
  ).length
  const failedCount = queueItems.filter(
    (item) => item.status === "failed"
  ).length
  const conflictCount = queueItems.filter(
    (item) => item.status === "conflict"
  ).length
  const syncStatus = deriveSyncStatus({
    online,
    syncing,
    pendingCount,
    failedCount,
    conflictCount,
  })

  const value = useMemo<FinanceContextValue>(
    () => ({
      configured,
      isSample: !configured,
      loading: configured && (userId === null || loading),
      error,
      reload,
      transactions,
      budgetState,
      preferences,
      unreadNotifications,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      setDailyLimit,
      setMonthlyBudget,
      setCategoryBudget,
      removeCategoryBudget,
      savePreferences,
      saveProfileName,
      online,
      syncStatus,
      pendingChanges: queueItems,
      syncNow,
      discardChange,
      resolveConflict,
    }),
    [
      configured,
      userId,
      loading,
      error,
      reload,
      transactions,
      budgetState,
      preferences,
      unreadNotifications,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      setDailyLimit,
      setMonthlyBudget,
      setCategoryBudget,
      removeCategoryBudget,
      savePreferences,
      saveProfileName,
      online,
      syncStatus,
      queueItems,
      syncNow,
      discardChange,
      resolveConflict,
    ]
  )

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  )
}
