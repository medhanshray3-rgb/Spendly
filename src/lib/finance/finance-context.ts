import { createContext, useContext } from "react"
import type { BudgetState } from "@/lib/budget"
import type { Preferences } from "@/lib/preferences"
import type {
  Transaction,
  TransactionCategory,
  TransactionInput,
} from "@/lib/transactions"
import type { QueueItem, SyncStatus } from "@/lib/offline/types"

/** Outcome of a local save after the sync engine tried to reach Supabase. */
export type SaveSyncState = "synced" | "pending" | "failed"

export type SaveResult<T> = {
  value: T
  sync: SaveSyncState
}

export type FinanceContextValue = {
  /** False when the Supabase env values are missing or unsafe. */
  configured: boolean
  /** True when the screens run on browser sample data (Supabase not set up). */
  isSample: boolean
  /** True while the user's records are loading from the database. */
  loading: boolean
  /** Message to show when loading failed. Null when the data is fine. */
  error: string | null
  /** Try the first load again after an error. */
  reload: () => void
  transactions: Transaction[]
  budgetState: BudgetState
  preferences: Preferences
  unreadNotifications: number
  addTransaction: (input: TransactionInput) => Promise<SaveResult<Transaction>>
  updateTransaction: (
    id: string,
    input: TransactionInput
  ) => Promise<SaveResult<void>>
  deleteTransaction: (id: string) => Promise<SaveResult<void>>
  setDailyLimit: (amount: number) => Promise<void>
  setMonthlyBudget: (amount: number) => Promise<void>
  setCategoryBudget: (
    category: TransactionCategory,
    amount: number
  ) => Promise<void>
  removeCategoryBudget: (category: TransactionCategory) => Promise<void>
  savePreferences: (patch: Partial<Preferences>) => Promise<void>
  saveProfileName: (fullName: string) => Promise<void>

  /** Offline and sync state for the signed-in user. */
  online: boolean
  syncStatus: SyncStatus
  /** Pending, failed and conflicting queue items for this user. */
  pendingChanges: QueueItem[]
  /** Send pending changes now (also reloads data after a reconnect). */
  syncNow: () => void
  /** Drop a failed change and undo it locally. */
  discardChange: (id: string) => Promise<void>
  /** Pick the local or the server copy for a conflicting change. */
  resolveConflict: (
    id: string,
    choice: "local" | "server"
  ) => Promise<void>
}

export const FinanceContext = createContext<FinanceContextValue | null>(null)

/** Read the signed-in user's transactions, budgets and preferences. */
export function useFinance(): FinanceContextValue {
  const context = useContext(FinanceContext)
  if (!context) {
    throw new Error("useFinance must be used inside FinanceProvider")
  }
  return context
}
