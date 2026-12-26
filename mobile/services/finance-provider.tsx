import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { AppState } from "react-native"
import * as Crypto from "expo-crypto"
import { useAuth } from "./auth-provider"
import { isSupabaseConfigured, supabaseProblem } from "./supabase"
import {
  fetchCategories,
  fetchDailyBudgets,
  fetchTransactions,
  fetchCategoryBudgets,
  fetchMonthlyBudgets,
  fetchPreferences,
  saveProfileName as saveProfileNameRow,
} from "./finance-service"
import {
  buildBudgetState,
  emptyBudgetState,
  mapTransactionRow,
  monthStartISO,
  resolveCategoryId,
  toTransactionColumns,
  type CategoryRow,
} from "./mappers"
import {
  applyServerSnapshot,
  deleteLocalCategoryBudget,
  deleteLocalTransaction,
  getLocalTransaction,
  insertLocalTransaction,
  listLocalQueue,
  loadLocalFinance,
  offlineQueueStore,
  openOfflineDb,
  replaceLocalTransaction,
  saveLocalCategoryBudget,
  saveLocalDailyBudget,
  saveLocalMonthlyBudget,
  saveLocalPreferences,
  setLocalTransactionStatus,
  updateLocalTransaction,
  type LocalFinance,
  type ServerSnapshot,
} from "./offline/db"
import { supabaseSyncBackend } from "./offline/backend"
import { processQueue } from "./offline/sync-engine"
import {
  enqueueCategoryBudget,
  enqueueCategoryBudgetDelete,
  enqueueDailyBudget,
  enqueueMonthlyBudget,
  enqueuePreferences,
  enqueueTransactionCreate,
  enqueueTransactionDelete,
  enqueueTransactionUpdate,
  requeueConflictAsCreate,
  requeueConflictKeepLocal,
} from "./offline/queue"
import { deriveSyncStatus } from "./offline/status"
import type {
  LocalSyncState,
  QueueItem,
  SyncStatus,
  TransactionRow as OfflineTransactionRow,
} from "./offline/types"
import {
  DEFAULT_PREFERENCES,
  type Preferences,
} from "../../shared/types/preferences"
import {
  todayISO,
  type Transaction,
  type TransactionCategory,
  type TransactionInput,
} from "../../shared/types/transactions"
import {
  BUDGET_THRESHOLDS,
  type BudgetState,
} from "../../shared/business-logic/budget"
import { setActiveCurrency, formatMoney } from "../../shared/utils/money"
import { AppError, errorText } from "../utils/errors"
import { useOnline } from "../hooks/use-network"
import { createNotification, hasNotificationSince } from "./notification-service"

export type ConflictChoice = "local" | "server"

type FinanceContextValue = {
  configured: boolean
  loading: boolean
  error: string | null
  reload: () => void
  online: boolean
  /** Kept for screens that still show the old cache banner. */
  fromCache: boolean
  cacheSavedAt: string | null
  transactions: Transaction[]
  /** Sync state of each local transaction: synced, pending, failed, conflict. */
  transactionSync: Record<string, LocalSyncState>
  budgetState: BudgetState
  preferences: Preferences
  addTransaction: (input: TransactionInput) => Promise<Transaction>
  updateTransaction: (id: string, input: TransactionInput) => Promise<void>
  deleteTransaction: (id: string) => Promise<void>
  setDailyLimit: (amount: number) => Promise<void>
  setMonthlyBudget: (amount: number) => Promise<void>
  setCategoryBudget: (category: TransactionCategory, amount: number) => Promise<void>
  removeCategoryBudget: (category: TransactionCategory) => Promise<void>
  savePreferences: (patch: Partial<Preferences>) => Promise<void>
  saveProfileName: (fullName: string) => Promise<void>
  syncStatus: SyncStatus
  syncing: boolean
  lastSyncAt: string | null
  queueItems: QueueItem[]
  pendingCount: number
  failedCount: number
  conflictCount: number
  syncNow: () => Promise<void>
  resolveConflict: (itemId: string, choice: ConflictChoice) => Promise<void>
  retryChange: (itemId: string) => Promise<void>
  discardChange: (itemId: string) => Promise<void>
}

const FinanceContext = createContext<FinanceContextValue | null>(null)

export function useFinance(): FinanceContextValue {
  const context = useContext(FinanceContext)
  if (!context) throw new Error("useFinance must be used inside FinanceProvider")
  return context
}

async function sendBudgetWarning(input: {
  userId: string
  type: "budget_daily" | "budget_monthly" | "budget_category"
  label: string
  limit: number
  spent: number
  sinceISO: string
  data: Record<string, string>
}) {
  const { userId, type, label, limit, spent, sinceISO, data } = input
  if (limit <= 0) return
  const ratio = spent / limit
  if (ratio < BUDGET_THRESHOLDS.alert / 100) return
  const tier = ratio >= 1 ? "over" : "near"
  const marker = { ...data, tier }
  try {
    const already = await hasNotificationSince({
      userId,
      type,
      sinceISO,
      data: marker,
    })
    if (already) return
    const title = tier === "over" ? `${label} exceeded` : `${label} warning`
    const body =
      tier === "over"
        ? `${formatMoney(spent)} spent against a ${formatMoney(limit)} budget.`
        : `${formatMoney(spent)} spent of a ${formatMoney(limit)} budget. You are close to the limit.`
    await createNotification({ userId, type, title, body, data: marker })
  } catch (error) {
    console.warn("[spendly] budget notification failed", error)
  }
}

async function sendBudgetWarningsForNewExpense(params: {
  userId: string
  input: TransactionInput
  transactions: Transaction[]
  budgetState: BudgetState
}) {
  const { userId, input, transactions, budgetState } = params
  if (input.type !== "expense") return
  const now = new Date()
  const dayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).toISOString()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
  const today = todayISO()
  const thisMonth = today.slice(0, 7)
  const sum = (filter: (t: Transaction) => boolean) =>
    transactions
      .filter((t) => t.type === "expense" && filter(t))
      .reduce((total, t) => total + t.amount, 0)

  await sendBudgetWarning({
    userId,
    type: "budget_daily",
    label: "Daily budget",
    limit: budgetState.dailyLimit,
    spent: sum((t) => t.date === today),
    sinceISO: dayStart,
    data: { budget: "daily" },
  })
  await sendBudgetWarning({
    userId,
    type: "budget_monthly",
    label: "Monthly budget",
    limit: budgetState.monthlyBudget,
    spent: sum((t) => t.date.startsWith(thisMonth)),
    sinceISO: monthStart,
    data: { budget: "monthly" },
  })
  await sendBudgetWarning({
    userId,
    type: "budget_category",
    label: `${input.category} budget`,
    limit: budgetState.categoryBudgets[input.category] ?? 0,
    spent: sum(
      (t) => t.category === input.category && t.date.startsWith(thisMonth)
    ),
    sinceISO: monthStart,
    data: { budget: "category", category: input.category },
  })
}

type SyncRunResult = { pullError: unknown | null; attempted: boolean }

function localRowForCreate(
  userId: string,
  local: {
    id: string
    title: string
    amount: number
    type: "expense" | "income"
    category_id: string | null
    date: string
    method: OfflineTransactionRow["method"]
    description: string
    created_at: string
  }
): OfflineTransactionRow {
  return {
    id: local.id,
    user_id: userId,
    title: local.title,
    amount: local.amount,
    type: local.type,
    category_id: local.category_id,
    date: local.date,
    method: local.method,
    description: local.description,
    created_at: local.created_at,
    updated_at: new Date().toISOString(),
  }
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured
  const online = useOnline()
  const { user, refreshProfile } = useAuth()
  const userId = user?.id ?? null

  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [transactionSync, setTransactionSync] = useState<
    Record<string, LocalSyncState>
  >({})
  const [budgetState, setBudgetState] = useState<BudgetState>(() =>
    emptyBudgetState()
  )
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES)
  const [loading, setLoading] = useState(configured)
  const [error, setError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [queueItems, setQueueItems] = useState<QueueItem[]>([])
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null)

  const onlineRef = useRef(online)
  const categoriesRef = useRef<CategoryRow[]>([])
  const transactionsRef = useRef<Transaction[]>([])
  const budgetRef = useRef<BudgetState>(budgetState)
  const preferencesRef = useRef<Preferences>(preferences)
  const wasOnlineRef = useRef(online)
  const syncingPromiseRef = useRef<Promise<SyncRunResult> | null>(null)
  const syncAgainRef = useRef(false)

  const refreshLocal = useCallback(
    async (uid: string): Promise<LocalFinance> => {
      const local = await loadLocalFinance(uid)
      const mapped = local.transactions.map((row) =>
        mapTransactionRow(row, local.categories)
      )
      const budget = buildBudgetState(
        { daily: local.daily, monthly: local.monthly, category: local.category },
        local.categories,
        new Date()
      )
      const prefs = local.preferences ?? DEFAULT_PREFERENCES
      const states: Record<string, LocalSyncState> = {}
      for (const row of local.transactions) {
        states[row.id] = row.sync_status
      }

      categoriesRef.current = local.categories
      transactionsRef.current = mapped
      budgetRef.current = budget
      preferencesRef.current = prefs

      setTransactions(mapped)
      setTransactionSync(states)
      setBudgetState(budget)
      setPreferences(prefs)
      setActiveCurrency(prefs.currency)
      setLastSyncAt(local.lastSyncAt)
      return local
    },
    []
  )

  const refreshQueue = useCallback(async (uid: string): Promise<void> => {
    const items = await listLocalQueue(uid)
    setQueueItems(items)
  }, [])

  const pullFromServer = useCallback(async (uid: string): Promise<void> => {
    const monthIso = monthStartISO(new Date())
    const cats = await fetchCategories()
    const [txRows, daily, monthly, category, prefs] = await Promise.all([
      fetchTransactions(uid),
      fetchDailyBudgets(uid),
      fetchMonthlyBudgets(uid),
      fetchCategoryBudgets(uid, monthIso),
      fetchPreferences(uid),
    ])
    const snapshot: ServerSnapshot = {
      categories: cats,
      transactions: txRows as unknown as OfflineTransactionRow[],
      daily,
      monthly,
      category,
      preferences: prefs,
    }
    await applyServerSnapshot(uid, snapshot)
  }, [])

  const runSync = useCallback(
    async (uid: string): Promise<SyncRunResult> => {
      if (!configured || !uid) return { pullError: null, attempted: false }
      if (syncingPromiseRef.current) {
        syncAgainRef.current = true
        return syncingPromiseRef.current
      }

      const runOnce = async (): Promise<SyncRunResult> => {
        const out: SyncRunResult = { pullError: null, attempted: false }
        if (!onlineRef.current) return out
        out.attempted = true
        setSyncing(true)
        try {
          let offlineStop = false
          try {
            const queueResult = await processQueue({
              userId: uid,
              store: offlineQueueStore,
              backend: supabaseSyncBackend,
              isOnline: () => onlineRef.current,
              onOutcome: async (outcome) => {
                if (outcome.item.entity !== "transaction") return
                const id = outcome.item.entityId
                if (outcome.kind === "synced") {
                  if (outcome.row) {
                    await replaceLocalTransaction(outcome.row, "synced")
                  } else {
                    await deleteLocalTransaction(uid, id)
                  }
                } else if (outcome.kind === "conflict") {
                  await setLocalTransactionStatus(uid, id, "conflict")
                } else if (outcome.kind === "failed") {
                  await setLocalTransactionStatus(uid, id, "failed")
                }
              },
            })
            offlineStop = queueResult.offline
          } catch (caught) {
            console.warn("[spendly] queue sync failed", caught)
          }

          if (!offlineStop && onlineRef.current) {
            try {
              await pullFromServer(uid)
            } catch (caught) {
              out.pullError = caught
            }
          }
          return out
        } finally {
          await refreshLocal(uid).catch(() => {})
          await refreshQueue(uid).catch(() => {})
          setSyncing(false)
        }
      }

      let result: SyncRunResult = { pullError: null, attempted: false }
      do {
        syncAgainRef.current = false
        const promise = runOnce()
        syncingPromiseRef.current = promise
        try {
          result = await promise
        } finally {
          syncingPromiseRef.current = null
        }
      } while (syncAgainRef.current && onlineRef.current)
      return result
    },
    [configured, pullFromServer, refreshLocal, refreshQueue]
  )

  // First load for a user: show local data at once, then sync if online.
  useEffect(() => {
    if (!configured) {
      setError(supabaseProblem)
      setLoading(false)
      return
    }
    if (!userId) {
      categoriesRef.current = []
      transactionsRef.current = []
      budgetRef.current = emptyBudgetState()
      preferencesRef.current = DEFAULT_PREFERENCES
      setTransactions([])
      setTransactionSync({})
      setBudgetState(emptyBudgetState())
      setPreferences(DEFAULT_PREFERENCES)
      setActiveCurrency(DEFAULT_PREFERENCES.currency)
      setQueueItems([])
      setLastSyncAt(null)
      setError(null)
      setSyncing(false)
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)

    void (async () => {
      try {
        await openOfflineDb()
        const local = await refreshLocal(userId)
        await refreshQueue(userId)
        if (!active) return
        const hasLocalData = local.transactions.length > 0 || local.lastSyncAt !== null
        if (hasLocalData) setLoading(false)

        if (onlineRef.current) {
          const result = await runSync(userId)
          if (!active) return
          if (result.pullError && !hasLocalData) {
            setError(
              errorText(result.pullError, "Could not load your financial data.")
            )
          } else if (!result.pullError) {
            setError(null)
          }
        }
      } catch (caught) {
        if (active) {
          setError(errorText(caught, "Could not load your financial data."))
        }
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [configured, userId, refreshLocal, refreshQueue, runSync])

  // Network changes: sync the queue when the connection returns.
  useEffect(() => {
    onlineRef.current = online
    const was = wasOnlineRef.current
    wasOnlineRef.current = online
    if (!configured || !userId) return
    if (online && !was) {
      void runSync(userId).then((result) => {
        if (!result.pullError) setError(null)
      })
    } else if (!online) {
      void refreshLocal(userId).catch(() => {})
      void refreshQueue(userId).catch(() => {})
    }
  }, [online, configured, userId, runSync, refreshLocal, refreshQueue])

  // Returning to the app is a good moment to catch up with other devices.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && configured && userId && onlineRef.current) {
        void runSync(userId)
      }
    })
    return () => subscription.remove()
  }, [configured, userId, runSync])

  const reload = useCallback(() => {
    if (!configured || !userId) return
    void (async () => {
      try {
        await refreshLocal(userId)
        await refreshQueue(userId)
        if (onlineRef.current) {
          const result = await runSync(userId)
          setError(
            result.pullError
              ? errorText(
                  result.pullError,
                  "Could not reach Spendly. Saved data stays on this device."
                )
              : null
          )
        }
      } catch (caught) {
        setError(errorText(caught, "Could not load your financial data."))
      }
    })()
  }, [configured, userId, refreshLocal, refreshQueue, runSync])

  const syncNow = useCallback(async (): Promise<void> => {
    if (!configured || !userId) return
    await refreshLocal(userId).catch(() => {})
    const result = await runSync(userId)
    if (result.pullError) {
      setError(
        errorText(
          result.pullError,
          "Could not reach Spendly. Saved data stays on this device."
        )
      )
    } else {
      setError(null)
    }
  }, [configured, userId, refreshLocal, runSync])

  // --- Transactions -----------------------------------------------------------

  const addTransaction = useCallback(
    async (input: TransactionInput): Promise<Transaction> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to save a transaction.")
      }
      const now = new Date().toISOString()
      const id = Crypto.randomUUID()
      const row: OfflineTransactionRow = {
        id,
        user_id: userId,
        ...toTransactionColumns(input, categoriesRef.current),
        created_at: now,
        updated_at: now,
      }
      await openOfflineDb()
      await insertLocalTransaction(row, "pending")
      await enqueueTransactionCreate(offlineQueueStore, userId, row, now)
      await refreshLocal(userId)
      await refreshQueue(userId)

      if (onlineRef.current) {
        await runSync(userId)
        if (
          input.type === "expense" &&
          preferencesRef.current.notifyBudgetWarnings
        ) {
          void sendBudgetWarningsForNewExpense({
            userId,
            input,
            transactions: transactionsRef.current,
            budgetState: budgetRef.current,
          }).catch((warningError) => {
            console.warn("[spendly] budget warning failed", warningError)
          })
        }
      }
      return mapTransactionRow(row, categoriesRef.current)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const updateTransaction = useCallback(
    async (id: string, input: TransactionInput): Promise<void> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to edit a transaction.")
      }
      const local = await getLocalTransaction(userId, id)
      if (!local) {
        throw new AppError(
          "This transaction is not on this device. Pull to refresh, then try again."
        )
      }
      const now = new Date().toISOString()
      const columns = toTransactionColumns(input, categoriesRef.current)
      await updateLocalTransaction(userId, id, columns, now, "pending")
      await enqueueTransactionUpdate(
        offlineQueueStore,
        userId,
        id,
        columns,
        local.updated_at,
        now
      )
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const deleteTransaction = useCallback(
    async (id: string): Promise<void> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to delete a transaction.")
      }
      const local = await getLocalTransaction(userId, id)
      if (!local) {
        throw new AppError(
          "This transaction is not on this device. Pull to refresh, then try again."
        )
      }
      const now = new Date().toISOString()
      await deleteLocalTransaction(userId, id)
      await enqueueTransactionDelete(
        offlineQueueStore,
        userId,
        id,
        local.updated_at,
        now
      )
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  // --- Budgets ----------------------------------------------------------------

  const setDailyLimit = useCallback(
    async (amount: number): Promise<void> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to change budgets.")
      }
      const date = todayISO()
      const now = new Date().toISOString()
      await saveLocalDailyBudget(userId, date, amount, now)
      await enqueueDailyBudget(offlineQueueStore, userId, date, amount, now)
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const setMonthlyBudget = useCallback(
    async (amount: number): Promise<void> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to change budgets.")
      }
      const month = monthStartISO(new Date())
      const now = new Date().toISOString()
      await saveLocalMonthlyBudget(userId, month, amount, now)
      await enqueueMonthlyBudget(offlineQueueStore, userId, month, amount, now)
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const setCategoryBudget = useCallback(
    async (category: TransactionCategory, amount: number): Promise<void> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to change budgets.")
      }
      const categoryId = resolveCategoryId(categoriesRef.current, category)
      const month = monthStartISO(new Date())
      const now = new Date().toISOString()
      await saveLocalCategoryBudget(userId, categoryId, month, amount, now)
      await enqueueCategoryBudget(
        offlineQueueStore,
        userId,
        categoryId,
        month,
        amount,
        now
      )
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const removeCategoryBudget = useCallback(
    async (category: TransactionCategory): Promise<void> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to change budgets.")
      }
      const categoryId = resolveCategoryId(categoriesRef.current, category)
      const month = monthStartISO(new Date())
      const now = new Date().toISOString()
      await deleteLocalCategoryBudget(userId, categoryId, month)
      await enqueueCategoryBudgetDelete(
        offlineQueueStore,
        userId,
        categoryId,
        month,
        now
      )
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const savePreferencesFn = useCallback(
    async (patch: Partial<Preferences>) => {
      if (!configured || !userId) {
        throw new AppError("Sign in to change settings.")
      }
      const next = { ...preferencesRef.current, ...patch }
      const now = new Date().toISOString()
      await saveLocalPreferences(userId, next)
      await enqueuePreferences(offlineQueueStore, userId, next, now)
      preferencesRef.current = next
      setPreferences(next)
      setActiveCurrency(next.currency)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshQueue, runSync]
  )

  const saveProfileNameFn = useCallback(
    async (fullName: string): Promise<void> => {
      if (!configured || !userId) {
        throw new AppError("Sign in to edit your profile.")
      }
      if (!onlineRef.current) {
        throw new AppError(
          "You are offline. Connect to the internet to change your profile name."
        )
      }
      await saveProfileNameRow(userId, fullName)
      await refreshProfile()
    },
    [configured, userId, refreshProfile]
  )

  // --- Queue actions ----------------------------------------------------------

  const resolveConflict = useCallback(
    async (itemId: string, choice: ConflictChoice): Promise<void> => {
      if (!configured || !userId) return
      const item = await offlineQueueStore.get(itemId)
      if (!item || item.status !== "conflict") return

      if (choice === "server") {
        if (item.entity === "transaction") {
          const serverRow = item.serverRow ?? null
          if (serverRow) {
            await replaceLocalTransaction(serverRow, "synced")
          } else {
            await deleteLocalTransaction(userId, item.entityId)
          }
        }
        await offlineQueueStore.delete(itemId)
        await refreshLocal(userId)
        await refreshQueue(userId)
        return
      }

      // Keep the local copy.
      if (item.entity === "transaction") {
        if (item.op === "update" || item.op === "delete") {
          if (item.serverRow) {
            await requeueConflictKeepLocal(offlineQueueStore, item)
          } else if (item.op === "update") {
            const local = await getLocalTransaction(userId, item.entityId)
            if (!local) {
              await offlineQueueStore.delete(itemId)
            } else {
              const row = localRowForCreate(userId, local)
              await requeueConflictAsCreate(offlineQueueStore, item, row)
              await setLocalTransactionStatus(userId, item.entityId, "pending")
            }
          } else {
            await offlineQueueStore.delete(itemId)
          }
        } else {
          await offlineQueueStore.put({
            ...item,
            status: "pending",
            lastError: null,
            serverRow: undefined,
            attempts: 0,
            updatedAt: new Date().toISOString(),
          })
        }
      }
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const retryChange = useCallback(
    async (itemId: string): Promise<void> => {
      if (!configured || !userId) return
      const item = await offlineQueueStore.get(itemId)
      if (!item || item.status === "conflict") return
      await offlineQueueStore.put({
        ...item,
        status: "pending",
        lastError: null,
        attempts: 0,
        updatedAt: new Date().toISOString(),
      })
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshQueue, runSync]
  )

  const discardChange = useCallback(
    async (itemId: string): Promise<void> => {
      if (!configured || !userId) return
      const item = await offlineQueueStore.get(itemId)
      if (!item) return
      await offlineQueueStore.delete(itemId)

      if (item.entity === "transaction") {
        if (item.op === "create") {
          // The record never reached Supabase, so remove it from the device too.
          await deleteLocalTransaction(userId, item.entityId)
        } else {
          const serverRow =
            item.serverRow ??
            (onlineRef.current
              ? await supabaseSyncBackend
                  .getTransaction(userId, item.entityId)
                  .catch(() => null)
              : null)
          if (serverRow) {
            await replaceLocalTransaction(serverRow, "synced")
          } else if (item.op === "update") {
            // The server copy is gone; the next pull removes or restores it.
            await setLocalTransactionStatus(userId, item.entityId, "synced")
          }
        }
      }
      await refreshLocal(userId)
      await refreshQueue(userId)
      if (onlineRef.current) await runSync(userId)
    },
    [configured, userId, refreshLocal, refreshQueue, runSync]
  )

  const pendingCount = queueItems.filter((item) => item.status === "pending").length
  const failedCount = queueItems.filter((item) => item.status === "failed").length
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
      loading,
      error,
      reload,
      online,
      fromCache: false,
      cacheSavedAt: lastSyncAt,
      transactions,
      transactionSync,
      budgetState,
      preferences,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      setDailyLimit,
      setMonthlyBudget,
      setCategoryBudget,
      removeCategoryBudget,
      savePreferences: savePreferencesFn,
      saveProfileName: saveProfileNameFn,
      syncStatus,
      syncing,
      lastSyncAt,
      queueItems,
      pendingCount,
      failedCount,
      conflictCount,
      syncNow,
      resolveConflict,
      retryChange,
      discardChange,
    }),
    [
      configured,
      loading,
      error,
      reload,
      online,
      lastSyncAt,
      transactions,
      transactionSync,
      budgetState,
      preferences,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      setDailyLimit,
      setMonthlyBudget,
      setCategoryBudget,
      removeCategoryBudget,
      savePreferencesFn,
      saveProfileNameFn,
      syncStatus,
      syncing,
      queueItems,
      pendingCount,
      failedCount,
      conflictCount,
      syncNow,
      resolveConflict,
      retryChange,
      discardChange,
    ]
  )

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  )
}

