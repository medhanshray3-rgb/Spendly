import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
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
  roundAverage,
} from "@/components/dashboard/chart-theme"
import { ChartReadout, chartActiveIndex } from "@/components/dashboard/chart-readout"
import { useFinance } from "@/lib/finance/finance-context"
import { getMonthlyFlow } from "@/lib/dashboard"
import { formatCompactMoney, formatMoney } from "@/lib/money"

/** Area chart of monthly spending with a six-month average line. */
export function SpendingTrendsChart({ className }: { className?: string }) {
  const { transactions } = useFinance()
  const [now] = useState(() => new Date())
  const data = useMemo(
    () => getMonthlyFlow(transactions, now, 6),
    [transactions, now]
  )
  const total = data.reduce((sum, month) => sum + month.expenses, 0)
  const average = roundAverage(total, data.length)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const activePoint =
    activeIndex != null && activeIndex >= 0 && activeIndex < data.length
      ? data[activeIndex]
      : null

  return (
    <SectionCard
      className={className}
      title="Monthly spending trends"
      description={`Total expenses each month · six-month average ${formatMoney(average)}`}
    >
      <ChartReadout
        label={activePoint ? activePoint.label : null}
        entries={
          activePoint
            ? [{ name: "Expenses", value: formatMoney(activePoint.expenses), color: CHART_COLORS.primary }]
            : []
        }
        hint="Hover or tap a point to see that month's spending."
        className="mb-3"
      />
      <div
        role="img"
        aria-label={`Area chart of monthly spending over the last six months. The six-month average is ${formatMoney(average)}.`}
        className="h-[240px] w-full sm:h-[280px]"
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 6, right: 6, left: -8, bottom: 0 }}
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
            <defs>
              <linearGradient
                id="spendly-trend-fill"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor={CHART_COLORS.primary}
                  stopOpacity={0.28}
                />
                <stop
                  offset="100%"
                  stopColor={CHART_COLORS.primary}
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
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
            <ReferenceLine
              y={average}
              stroke={CHART_COLORS.reference}
              strokeDasharray="4 4"
            />
            <Area
              type="monotone"
              dataKey="expenses"
              name="Expenses"
              stroke={CHART_COLORS.primary}
              strokeWidth={2}
              fill="url(#spendly-trend-fill)"
              activeDot={{ r: 4, strokeWidth: 0, fill: CHART_COLORS.primary }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </SectionCard>
  )
}
