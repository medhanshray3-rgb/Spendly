import { useMemo } from "react"
import { Link } from "react-router-dom"
import { ArrowRightIcon, LandmarkIcon } from "lucide-react"
import { SectionCard } from "@/components/dashboard/section-card"
import { Button } from "@/components/ui/button"
import { useFinance } from "@/lib/finance/finance-context"
import {
  formatDateLabel,
  getRecentTransactions,
} from "@/lib/dashboard"
import { formatMoney } from "@/lib/money"
import { CATEGORY_ICONS } from "@/lib/transactions"
import { cn } from "@/lib/utils"

/** Short list of the latest transactions with a link to the full page. */
export function RecentTransactions({ className }: { className?: string }) {
  const { transactions } = useFinance()
  const recent = useMemo(
    () => getRecentTransactions(transactions, 6),
    [transactions]
  )

  return (
    <SectionCard
      className={className}
      title="Recent transactions"
      description="Your latest activity"
      action={
        <Button
          variant="ghost"
          size="xs"
          asChild
          className="text-muted-foreground"
        >
          <Link to="/app/transactions">
            View all
            <ArrowRightIcon />
          </Link>
        </Button>
      }
    >
      {recent.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No transactions yet. Add your first expense or income to see it here.
        </p>
      ) : (
        <ul className="-my-1 divide-y divide-border/70">
          {recent.map((transaction) => {
            const income = transaction.type === "income"
            const Icon = income
              ? LandmarkIcon
              : CATEGORY_ICONS[transaction.category]

            return (
              <li key={transaction.id} className="flex items-center gap-3 py-3">
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                    income
                      ? "border-primary/25 bg-primary/10 text-primary"
                      : "border-border bg-surface text-muted-foreground"
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {transaction.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {transaction.category} · {formatDateLabel(transaction.date)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span
                    className={cn(
                      "num block text-sm font-medium",
                      income ? "text-primary" : "text-foreground"
                    )}
                  >
                    {income ? "+" : "−"}
                    {formatMoney(transaction.amount)}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {transaction.method}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}
