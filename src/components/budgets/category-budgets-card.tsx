import { useState } from "react"
import { format } from "date-fns"
import { PencilIcon, PlusIcon, Trash2Icon, WalletIcon } from "lucide-react"
import { SectionCard } from "@/components/dashboard/section-card"
import { BudgetProgress } from "@/components/budgets/budget-progress"
import { BudgetStatusBadge } from "@/components/budgets/budget-status-badge"
import { TransactionIcon } from "@/components/transactions/transaction-icon"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import {
  BUDGET_TIER_META,
  formatPercent,
  getBudgetTier,
  getMonthSpending,
  getPercentUsed,
} from "@/lib/budget"
import { formatMoney } from "@/lib/money"
import {
  TRANSACTION_CATEGORIES,
  type Transaction,
  type TransactionCategory,
} from "@/lib/transactions"
import { cn } from "@/lib/utils"

type CategoryBudgetsCardProps = {
  transactions: Transaction[]
  categoryBudgets: Partial<Record<TransactionCategory, number>>
  onAdd: () => void
  onEdit: (category: TransactionCategory) => void
  onRemove: (category: TransactionCategory) => void
}

/** Monthly limits for single categories, with spending from transactions. */
export function CategoryBudgetsCard({
  transactions,
  categoryBudgets,
  onAdd,
  onEdit,
  onRemove,
}: CategoryBudgetsCardProps) {
  const [now] = useState(() => new Date())
  const { byCategory } = getMonthSpending(transactions, now)

  const items = TRANSACTION_CATEGORIES.flatMap((category) => {
    const limit = categoryBudgets[category]
    if (limit === undefined) return []
    const spent = byCategory[category] ?? 0
    const percent = getPercentUsed(spent, limit)
    return [
      {
        category,
        limit,
        spent,
        remaining: limit - spent,
        percent,
        tier: getBudgetTier(percent),
      },
    ]
  })

  const hasRoom = items.length < TRANSACTION_CATEGORIES.length

  return (
    <SectionCard
      title="Category budgets"
      description={`Monthly limits for each category in ${format(now, "MMMM yyyy")}. Spending comes from your transactions.`}
      action={
        hasRoom ? (
          <Button variant="outline" size="sm" onClick={onAdd}>
            <PlusIcon />
            Add category budget
          </Button>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <EmptyState
          icon={WalletIcon}
          title="No category budgets yet"
          description="Set a limit for the categories you want to control."
          className="bg-transparent py-10"
          action={
            <Button onClick={onAdd}>
              <PlusIcon />
              Add category budget
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => {
            const meta = BUDGET_TIER_META[item.tier]
            const over = item.remaining < 0

            return (
              <li key={item.category} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <TransactionIcon
                      category={item.category}
                      type="expense"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-foreground">
                          {item.category}
                        </p>
                        <BudgetStatusBadge tier={item.tier} />
                      </div>
                      <p className="num mt-1 text-xs text-muted-foreground">
                        {formatMoney(item.spent)} of{" "}
                        {formatMoney(item.limit)}{" "}
                        <span className="mx-0.5 text-border">·</span>{" "}
                        {over
                          ? `${formatMoney(-item.remaining)} over`
                          : `${formatMoney(item.remaining)} left`}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={cn(
                        "num mr-1 text-sm font-semibold",
                        meta.text
                      )}
                    >
                      {formatPercent(item.percent)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEdit(item.category)}
                      aria-label={`Edit ${item.category} budget`}
                      title="Edit budget"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <PencilIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onRemove(item.category)}
                      aria-label={`Remove ${item.category} budget`}
                      title="Remove budget"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </div>

                <BudgetProgress
                  percent={item.percent}
                  tier={item.tier}
                  label={`${item.category} budget used`}
                  className="mt-3"
                />
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}
