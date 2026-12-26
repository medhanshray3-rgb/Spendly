import { useMemo, useState } from "react"
import { format } from "date-fns"
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts"
import { SectionCard } from "@/components/dashboard/section-card"
import { ChartReadout } from "@/components/dashboard/chart-readout"
import { CHART_COLORS } from "@/components/dashboard/chart-theme"
import { useFinance } from "@/lib/finance/finance-context"
import { getMonthlySummary } from "@/lib/budget"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

/** Month-to-date budget use, shown as a donut plus key numbers. */
export function MonthlySpendingCard({ className }: { className?: string }) {
  const { transactions, budgetState } = useFinance()
  const [now] = useState(() => new Date())
  const monthly = useMemo(
    () => getMonthlySummary(transactions, budgetState, now),
    [transactions, budgetState, now]
  )

  const hasBudget = monthly.budget > 0
  const spentSlice = hasBudget
    ? Math.min(monthly.spent, monthly.budget)
    : monthly.spent
  const remainingSlice = Math.max(monthly.remaining, 0)
  const hasSlices = spentSlice > 0 || remainingSlice > 0

  const [activeIndex, setActiveIndex] = useState<number>(-1)

  const slices = hasSlices
    ? [
        { name: "Spent", value: spentSlice, color: CHART_COLORS.primary },
        {
          name: "Remaining",
          value: remainingSlice,
          color: CHART_COLORS.track,
        },
      ]
    : [{ name: "Budget", value: 1, color: CHART_COLORS.track }]

  const activeSlice =
    activeIndex >= 0 && activeIndex < slices.length ? slices[activeIndex] : null

  const percentText = hasBudget
    ? `${Math.min(999, Math.round(monthly.percent))}%`
    : "—"

  const stats = [
    { label: "Spent", value: formatMoney(monthly.spent) },
    {
      label: "Remaining",
      value: hasBudget ? formatMoney(monthly.remaining) : "—",
      positive: hasBudget && monthly.remaining >= 0,
    },
    {
      label: "Daily average",
      value: formatMoney(Math.round(monthly.spent / Math.max(1, now.getDate()))),
    },
    { label: "Days left", value: String(monthly.daysLeft) },
  ]

  return (
    <SectionCard
      className={className}
      title="Monthly spending overview"
      description={`Budget use in ${format(now, "MMMM")}, as of ${format(now, "d MMMM")}`}
    >
      <div className="flex flex-col gap-5">
        <div
          role="img"
          aria-label={
            hasBudget
              ? `Donut chart: ${Math.round(monthly.percent)}% of the monthly budget is used. ${formatMoney(monthly.spent)} spent and ${formatMoney(monthly.remaining)} remaining out of ${formatMoney(monthly.budget)}.`
              : "Donut chart: no monthly budget is set yet."
          }
          className="relative mx-auto h-[180px] w-full max-w-[220px]"
          onMouseLeave={() => setActiveIndex(-1)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="name"
                innerRadius={58}
                outerRadius={82}
                startAngle={90}
                endAngle={-270}
                stroke="none"
                isAnimationActive={false}
                onMouseEnter={(_, index) => setActiveIndex(index)}
                onClick={(_, index) =>
                  setActiveIndex((prev) => (prev === index ? -1 : index))
                }
              >
                {slices.map((slice) => (
                  <Cell key={slice.name} fill={slice.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
                      <div
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
            >
              <span className="num font-heading text-2xl font-semibold tracking-tight text-foreground">
                {percentText}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {hasBudget ? "of budget used" : "no budget set"}
              </span>
          </div>
        </div>

        <ChartReadout
          label={activeSlice ? activeSlice.name : null}
          entries={
            activeSlice
              ? [{ name: "Amount", value: formatMoney(activeSlice.value), color: activeSlice.color }]
              : []
          }
          hint="Hover or tap a slice to see its value."
        />

        <dl className="grid grid-cols-2 gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-border bg-surface px-3.5 py-3"
            >
              <dt className="text-[11px] text-muted-foreground">
                {stat.label}
              </dt>
              <dd
                className={cn(
                  "num mt-1 font-heading text-base font-semibold tracking-tight",
                  stat.positive ? "text-primary" : "text-foreground"
                )}
              >
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </SectionCard>
  )
}
