import { useMemo, useState } from "react"
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { SectionCard } from "@/components/dashboard/section-card"
import { BudgetProgress } from "@/components/budgets/budget-progress"
import { BudgetStatusBadge } from "@/components/budgets/budget-status-badge"
import { TransactionIcon } from "@/components/transactions/transaction-icon"
import { Button } from "@/components/ui/button"
import {
  BUDGET_TIER_META,
  formatPercent,
  getBudgetTier,
  getExpensesByDay,
  getPercentUsed,
  type BudgetTier,
} from "@/lib/budget"
import { formatCompactMoney, formatMoney } from "@/lib/money"
import type { Transaction } from "@/lib/transactions"
import { cn } from "@/lib/utils"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/** Short amount for a small calendar cell: ₹420, ₹1.2k (follows the saved currency). */
function compactDayAmount(minor: number): string {
  const major = minor / 100
  if (Math.abs(major) < 1000) return formatMoney(Math.round(major) * 100)
  return formatCompactMoney(minor)
}

const DAY_TIER_STYLES: Record<BudgetTier, string> = {
  safe: "border-border bg-surface hover:border-muted-foreground/40",
  warning: "border-warning/30 bg-warning/[0.08] hover:border-warning/60",
  alert: "border-[#fb923c]/35 bg-[#fb923c]/10 hover:border-[#fb923c]/60",
  exceeded:
    "border-destructive/40 bg-destructive/10 hover:border-destructive/60",
}

const LEGEND: { tier: BudgetTier; label: string }[] = [
  { tier: "safe", label: "Below 70% of limit" },
  { tier: "warning", label: "70% of limit" },
  { tier: "alert", label: "90% of limit" },
  { tier: "exceeded", label: "Over limit" },
]

type SpendingCalendarProps = {
  transactions: Transaction[]
  dailyLimit: number
  className?: string
}

/** Month calendar of daily expenses. Colours follow the current daily limit. */
export function SpendingCalendar({
  transactions,
  dailyLimit,
  className,
}: SpendingCalendarProps) {
  const [today] = useState(() => new Date())
  const [month, setMonth] = useState(() => startOfMonth(today))
  const [selectedDate, setSelectedDate] = useState<string | null>(() =>
    format(today, "yyyy-MM-dd")
  )

  const expensesByDay = useMemo(
    () => getExpensesByDay(transactions, month),
    [transactions, month]
  )

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
      }),
    [month]
  )

  const monthTotal = useMemo(
    () =>
      Object.values(expensesByDay).reduce(
        (sum, items) => sum + items.reduce((daySum, item) => daySum + item.amount, 0),
        0
      ),
    [expensesByDay]
  )

  const isAtCurrentMonth = isSameMonth(month, today)

  const selectedItems = selectedDate ? (expensesByDay[selectedDate] ?? []) : []
  const selectedTotal = selectedItems.reduce((sum, item) => sum + item.amount, 0)
  const selectedPercent = getPercentUsed(selectedTotal, dailyLimit)
  const selectedTier = getBudgetTier(selectedPercent)

  function goToMonth(nextMonth: Date) {
    setMonth(startOfMonth(nextMonth))
    setSelectedDate(null)
  }

  return (
    <SectionCard
      className={cn("h-full", className)}
      title="Spending calendar"
      description={`Daily expenses for ${format(month, "MMMM yyyy")} · total ${formatMoney(monthTotal)}`}
      action={
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => goToMonth(subMonths(month, 1))}
          >
            <ChevronLeftIcon />
          </Button>
          <span
            className="min-w-[7.25rem] text-center text-[0.8125rem] font-medium text-foreground"
            aria-live="polite"
          >
            {format(month, "MMMM yyyy")}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            disabled={isAtCurrentMonth}
            onClick={() => goToMonth(addMonths(month, 1))}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 grid grid-cols-7 gap-1 sm:gap-1.5">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[11px] font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {days.map((day) => {
              const iso = format(day, "yyyy-MM-dd")
              const inMonth = isSameMonth(day, month)
              const future = startOfDay(day) > startOfDay(today)
              const items = inMonth ? (expensesByDay[iso] ?? []) : []
              const spent = items.reduce((sum, item) => sum + item.amount, 0)
              const percent = getPercentUsed(spent, dailyLimit)
              const tier = spent > 0 ? getBudgetTier(percent) : null
              const isToday = isSameDay(day, today)
              const isSelected = selectedDate === iso
              const disabled = !inMonth || future

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  aria-pressed={inMonth && !future ? isSelected : undefined}
                  aria-label={
                    inMonth
                      ? `${format(day, "d MMMM yyyy")}: ${
                          spent > 0
                            ? `${formatMoney(spent)} spent, ${formatPercent(percent)} of the daily limit`
                            : "no expenses"
                        }`
                      : undefined
                  }
                  onClick={() => setSelectedDate(iso)}
                  className={cn(
                    "flex min-h-[54px] min-w-0 flex-col items-stretch gap-1 rounded-lg border p-1.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 sm:min-h-[70px] sm:p-2",
                    inMonth
                      ? tier
                        ? DAY_TIER_STYLES[tier]
                        : DAY_TIER_STYLES.safe
                      : "border-transparent bg-transparent opacity-30",
                    inMonth && future && "border-border/60 bg-transparent",
                    disabled && "cursor-default",
                    isSelected &&
                      "ring-2 ring-primary ring-offset-2 ring-offset-card"
                  )}
                >
                  <span
                    className={cn(
                      "num inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium",
                      isToday
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  {spent > 0 && tier && (
                    <span
                      className={cn(
                        "num mt-auto truncate text-[10px] font-semibold sm:text-[11px]",
                        BUDGET_TIER_META[tier].text
                      )}
                    >
                      {compactDayAmount(spent)}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
          {LEGEND.map((item) => (
            <li key={item.tier} className="flex items-center gap-1.5">
              <span
                className={cn(
                  "size-2 rounded-full",
                  BUDGET_TIER_META[item.tier].dot
                )}
                aria-hidden="true"
              />
              {item.label}
            </li>
          ))}
        </ul>

        <div className="border-t border-border pt-4">
          {selectedDate ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-sm font-semibold text-foreground">
                    {format(parseISO(selectedDate), "EEEE, d MMMM yyyy")}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {selectedItems.length === 0
                      ? "No expenses on this day."
                      : `${selectedItems.length} ${
                          selectedItems.length === 1 ? "expense" : "expenses"
                        } · ${formatPercent(selectedPercent)} of the daily limit`}
                  </p>
                </div>
                {selectedItems.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="num font-heading text-base font-semibold tracking-tight text-foreground">
                      {formatMoney(selectedTotal)}
                    </span>
                    <BudgetStatusBadge tier={selectedTier} />
                  </div>
                )}
              </div>

              {selectedItems.length > 0 && (
                <>
                  <BudgetProgress
                    percent={selectedPercent}
                    tier={selectedTier}
                    markers={false}
                    label="Selected day spending against the daily limit"
                  />
                  <ul className="divide-y divide-border/70">
                    {selectedItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TransactionIcon
                            category={item.category}
                            type={item.type}
                            className="size-8"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.category} · {item.method}
                            </p>
                          </div>
                        </div>
                        <span className="num shrink-0 text-sm font-medium text-foreground">
                          −{formatMoney(item.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Tap a day to see its expenses.
            </p>
          )}
        </div>
      </div>
    </SectionCard>
  )
}
