import { useState } from "react"
import { SparklesIcon } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts"
import type { MouseHandlerDataParam } from "recharts"
import { Badge } from "@/components/ui/badge"
import { PreviewNote, Showcase } from "@/components/landing/showcase"
import { ChartReadout, chartActiveIndex } from "@/components/dashboard/chart-readout"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const months = [
  { month: "Apr", income: 78000, expenses: 42000 },
  { month: "May", income: 78000, expenses: 51000 },
  { month: "Jun", income: 82000, expenses: 46500 },
  { month: "Jul", income: 82000, expenses: 54000 },
  { month: "Aug", income: 85000, expenses: 51200 },
  { month: "Sep", income: 85000, expenses: 46350 },
]

const categories = [
  { name: "Food", share: 32, amount: 1675200 },
  { name: "Shopping", share: 21, amount: 1099350 },
  { name: "Bills", share: 18, amount: 942300 },
  { name: "Travel", share: 14, amount: 732900 },
  { name: "Other", share: 15, amount: 785250 },
]

function AnalyticsVisual() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const activePoint =
    activeIndex != null && activeIndex >= 0 && activeIndex < months.length
      ? months[activeIndex]
      : null

  return (
    <div>
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Income vs expenses</p>
            <p className="text-xs text-muted-foreground">Last 6 months</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Income
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-[#52525b]" aria-hidden="true" />
              Expenses
            </span>
          </div>
        </div>

        <ChartReadout
          label={activePoint ? activePoint.month : null}
          entries={
            activePoint
              ? [
                  { name: "Income", value: formatMoney(activePoint.income), color: "#22C55E" },
                  { name: "Expenses", value: formatMoney(activePoint.expenses), color: "#52525b" },
                ]
              : []
          }
          hint="Hover or tap a month to see its totals."
          className="mt-4"
        />
        <div className="mt-2 h-[190px] w-full sm:h-[210px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={months}
              margin={{ top: 6, right: 0, left: 0, bottom: 0 }}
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
                tick={{ fill: "#A1A1AA", fontSize: 11 }}
                dy={6}
              />
              <Bar
                dataKey="income"
                fill="#22C55E"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
                isAnimationActive={false}
              />
              <Bar
                dataKey="expenses"
                fill="#52525b"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-5 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">Top categories</p>
            <Badge variant="outline" className="text-[10px] text-muted-foreground">
              September
            </Badge>
          </div>
          <ul className="mt-3 space-y-3">
            {categories.map((category, index) => (
              <li key={category.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 text-foreground">
                    <span className="num w-4 text-muted-foreground">
                      {index + 1}
                    </span>
                    {category.name}
                  </span>
                  <span className="num text-muted-foreground">
                    {formatMoney(category.amount)}{" "}
                    <span className="text-foreground">{category.share}%</span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      index === 0 ? "bg-primary" : "bg-[#52525b]"
                    )}
                    style={{ width: `${category.share * 2.5}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-border bg-surface p-3.5">
          <SparklesIcon
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Insight: </span>
            Food is your largest category this month at 32% of spending. That
            is ₹1,200 less than August.
          </p>
        </div>
      </div>
      <PreviewNote />
    </div>
  )
}

export function AnalyticsShowcase() {
  return (
    <Showcase
      id="analytics"
      eyebrow="Analytics"
      title="See where your money really goes."
      description="Explore daily, weekly and monthly trends. Compare income with expenses, find your largest categories, and read plain insights worked out from your own records."
      reverse
      bullets={[
        "Income versus expenses over any date range",
        "Daily and monthly spending trends",
        "Category breakdown and highest spending categories",
        "Average daily spend, savings trend and budget use",
        "Insights come from your data, not guesses",
      ]}
      visual={<AnalyticsVisual />}
    />
  )
}
