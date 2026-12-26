import { format } from "date-fns"
import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react"
import {
  BUDGET_TIER_META,
  getBudgetTier,
  getDailySummary,
  getMonthlySummary,
  getPercentUsed,
  type BudgetState,
  type BudgetTier,
} from "@/lib/budget"
import { formatMoney } from "@/lib/money"
import {
  TRANSACTION_CATEGORIES,
  type Transaction,
} from "@/lib/transactions"
import { cn } from "@/lib/utils"

type ActiveTier = Exclude<BudgetTier, "safe">

type BudgetWarning = {
  key: string
  tier: ActiveTier
  title: string
  description: string
}

const WARNING_STYLES: Record<ActiveTier, string> = {
  warning: "border-warning/30 bg-warning/[0.06]",
  alert: "border-[#fb923c]/30 bg-[#fb923c]/[0.06]",
  exceeded: "border-destructive/30 bg-destructive/[0.07]",
}

function buildWarnings(
  transactions: Transaction[],
  state: BudgetState
): BudgetWarning[] {
  const now = new Date()
  const warnings: BudgetWarning[] = []

  const daily = getDailySummary(transactions, state.dailyLimit, now)
  if (daily.tier !== "safe") {
    const over = daily.remaining < 0
    const title = over
      ? "Daily limit crossed"
      : daily.tier === "alert"
        ? "Daily limit is almost used"
        : "Daily limit is 70% used"
    const description = over
      ? `You spent ${formatMoney(daily.spent)} today. That is ${formatMoney(-daily.remaining)} over your ${formatMoney(state.dailyLimit)} daily limit.`
      : `You spent ${formatMoney(daily.spent)} of today's ${formatMoney(state.dailyLimit)} limit. ${formatMoney(daily.remaining)} left for today.`
    warnings.push({ key: "daily", tier: daily.tier, title, description })
  }

  const monthly = getMonthlySummary(transactions, state, now)
  if (monthly.tier !== "safe") {
    const over = monthly.remaining < 0
    const title = over
      ? "Monthly budget crossed"
      : monthly.tier === "alert"
        ? "Monthly budget is almost used"
        : "Monthly budget is 70% used"
    const description = over
      ? `You spent ${formatMoney(monthly.spent)} this month. That is ${formatMoney(-monthly.remaining)} over your ${formatMoney(monthly.budget)} budget.`
      : `You spent ${formatMoney(monthly.spent)} of your ${formatMoney(monthly.budget)} budget. ${formatMoney(monthly.remaining)} left for ${format(now, "MMMM")}.`
    warnings.push({ key: "monthly", tier: monthly.tier, title, description })
  }

  const categoryWarnings = TRANSACTION_CATEGORIES.flatMap((category) => {
    const limit = state.categoryBudgets[category]
    if (!limit) return []
    const spent = monthly.byCategory[category] ?? 0
    const percent = getPercentUsed(spent, limit)
    const tier = getBudgetTier(percent)
    if (tier !== "alert" && tier !== "exceeded") return []
    return [{ category, spent, limit, percent, tier }]
  })
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 2)

  for (const item of categoryWarnings) {
    const over = item.spent > item.limit
    warnings.push({
      key: `category-${item.category}`,
      tier: item.tier,
      title: over
        ? `${item.category} budget crossed`
        : `${item.category} budget is almost used`,
      description: over
        ? `${formatMoney(item.spent)} spent of ${formatMoney(item.limit)}. That is ${formatMoney(item.spent - item.limit)} over the limit.`
        : `${formatMoney(item.spent)} spent of ${formatMoney(item.limit)}. ${formatMoney(item.limit - item.spent)} left this month.`,
    })
  }

  return warnings
}

/** Warning banners for limits at 70%, 90% and 100%. Shows one calm note when all is well. */
export function BudgetWarnings({
  transactions,
  state,
}: {
  transactions: Transaction[]
  state: BudgetState
}) {
  const warnings = buildWarnings(transactions, state)

  if (warnings.length === 0) {
    return (
      <div
        role="status"
        className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/[0.06] px-4 py-3"
      >
        <CircleCheckIcon
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            All budgets are on track
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Daily and monthly spending are below the 70% warning point.
          </p>
        </div>
      </div>
    )
  }

  return (
    <section
      role="status"
      aria-label="Budget warnings"
      className="grid gap-2"
    >
      {warnings.map((warning) => (
        <div
          key={warning.key}
          className={cn(
            "flex items-start gap-3 rounded-xl border px-4 py-3",
            WARNING_STYLES[warning.tier]
          )}
        >
          <TriangleAlertIcon
            className={cn(
              "mt-0.5 size-4 shrink-0",
              BUDGET_TIER_META[warning.tier].text
            )}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              {warning.title}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {warning.description}
            </p>
          </div>
        </div>
      ))}
    </section>
  )
}
