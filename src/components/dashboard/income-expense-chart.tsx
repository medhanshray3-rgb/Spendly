import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { MouseHandlerDataParam } from "recharts"
import { SectionCard } from "@/components/dashboard/section-card"
import {
  CHART_COLORS,
  chartAxisTick,
} from "@/components/dashboard/chart-theme"
import { ChartReadout, chartActiveIndex } from "@/components/dashboard/chart-readout"
import { useFinance } from "@/lib/finance/finance-context"
import { getMonthlyFlow } from "@/lib/dashboard"
import { formatCompactMoney, formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

function LegendDot({ colorClass, label }: { colorClass: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span
        className={cn("size-1.5 rounded-full", colorClass)}
        aria-hidden="true"
      />
      {label}
    </span>
  )
}

/** Grouped bar chart: income and expenses for the last six months. */
export function IncomeExpenseChart({ className }: { className?: string }) {
  const { transactions } = useFinance()
  const [now] = useState(() => new Date())
  const data = useMemo(
    () => getMonthlyFlow(transactions, now, 6),
    [transactions, now]
  )
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const activePoint =
    activeIndex != null && activeIndex >= 0 && activeIndex < data.length
      ? data[activeIndex]
      : null

  return (
    <SectionCard
      className={className}
      title="Income vs expenses"
      description="Money in and out over the last six months"
      action={
        <div className="flex items-center gap-3">
          <LegendDot colorClass="bg-primary" label="Income" />
          <LegendDot colorClass="bg-[#52525b]" label="Expenses" />
        </div>
      }
    >
      <ChartReadout
        label={activePoint ? activePoint.label : null}
        entries={
          activePoint
            ? [
                { name: "Income", value: formatMoney(activePoint.income), color: CHART_COLORS.primary },
                { name: "Expenses", value: formatMoney(activePoint.expenses), color: CHART_COLORS.darkGrey },
              ]
            : []
        }
        hint="Hover or tap a bar to see that month's income and expenses."
        className="mb-3"
      />
      <div
        role="img"
        aria-label="Bar chart comparing income and expenses over the last six months"
        className="h-[240px] w-full sm:h-[280px]"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 6, right: 4, left: -8, bottom: 0 }}
            barGap={4}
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
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={chartAxisTick}
              dy={6}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={chartAxisTick}
              width={46}
              tickFormatter={(value) => formatCompactMoney(Number(value))}
            />
            <Bar
              dataKey="income"
              name="Income"
              fill={CHART_COLORS.primary}
              radius={[4, 4, 0, 0]}
              maxBarSize={22}
              isAnimationActive={false}
            />
            <Bar
              dataKey="expenses"
              name="Expenses"
              fill={CHART_COLORS.darkGrey}
              radius={[4, 4, 0, 0]}
              maxBarSize={22}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SectionCard>
  )
}
