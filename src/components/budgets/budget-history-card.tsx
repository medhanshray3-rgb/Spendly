import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react"
import { BudgetProgress } from "@/components/budgets/budget-progress"
import { BudgetStatusBadge } from "@/components/budgets/budget-status-badge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  BUDGET_TIER_META,
  buildBudgetHistory,
  formatPercent,
  type BudgetState,
  type MonthHistoryRow,
} from "@/lib/budget"
import { formatMoney } from "@/lib/money"
import type { Transaction } from "@/lib/transactions"
import { cn } from "@/lib/utils"

type SpendChange = {
  /** Example: "18.2%". */
  text: string
  direction: "up" | "down" | "flat"
}

/** Spending change against the next older month. Null when there is no base. */
function getSpendChange(
  rows: MonthHistoryRow[],
  index: number
): SpendChange | null {
  const older = rows[index + 1]
  if (!older || older.spent === 0) return null

  const change = ((rows[index].spent - older.spent) / older.spent) * 100
  if (Math.abs(change) < 0.05) return { text: "0%", direction: "flat" }
  return {
    text: `${Math.abs(change).toFixed(1).replace(/\.0$/, "")}%`,
    direction: change > 0 ? "up" : "down",
  }
}

function ChangeCell({ change }: { change: SpendChange | null }) {
  if (!change) {
    return <span className="text-xs text-muted-foreground">—</span>
  }

  if (change.direction === "flat") {
    return <span className="num text-xs text-muted-foreground">0%</span>
  }

  const up = change.direction === "up"

  return (
    <span
      className={cn(
        "num inline-flex items-center gap-0.5 text-xs font-medium",
        up ? "text-destructive" : "text-primary"
      )}
    >
      {up ? (
        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
      ) : (
        <ArrowDownRightIcon className="size-3.5" aria-hidden="true" />
      )}
      {change.text}
      <span className="sr-only">
        {up ? " more spending than the previous month" : " less spending than the previous month"}
      </span>
    </span>
  )
}

const headClass = "text-xs font-medium text-muted-foreground"

/** Monthly budget, spending and result for the last 6 months. */
export function BudgetHistoryCard({
  transactions,
  state,
  className,
}: {
  transactions: Transaction[]
  state: BudgetState
  className?: string
}) {
  const rows = buildBudgetHistory(transactions, state)

  return (
    <Card className={cn("gap-0 overflow-hidden py-0", className)}>
      <div className="space-y-0.5 px-5 py-5">
        <h2 className="font-heading text-[0.9375rem] leading-snug font-semibold text-foreground">
          Budget history
        </h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          The last 6 months, newest first. This month is still in progress.
          Spending comes from your transactions.
        </p>
      </div>

      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className={cn(headClass, "pl-5")}>Month</TableHead>
              <TableHead className={cn(headClass, "text-right")}>
                Budget
              </TableHead>
              <TableHead className={cn(headClass, "text-right")}>
                Spent
              </TableHead>
              <TableHead className={cn(headClass, "w-44")}>Used</TableHead>
              <TableHead className={headClass}>Status</TableHead>
              <TableHead className={cn(headClass, "pr-5 text-right")}>
                vs older month
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => {
              const meta = BUDGET_TIER_META[row.tier]
              return (
                <TableRow key={row.month} className="border-border">
                  <TableCell className="py-3 pl-5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium whitespace-nowrap text-foreground">
                        {row.label}
                      </span>
                      {row.isCurrent && (
                        <Badge
                          variant="outline"
                          className="px-1.5 text-[10px] font-normal text-muted-foreground"
                        >
                          This month
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="num text-right text-muted-foreground">
                    {formatMoney(row.budget)}
                  </TableCell>
                  <TableCell className="num text-right font-medium text-foreground">
                    {formatMoney(row.spent)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <BudgetProgress
                        percent={row.percent}
                        tier={row.tier}
                        markers={false}
                        label={`${row.label} budget used`}
                        className="w-20 shrink-0"
                      />
                      <span
                        className={cn(
                          "num w-12 text-xs font-medium",
                          meta.text
                        )}
                      >
                        {formatPercent(row.percent)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <BudgetStatusBadge tier={row.tier} />
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    <ChangeCell change={getSpendChange(rows, index)} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {rows.map((row, index) => {
          const meta = BUDGET_TIER_META[row.tier]
          return (
            <li key={row.month} className="space-y-2.5 px-4 py-4 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-medium text-foreground">
                    {row.label}
                  </span>
                  {row.isCurrent && (
                    <Badge
                      variant="outline"
                      className="px-1.5 text-[10px] font-normal text-muted-foreground"
                    >
                      This month
                    </Badge>
                  )}
                </div>
                <BudgetStatusBadge tier={row.tier} />
              </div>

              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="num text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {formatMoney(row.spent)}
                  </span>{" "}
                  of {formatMoney(row.budget)}
                </span>
                <span className="flex items-center gap-2">
                  <ChangeCell change={getSpendChange(rows, index)} />
                  <span className={cn("num font-medium", meta.text)}>
                    {formatPercent(row.percent)}
                  </span>
                </span>
              </div>

              <BudgetProgress
                percent={row.percent}
                tier={row.tier}
                markers={false}
                label={`${row.label} budget used`}
              />
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
