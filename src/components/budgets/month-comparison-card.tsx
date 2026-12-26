import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  MinusIcon,
} from "lucide-react"
import { SectionCard } from "@/components/dashboard/section-card"
import { BudgetProgress } from "@/components/budgets/budget-progress"
import {
  BUDGET_TIER_META,
  formatPercent,
  getMonthComparison,
  type BudgetState,
  type BudgetTier,
} from "@/lib/budget"
import { formatMoney } from "@/lib/money"
import type { Transaction } from "@/lib/transactions"
import { cn } from "@/lib/utils"

type MonthBarProps = {
  label: string
  spent: number
  budget: number
  percent: number
  tier: BudgetTier
}

function MonthBar({ label, spent, budget, percent, tier }: MonthBarProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="min-w-0 text-muted-foreground">
          {label}
          <span className="num ml-1.5 font-medium text-foreground">
            {formatMoney(spent)}
          </span>
          {budget > 0 && (
            <span className="num"> of {formatMoney(budget)}</span>
          )}
        </span>
        <span
          className={cn(
            "num shrink-0 font-medium",
            BUDGET_TIER_META[tier].text
          )}
        >
          {formatPercent(percent)}
        </span>
      </div>
      <BudgetProgress
        percent={percent}
        tier={tier}
        markers={false}
        label={`${label} budget used`}
      />
    </div>
  )
}

/** This month against last month: spending, budget and budget use. */
export function MonthComparisonCard({
  transactions,
  state,
  className,
}: {
  transactions: Transaction[]
  state: BudgetState
  className?: string
}) {
  const comparison = getMonthComparison(transactions, state)
  const hasPrevious = comparison.previousSpent > 0
  const spentDown = comparison.spentChange < 0
  const spentUp = comparison.spentChange > 0

  const headline = !hasPrevious
    ? `No spending recorded in ${comparison.previousLabel}.`
    : comparison.spentChange === 0
      ? "You spent the same as last month."
      : `You spent ${formatMoney(Math.abs(comparison.spentChange))} ${
          spentDown ? "less" : "more"
        } than last month.`

  const detailParts: string[] = []
  if (hasPrevious && comparison.spentChangePercent !== null) {
    const percentText = `${Math.abs(comparison.spentChangePercent)
      .toFixed(1)
      .replace(/\.0$/, "")}%`
    detailParts.push(
      `${percentText} ${spentDown ? "lower" : "higher"} than ${comparison.previousLabel.split(" ")[0]}`
    )
  }
  if (
    comparison.previousBudget > 0 &&
    comparison.budgetChange !== 0
  ) {
    detailParts.push(
      `your budget is ${formatMoney(Math.abs(comparison.budgetChange))} ${
        comparison.budgetChange < 0 ? "smaller" : "larger"
      }`
    )
  }
  const detail =
    detailParts.length > 0
      ? `${detailParts
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(". ")}.`
      : null

  const TrendIcon = spentDown
    ? ArrowDownRightIcon
    : spentUp
      ? ArrowUpRightIcon
      : MinusIcon

  return (
    <SectionCard
      className={cn("h-full", className)}
      title="Previous-month comparison"
      description={`${comparison.currentLabel} vs ${comparison.previousLabel}`}
    >
      <div className="space-y-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border px-3.5 py-3",
            spentDown
              ? "border-primary/25 bg-primary/[0.06]"
              : spentUp
                ? "border-destructive/25 bg-destructive/[0.06]"
                : "border-border bg-surface"
          )}
        >
          <TrendIcon
            className={cn(
              "mt-0.5 size-4 shrink-0",
              spentDown
                ? "text-primary"
                : spentUp
                  ? "text-destructive"
                  : "text-muted-foreground"
            )}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm leading-snug font-medium text-foreground">
              {headline}
            </p>
            {detail && (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {detail}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-3.5">
          <MonthBar
            label={comparison.currentLabel}
            spent={comparison.currentSpent}
            budget={comparison.currentBudget}
            percent={comparison.currentPercent}
            tier={comparison.currentTier}
          />
          <MonthBar
            label={comparison.previousLabel}
            spent={comparison.previousSpent}
            budget={comparison.previousBudget}
            percent={comparison.previousPercent}
            tier={comparison.previousTier}
          />
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Bars show the share of each month's budget that is used.
        </p>
      </div>
    </SectionCard>
  )
}
