import { useState } from "react"
import { format } from "date-fns"
import { PencilIcon } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { ConfirmModal } from "@/components/shared/modal"
import { FinanceGate } from "@/components/shared/finance-gate"
import { DataModeBadge } from "@/components/shared/data-mode-badge"
import { Button } from "@/components/ui/button"
import { BudgetAmountModal } from "@/components/budgets/budget-amount-modal"
import { BudgetHistoryCard } from "@/components/budgets/budget-history-card"
import { BudgetWarnings } from "@/components/budgets/budget-warnings"
import { CategoryBudgetModal } from "@/components/budgets/category-budget-modal"
import { CategoryBudgetsCard } from "@/components/budgets/category-budgets-card"
import { DailyBudgetCard } from "@/components/budgets/daily-budget-card"
import { MonthComparisonCard } from "@/components/budgets/month-comparison-card"
import { MonthlyBudgetCard } from "@/components/budgets/monthly-budget-card"
import { SpendingCalendar } from "@/components/budgets/spending-calendar"
import { useBudgets } from "@/components/budgets/use-budgets"
import { useTransactions } from "@/components/transactions/use-transactions"
import { formatMoney } from "@/lib/money"
import type { TransactionCategory } from "@/lib/transactions"

function errorText(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Please try again."
}

/**
 * Budget management: daily limit, monthly budget, category budgets,
 * spending calendar, history and previous-month comparison.
 * Spending always comes from the user's real transactions. Limits are saved
 * to the signed-in user's Supabase rows. Sample mode is used only when
 * Supabase is not configured.
 */
export function BudgetsPage() {
  const { transactions } = useTransactions()
  const {
    state,
    setDailyLimit,
    setMonthlyBudget,
    setCategoryBudget,
    removeCategoryBudget,
  } = useBudgets()

  const [dailyOpen, setDailyOpen] = useState(false)
  const [monthlyOpen, setMonthlyOpen] = useState(false)
  const [categoryModal, setCategoryModal] = useState<{
    open: boolean
    category: TransactionCategory | null
  }>({ open: false, category: null })
  const [removingCategory, setRemovingCategory] =
    useState<TransactionCategory | null>(null)
  const [removingBusy, setRemovingBusy] = useState(false)

  const [now] = useState(() => new Date())
  const monthName = format(now, "MMMM yyyy")
  const budgetedCategories = Object.keys(
    state.categoryBudgets
  ) as TransactionCategory[]
  const removingLimit = removingCategory
    ? state.categoryBudgets[removingCategory]
    : undefined

  function openAddCategory() {
    setCategoryModal({ open: true, category: null })
  }

  function openEditCategory(category: TransactionCategory) {
    setCategoryModal({ open: true, category })
  }

  function handleCategoryOpenChange(open: boolean) {
    setCategoryModal((previous) =>
      open ? { ...previous, open: true } : { open: false, category: null }
    )
  }

  async function handleDailySave(amount: number): Promise<boolean> {
    try {
      await setDailyLimit(amount)
      toast.success("Daily limit updated", {
        description: `New limit: ${formatMoney(amount)} per day.`,
      })
      return true
    } catch (error) {
      toast.error("Could not save the daily limit", {
        description: errorText(error),
      })
      return false
    }
  }

  async function handleMonthlySave(amount: number): Promise<boolean> {
    try {
      await setMonthlyBudget(amount)
      toast.success("Monthly budget updated", {
        description: `New budget: ${formatMoney(amount)} for ${monthName}.`,
      })
      return true
    } catch (error) {
      toast.error("Could not save the monthly budget", {
        description: errorText(error),
      })
      return false
    }
  }

  async function handleSaveCategory(
    category: TransactionCategory,
    amount: number
  ): Promise<boolean> {
    const isEdit = categoryModal.category !== null
    try {
      await setCategoryBudget(category, amount)
      toast.success(
        isEdit ? "Category budget updated" : "Category budget added",
        {
          description: `${category} · ${formatMoney(amount)} per month`,
        }
      )
      return true
    } catch (error) {
      toast.error("Could not save the category budget", {
        description: errorText(error),
      })
      return false
    }
  }

  async function handleConfirmRemove() {
    if (!removingCategory || removingBusy) return
    const category = removingCategory
    setRemovingBusy(true)
    try {
      await removeCategoryBudget(category)
      toast.success("Category budget removed", {
        description: `${category} no longer has a monthly limit.`,
      })
    } catch (error) {
      toast.error("Could not remove the category budget", {
        description: errorText(error),
      })
    } finally {
      setRemovingBusy(false)
      setRemovingCategory(null)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Budgets"
        description="Set daily and monthly limits. Track spending and catch overspending early."
        actions={
          <>
            <DataModeBadge />
            <Button onClick={() => setMonthlyOpen(true)}>
              <PencilIcon />
              Edit monthly budget
            </Button>
          </>
        }
      />

      <FinanceGate>
        <div className="space-y-5">
          <BudgetWarnings transactions={transactions} state={state} />

          <div className="grid gap-4 lg:grid-cols-2">
            <DailyBudgetCard
              transactions={transactions}
              dailyLimit={state.dailyLimit}
              onEditLimit={() => setDailyOpen(true)}
            />
            <MonthlyBudgetCard
              transactions={transactions}
              state={state}
              onEditBudget={() => setMonthlyOpen(true)}
            />
          </div>

          <CategoryBudgetsCard
            transactions={transactions}
            categoryBudgets={state.categoryBudgets}
            onAdd={openAddCategory}
            onEdit={openEditCategory}
            onRemove={setRemovingCategory}
          />

          <div className="grid gap-4 xl:grid-cols-3">
            <SpendingCalendar
              transactions={transactions}
              dailyLimit={state.dailyLimit}
              className="xl:col-span-2"
            />
            <MonthComparisonCard transactions={transactions} state={state} />
          </div>

          <BudgetHistoryCard transactions={transactions} state={state} />
        </div>
      </FinanceGate>

      <BudgetAmountModal
        key={dailyOpen ? "daily-open" : "daily-closed"}
        open={dailyOpen}
        onOpenChange={setDailyOpen}
        inputId="daily-limit"
        title="Set daily limit"
        description="Set the most you want to spend in one day."
        fieldLabel="Daily limit"
        submitLabel="Save daily limit"
        initialAmount={state.dailyLimit}
        hint={`Current limit: ${formatMoney(state.dailyLimit)} per day.`}
        onSave={handleDailySave}
      />

      <BudgetAmountModal
        key={monthlyOpen ? "monthly-open" : "monthly-closed"}
        open={monthlyOpen}
        onOpenChange={setMonthlyOpen}
        inputId="monthly-budget"
        title="Edit monthly budget"
        description={`Set the total you want to spend in ${monthName}.`}
        fieldLabel="Monthly budget"
        submitLabel="Save monthly budget"
        initialAmount={state.monthlyBudget}
        hint={`Current budget: ${formatMoney(state.monthlyBudget)} for ${monthName}.`}
        onSave={handleMonthlySave}
      />

      <CategoryBudgetModal
        key={
          categoryModal.open
            ? (categoryModal.category ?? "new-category")
            : "category-closed"
        }
        open={categoryModal.open}
        onOpenChange={handleCategoryOpenChange}
        category={categoryModal.category}
        existingCategories={budgetedCategories}
        currentAmount={
          categoryModal.category
            ? (state.categoryBudgets[categoryModal.category] ?? 0)
            : 0
        }
        onSave={handleSaveCategory}
      />

      <ConfirmModal
        open={removingCategory !== null}
        onOpenChange={(open) => {
          if (!open && !removingBusy) setRemovingCategory(null)
        }}
        title={`Remove ${removingCategory ?? ""} budget?`}
        description={
          removingCategory && removingLimit !== undefined
            ? `The ${formatMoney(removingLimit)} ${removingCategory} limit will be removed. Your transactions stay the same.`
            : undefined
        }
        confirmLabel={removingBusy ? "Removing…" : "Remove budget"}
        cancelLabel="Cancel"
        confirmDisabled={removingBusy}
        onConfirm={() => {
          void handleConfirmRemove()
        }}
        variant="destructive"
      />
    </div>
  )
}
