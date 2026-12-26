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
  getDailySummary,
} from "@/lib/budget"
import { formatMoney } from "@/lib/money"
import type { Transaction } from "@/lib/transactions"
import { cn } from "@/lib/utils"

type DailyBudgetCardProps = {
  transactions: Transaction[]
  dailyLimit: number
  onEditLimit: () => void
  className?: string
}

/** Today's spending against the daily limit. */
export function DailyBudgetCard({
  transactions,
  dailyLimit,
  onEditLimit,
  className,
}: DailyBudgetCardProps) {
  const [today] = useState(() => new Date())
  const summary = getDailySummary(transactions, dailyLimit, today)
  const meta = BUDGET_TIER_META[summary.tier]
  const over = summary.remaining < 0

  const note = over
    ? `You are ${formatMoney(-summary.remaining)} over today's limit.`
    : summary.tier === "safe"
      ? `${formatMoney(summary.remaining)} left to spend today.`
      : `Only ${formatMoney(summary.remaining)} left for today. Slow down.`

  return (
    <SectionCard
      className={cn("h-full", className)}
      title="Daily budget"
      description={format(today, "EEEE, d MMMM yyyy")}
      action={
        <Button variant="outline" size="sm" onClick={onEditLimit}>
          <PencilIcon />
          Edit limit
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
              of today's limit used
            </p>
          </div>
          <BudgetStatusBadge tier={summary.tier} />
        </div>

        <BudgetProgress
          percent={summary.percent}
          tier={summary.tier}
          label="Daily limit used"
        />

        <dl className="grid grid-cols-3 gap-2 sm:gap-3">
          <BudgetStat label="Daily limit" value={formatMoney(dailyLimit)} />
          <BudgetStat label="Spent today" value={formatMoney(summary.spent)} />
          <BudgetStat
            label={over ? "Over limit" : "Remaining"}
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
