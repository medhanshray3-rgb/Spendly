import { useMemo, useState } from "react"
import { ArrowLeftRightIcon, PlusIcon, SearchXIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { FinanceGate } from "@/components/shared/finance-gate"
import { DataModeBadge } from "@/components/shared/data-mode-badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { TransactionFilters } from "@/components/transactions/transaction-filters"
import { TransactionFormModal } from "@/components/transactions/transaction-form-modal"
import { DeleteTransactionDialog } from "@/components/transactions/delete-transaction-dialog"
import {
  TransactionMobileList,
  TransactionTable,
} from "@/components/transactions/transaction-table"
import { useTransactions } from "@/components/transactions/use-transactions"
import { useBudgets } from "@/components/budgets/use-budgets"
import { formatMoney } from "@/lib/money"
import { useAuth } from "@/lib/auth/auth-context"
import { generatePersonalMonthlyPdf } from "@/lib/pdf/settlement-report"
import {
  createNotification,
  hasNotificationSince,
} from "@/lib/data/notification-service"
import {
  useFinance,
  type SaveSyncState,
} from "@/lib/finance/finance-context"
import { BUDGET_THRESHOLDS } from "@/lib/budget"
import {
  defaultTransactionQuery,
  getCustomRangeError,
  queryTransactions,
  type TransactionQuery,
} from "@/lib/transaction-query"
import {
  todayISO,
  type Transaction,
  type TransactionInput,
  type TransactionType,
} from "@/lib/transactions"
import { cn } from "@/lib/utils"

function errorText(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Please try again."
}

/** Never tell the user a change is synced until Spendly confirms it. */
function syncNote(sync: SaveSyncState, detail: string): string {
  if (sync === "pending") {
    return `${detail} · Saved on this device. It will sync when you are online.`
  }
  if (sync === "failed") {
    return `${detail} · Saved on this device, but sync failed. Open the sync status to review it.`
  }
  return detail
}

type BudgetWarningInput = {
  userId: string
  type: "budget_daily" | "budget_monthly" | "budget_category"
  label: string
  limit: number
  spent: number
  sinceISO: string
  data: Record<string, string>
}

/** Send one budget alert when spending gets near or over the limit. */
async function sendBudgetWarning(input: BudgetWarningInput): Promise<void> {
  const { userId, type, label, limit, spent, sinceISO, data } = input
  if (limit <= 0) return
  const ratio = spent / limit
  if (ratio < BUDGET_THRESHOLDS.alert / 100) return
  const tier = ratio >= 1 ? "over" : "near"
  const marker = { ...data, tier }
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
}

/**
 * Transaction management: add, edit, delete, search, filter, sort and history.
 * In live mode every change is saved to the signed-in user's Supabase rows.
 * Sample mode is used only when Supabase is not configured.
 */
export function TransactionsPage() {
  const { transactions, addTransaction, updateTransaction, deleteTransaction } =
    useTransactions()
  const { state: budgetState } = useBudgets()
  const { user } = useAuth()
  const { preferences } = useFinance()

  const [query, setQuery] = useState<TransactionQuery>(defaultTransactionQuery)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [formType, setFormType] = useState<TransactionType>("expense")
  const [deleting, setDeleting] = useState<Transaction | null>(null)
  const [deletingBusy, setDeletingBusy] = useState(false)

  const visible = useMemo(
    () => queryTransactions(transactions, query),
    [transactions, query]
  )

  const totals = useMemo(
    () =>
      visible.reduce(
        (sum, transaction) => {
          if (transaction.type === "income") sum.income += transaction.amount
          else sum.expenses += transaction.amount
          return sum
        },
        { income: 0, expenses: 0 }
      ),
    [visible]
  )

  const hasActiveFilters =
    query.search.trim() !== "" ||
    query.category !== "all" ||
    query.method !== "all" ||
    query.datePreset !== "all"

  const rangeError = getCustomRangeError(
    query.datePreset,
    query.fromDate,
    query.toDate
  )

  function updateQuery(patch: Partial<TransactionQuery>) {
    setQuery((previous) => ({ ...previous, ...patch }))
  }

  function clearFilters() {
    setQuery((previous) => ({
      ...defaultTransactionQuery,
      sort: previous.sort,
    }))
  }

  function openAdd(type: TransactionType) {
    setEditing(null)
    setFormType(type)
    setFormOpen(true)
  }

  function openEdit(transaction: Transaction) {
    setEditing(transaction)
    setFormOpen(true)
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open)
    if (!open) setEditing(null)
  }

  async function handleSave(input: TransactionInput): Promise<boolean> {
    try {
      if (editing) {
        const result = await updateTransaction(editing.id, input)
        toast.success("Transaction updated", {
          description: syncNote(
            result.sync,
            `${input.title} · ${formatMoney(input.amount)}`
          ),
        })
        return true
      }

      const result = await addTransaction(input)
      toast.success(
        input.type === "income" ? "Income added" : "Expense added",
        {
          description: syncNote(
            result.sync,
            `${input.title} · ${formatMoney(input.amount)}`
          ),
        }
      )

      // Budget warnings are a best-effort side effect. A failure here must not
      // hide a transaction that was already saved, so it never changes the result.
      // They follow the user's "Budget warnings" switch and are sent once per
      // period and level (near the limit, then over it).
      if (input.type === "expense" && user && preferences.notifyBudgetWarnings) {
        try {
          const now = new Date()
          const dayStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
          ).toISOString()
          const monthStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            1
          ).toISOString()
          const today = todayISO()
          const thisMonth = today.slice(0, 7)
          const totalWith = (filter: (t: Transaction) => boolean) =>
            transactions
              .filter((t) => t.type === "expense" && filter(t))
              .reduce((sum, t) => sum + t.amount, 0) + input.amount

          await sendBudgetWarning({
            userId: user.id,
            type: "budget_daily",
            label: "Daily budget",
            limit: budgetState.dailyLimit,
            spent: totalWith((t) => t.date === today),
            sinceISO: dayStart,
            data: { budget: "daily" },
          })
          await sendBudgetWarning({
            userId: user.id,
            type: "budget_monthly",
            label: "Monthly budget",
            limit: budgetState.monthlyBudget,
            spent: totalWith((t) => t.date.startsWith(thisMonth)),
            sinceISO: monthStart,
            data: { budget: "monthly" },
          })
          const categoryBudget =
            budgetState.categoryBudgets[input.category] ?? 0
          await sendBudgetWarning({
            userId: user.id,
            type: "budget_category",
            label: `${input.category} budget`,
            limit: categoryBudget,
            spent: totalWith(
              (t) =>
                t.category === input.category && t.date.startsWith(thisMonth)
            ),
            sinceISO: monthStart,
            data: { budget: "category", category: input.category },
          })
        } catch (notifyError) {
          console.warn("[spendly] budget notification failed", notifyError)
        }
      }
      return true
    } catch (error) {
      toast.error("Could not save the transaction", {
        description: errorText(error),
      })
      return false
    }
  }

  async function handleConfirmDelete() {
    if (!deleting || deletingBusy) return
    setDeletingBusy(true)
    try {
      const result = await deleteTransaction(deleting.id)
      toast.success("Transaction deleted", {
        description: syncNote(
          result.sync,
          `"${deleting.title}" was removed from your history.`
        ),
      })
      setDeleting(null)
    } catch (error) {
      toast.error("Could not delete the transaction", {
        description: errorText(error),
      })
    } finally {
      setDeletingBusy(false)
    }
  }

  const net = totals.income - totals.expenses

  function handleMonthlyPdf() {
    const month = new Date().toLocaleString("en-IN", { month: "long", year: "numeric" })
    generatePersonalMonthlyPdf({
      userName: "Spendly User",
      month,
      transactions: visible.map((t) => ({
        date: new Date(t.date).toLocaleDateString("en-IN"),
        title: t.title,
        description: t.description,
        type: t.type,
        amount: t.amount,
        category: t.category,
      })),
      totalIncome: totals.income,
      totalExpense: totals.expenses,
    })
    toast.success("PDF generated")
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transactions"
        description="Add, edit and review every expense and income entry in your history."
        actions={
          <>
            <DataModeBadge />
            <Button variant="outline" onClick={handleMonthlyPdf}>
              GENERATE MONTHLY PDF
            </Button>
            <Button variant="outline" onClick={() => openAdd("income")}>
              <PlusIcon />
              Add income
            </Button>
            <Button onClick={() => openAdd("expense")}>
              <PlusIcon />
              Add expense
            </Button>
          </>
        }
      />

      <FinanceGate>
        <div className="space-y-5">
          <Card className="gap-0 py-0">
            <div className="grid divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-5 py-4">
                <p className="text-xs text-muted-foreground">Income in view</p>
                <p className="num mt-1 font-heading text-xl font-semibold tracking-tight text-primary">
                  {formatMoney(totals.income)}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-muted-foreground">
                  Expenses in view
                </p>
                <p className="num mt-1 font-heading text-xl font-semibold tracking-tight text-foreground">
                  {formatMoney(totals.expenses)}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-muted-foreground">Net in view</p>
                <p
                  className={cn(
                    "num mt-1 font-heading text-xl font-semibold tracking-tight",
                    net < 0 ? "text-destructive" : "text-foreground"
                  )}
                >
                  {net > 0 ? "+" : net < 0 ? "−" : ""}
                  {formatMoney(Math.abs(net))}
                </p>
              </div>
            </div>
          </Card>

          <TransactionFilters
            query={query}
            onChange={updateQuery}
            onClear={clearFilters}
            resultCount={visible.length}
            totalCount={transactions.length}
            hasActiveFilters={hasActiveFilters}
          />

          {transactions.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRightIcon}
              title="No transactions yet"
              description="Add your first expense or income to start your history."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="outline" onClick={() => openAdd("income")}>
                    <PlusIcon />
                    Add income
                  </Button>
                  <Button onClick={() => openAdd("expense")}>
                    <PlusIcon />
                    Add expense
                  </Button>
                </div>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={SearchXIcon}
              title="No transactions match your filters"
              description={
                rangeError
                  ? "Fix the date range to see results."
                  : "Try a different search, or clear the filters to see all transactions."
              }
              action={
                <Button variant="outline" onClick={clearFilters}>
                  <XIcon />
                  Clear filters
                </Button>
              }
            />
          ) : (
            <Card className="gap-0 overflow-hidden py-0">
              <TransactionTable
                transactions={visible}
                onEdit={openEdit}
                onDelete={setDeleting}
              />
              <TransactionMobileList
                transactions={visible}
                onEdit={openEdit}
                onDelete={setDeleting}
              />
            </Card>
          )}
        </div>
      </FinanceGate>

      <TransactionFormModal
        key={
          formOpen ? (editing ? editing.id : `new-${formType}`) : "closed"
        }
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        transaction={editing}
        defaultType={formType}
        onSave={handleSave}
      />

      <DeleteTransactionDialog
        transaction={deleting}
        onOpenChange={(open) => {
          if (!open && !deletingBusy) setDeleting(null)
        }}
        onConfirm={() => {
          void handleConfirmDelete()
        }}
        busy={deletingBusy}
      />
    </div>
  )
}
