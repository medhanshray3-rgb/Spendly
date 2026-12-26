import { useMemo, useState } from "react"
import {
  ChartColumnIcon,
  LandmarkIcon,
  ShoppingBagIcon,
  WalletIcon,
} from "lucide-react"
import { StatCard } from "@/components/shared/stat-card"
import { Progress } from "@/components/ui/progress"
import { useFinance } from "@/lib/finance/finance-context"
import { getDashboardSummary } from "@/lib/dashboard"
import { formatMoney } from "@/lib/money"

type Trend = {
  value: string
  direction: "up" | "down" | "flat"
  tone: "positive" | "negative" | "neutral"
}

/** Percent change as a StatCard trend. Null change shows no trend. */
function buildTrend(
  change: number | null,
  worseWhenUp: boolean
): Trend | undefined {
  if (change === null) return undefined
  if (Math.abs(change) < 0.05) {
    return { value: "0%", direction: "flat", tone: "neutral" }
  }
  const up = change > 0
  return {
    value: `${Math.abs(change)}%`,
    direction: up ? "up" : "down",
    tone: up === worseWhenUp ? "negative" : "positive",
  }
}

/** The four headline cards on the dashboard, calculated from real records. */
export function OverviewCards() {
  const { transactions, budgetState } = useFinance()
  const [now] = useState(() => new Date())
  const summary = useMemo(
    () => getDashboardSummary(transactions, budgetState, now),
    [transactions, budgetState, now]
  )

  const monthly = summary.monthly
  const hasBudget = monthly.budget > 0
  const usedPercent = Math.min(100, Math.round(monthly.percent))

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Total balance"
        value={formatMoney(summary.totalBalance)}
        icon={WalletIcon}
        hint="All income minus all expenses"
      />

      <StatCard
        label="Total income"
        value={formatMoney(summary.monthIncome)}
        icon={LandmarkIcon}
        trend={buildTrend(summary.incomeChangePercent, false)}
        hint={
          summary.incomeChangePercent === null
            ? `No income in ${summary.previousMonthLabel}`
            : `vs ${summary.previousMonthLabel}`
        }
      />

      <StatCard
        label="Total expenses"
        value={formatMoney(summary.monthExpenses)}
        icon={ShoppingBagIcon}
        trend={buildTrend(summary.expensesChangePercent, true)}
        hint={
          summary.expensesChangePercent === null
            ? `No expenses in ${summary.previousMonthLabel}`
            : `vs ${summary.previousMonthLabel}`
        }
      />

      {hasBudget ? (
        <StatCard
          label="Monthly budget remaining"
          value={formatMoney(monthly.remaining)}
          icon={ChartColumnIcon}
          hint={`of ${formatMoney(monthly.budget)} budget`}
        >
          <div className="space-y-1.5 pt-1">
            <Progress
              value={usedPercent}
              aria-label="Monthly budget used"
              className="h-1.5"
            />
            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="num">{Math.round(monthly.percent)}% used</span>
              <span className="num">
                {formatMoney(monthly.spent)} spent
              </span>
            </div>
          </div>
        </StatCard>
      ) : (
        <StatCard
          label="Monthly budget remaining"
          value="—"
          icon={ChartColumnIcon}
          hint="No monthly budget set yet"
        />
      )}
    </div>
  )
}
