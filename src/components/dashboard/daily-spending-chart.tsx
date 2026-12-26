import { useMemo, useState } from "react"
import { format, parseISO } from "date-fns"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { MouseHandlerDataParam } from "recharts"
import { Badge } from "@/components/ui/badge"
import { SectionCard } from "@/components/dashboard/section-card"
import {
  CHART_COLORS,
  chartAxisTick,
  roundAverage,
} from "@/components/dashboard/chart-theme"
import { ChartReadout, chartActiveIndex } from "@/components/dashboard/chart-readout"
import { useFinance } from "@/lib/finance/finance-context"
import { getDailySpending } from "@/lib/dashboard"
import { formatCompactMoney, formatMoney } from "@/lib/money"

/** Bar chart of daily spending for the last 14 days with an average line. */
export function DailySpendingChart({ className }: { className?: string }) {
  const { transactions } = useFinance()
  const [now] = useState(() => new Date())
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const data = useMemo(
    () => getDailySpending(transactions, now, 14),
    [transactions, now]
  )
  const total = data.reduce((sum, day) => sum + day.amount, 0)
  const average = roundAverage(total, data.length)
  const first = data[0]
  const last = data[data.length - 1]
  const activePoint =
    activeIndex != null && activeIndex >= 0 && activeIndex < data.length
      ? data[activeIndex]
      : null
  const rangeLabel =
    first && last
      ? `${format(parseISO(first.date), "d MMM")} to ${format(
          parseISO(last.date),
          "d MMM"
        )}`
      : "Last 14 days"

  return (
    <SectionCard
      className={className}
      title="Daily spending overview"
      description={`${rangeLabel} · average ${formatMoney(average)} per day`}
      action={
        <Badge variant="outline" className="text-[11px] text-muted-foreground">
          Last 14 days
        </Badge>
      }
    >
      <ChartReadout
        label={activePoint ? activePoint.label : null}
        entries={
          activePoint
            ? [{ name: "Spent", value: formatMoney(activePoint.amount) }]
            : []
        }
        hint="Hover or tap a bar to see that day's spending."
        className="mb-3"
      />
      <div
        role="img"
        aria-label={`Bar chart of daily spending for ${rangeLabel}. The average is ${formatMoney(average)} per day.`}
        className="h-[240px] w-full sm:h-[280px]"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 6, right: 4, left: -8, bottom: 0 }}
            onMouseMove={(state: MouseHandlerDataParam) =>
              setActiveIndex(chartActiveIndex(state))
            }
            onMouseLeave={() => setActiveIndex(null)}
            onTouchStart={(state: MouseHandlerDataParam) =>
              setActiveIndex(chartActiveIndex(state))
            }
            onTouchMove={(state: MouseHandlerDataParam) =>
              setActiveIndex(chartActiveIndex(state))
            }
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="3 3"
            />
            <Tooltip
              content={() => null}
              cursor={false}
              wrapperStyle={{ display: "none" }}
            />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tick={chartAxisTick}
              dy={6}
              minTickGap={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={chartAxisTick}
              width={46}
              tickFormatter={(value) => formatCompactMoney(Number(value))}
            />
            <ReferenceLine
              y={average}
              stroke={CHART_COLORS.reference}
              strokeDasharray="4 4"
            />
            <Bar
              dataKey="amount"
              name="Spent"
              fill={CHART_COLORS.primary}
              radius={[4, 4, 0, 0]}
              maxBarSize={20}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SectionCard>
  )
}
