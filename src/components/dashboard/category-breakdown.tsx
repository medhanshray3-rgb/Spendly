import { useMemo, useState } from "react"
import { format } from "date-fns"
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
} from "recharts"
import { SectionCard } from "@/components/dashboard/section-card"
import { ChartReadout } from "@/components/dashboard/chart-readout"
import { useFinance } from "@/lib/finance/finance-context"
import { getCategorySpend } from "@/lib/dashboard"
import { formatMoney } from "@/lib/money"

/** Donut chart and list: spending by category for the month. */
export function CategoryBreakdown({ className }: { className?: string }) {
  const { transactions } = useFinance()
  const [now] = useState(() => new Date())
  const { total, items } = useMemo(
    () => getCategorySpend(transactions, now, 5),
    [transactions, now]
  )

  const [activeIndex, setActiveIndex] = useState<number>(-1)

  const activeItem =
    activeIndex >= 0 && activeIndex < items.length ? items[activeIndex] : null

  return (
    <SectionCard
      className={className}
      title="Expense category breakdown"
      description={`Where your money went in ${format(now, "MMMM yyyy")}`}
    >
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No expenses in {format(now, "MMMM")} yet. Add an expense to see the
          breakdown.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <div
            role="img"
            aria-label={`Donut chart of spending by category. Total spent ${formatMoney(total)}.`}
            className="relative mx-auto h-[180px] w-full max-w-[220px]"
            onMouseLeave={() => setActiveIndex(-1)}
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="amount"
                  nameKey="category"
                  innerRadius={58}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="var(--card)"
                  strokeWidth={2}
                  isAnimationActive={false}
                  onMouseEnter={(_, index) => setActiveIndex(index)}
                  onClick={(_, index) =>
                    setActiveIndex((prev) => (prev === index ? -1 : index))
                  }
                >
                  {items.map((item) => (
                    <Cell key={item.category} fill={item.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] text-muted-foreground">
                Total spent
              </span>
              <span className="num font-heading text-lg font-semibold tracking-tight text-foreground">
                {formatMoney(total)}
              </span>
            </div>
          </div>

          <ChartReadout
            label={activeItem ? activeItem.category : null}
            entries={
              activeItem
                ? [{ name: "Amount", value: formatMoney(activeItem.amount), color: activeItem.color }]
                : []
            }
            hint="Hover or tap a slice to see that category."
          />

          <ul className="space-y-2.5">
            {items.map((item, index) => (
              <li
                key={item.category}
                className="flex items-center justify-between gap-3 text-sm"
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(-1)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-foreground">
                    {item.category}
                  </span>
                </span>
                <span className="num flex shrink-0 items-center gap-2 text-xs">
                  <span className="text-muted-foreground">
                    {formatMoney(item.amount)}
                  </span>
                  <span className="w-8 text-right font-medium text-foreground">
                    {item.share}%
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </SectionCard>
  )
}