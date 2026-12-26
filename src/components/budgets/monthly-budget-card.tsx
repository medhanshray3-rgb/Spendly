import { useState } from "react"
import { format } from "date-fns"
import { PencilIcon } from "lucide-react"
import { SectionCard } from "@/components/dashboard/section-card"
import { BudgetProgress } from "@/components/budgets/budget-progress"
import { BudgetStat } from "@/components/budgets/budget-stat"
import { BudgetStatusBadge } from "@/components/budgets/budget-status-badge"
import { Button } from "@/components/ui/button"
import {
  BUDGET_TIER_META,
  formatPercent,
  getMonthlySummary,
  type BudgetState,
} from "@/lib/budget"
import { formatMoney } from "@/lib/money"
import type { Transaction } from "@/lib/transactions"
import { cn } from "@/lib/utils"

type MonthlyBudgetCardProps = {
  transactions: Transaction[]
  state: BudgetState
  onEditBudget: () => void
  className?: string
}

/** This month's spending against the monthly budget. */
export function MonthlyBudgetCard({
  transactions,
  state,
  onEditBudget,
  className,
}: MonthlyBudgetCardProps) {
  const [now] = useState(() => new Date())
  const summary = getMonthlySummary(transactions, state, now)
  const meta = BUDGET_TIER_META[summary.tier]
  const over = summary.remaining < 0

  const note = over
    ? `You are ${formatMoney(-summary.remaining)} over budget.`
    : summary.daysLeft === 0
      ? `Last day of the month. ${formatMoney(summary.remaining)} is left to spend.`
      : `${summary.daysLeft} ${
          summary.daysLeft === 1 ? "day" : "days"
        } left in ${format(now, "MMMM")}. About ${formatMoney(
          summary.safeDailySpend
        )} per day keeps you on track.`

  return (
    <SectionCard
      className={cn("h-full", className)}
      title="Monthly budget"
      description={format(now, "MMMM yyyy")}
      action={
        <Button variant="outline" size="sm" onClick={onEditBudget}>
          <PencilIcon />
          Edit budget
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p
              className={cn(
                "num font-heading text-3xl font-semibold tracking-tight",
                meta.text
              )}
            >
              {formatPercent(summary.percent)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              of monthly budget used
            </p>
          </div>
          <BudgetStatusBadge tier={summary.tier} />
        </div>

        <BudgetProgress
          percent={summary.percent}
          tier={summary.tier}
          label="Monthly budget used"
        />

        <dl className="grid grid-cols-3 gap-2 sm:gap-3">
          <BudgetStat
            label="Monthly budget"
            value={formatMoney(summary.budget)}
          />
          <BudgetStat
            label="Spent this month"
            value={formatMoney(summary.spent)}
          />
          <BudgetStat
            label={over ? "Over budget" : "Remaining"}
            value={formatMoney(Math.abs(summary.remaining))}
            valueClassName={
              over
                ? "text-destructive"
                : summary.tier === "safe"
                  ? "text-primary"
                  : meta.text
            }
          />
        </dl>

        <p
          className={cn(
            "text-xs leading-relaxed",
            over
              ? "text-destructive"
              : summary.tier === "safe"
                ? "text-muted-foreground"
                : meta.text
          )}
        >
          {note}
        </p>
      </div>
    </SectionCard>
  )
}
