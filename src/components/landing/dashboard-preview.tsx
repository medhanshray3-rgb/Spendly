import { useState } from "react"
import {
  ArrowLeftRightIcon,
  CarIcon,
  ChartColumnIcon,
  LandmarkIcon,
  LayoutDashboardIcon,
  ShoppingBagIcon,
  UsersIcon,
  UtensilsIcon,
  WalletIcon,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts"
import type { MouseHandlerDataParam } from "recharts"
import { Logo } from "@/components/shared/logo"
import { Badge } from "@/components/ui/badge"
import { ChartReadout, chartActiveIndex } from "@/components/dashboard/chart-readout"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

/*
 * Dashboard preview for the landing hero.
 * All numbers are sample data. The real dashboard uses database records.
 */

const miniNav = [
  { label: "Overview", icon: LayoutDashboardIcon, active: true },
  { label: "Transactions", icon: ArrowLeftRightIcon },
  { label: "Budgets", icon: WalletIcon },
  { label: "Analytics", icon: ChartColumnIcon },
  { label: "Smart Split", icon: UsersIcon },
]

const stats = [
  { label: "Total balance", value: 12450000, hint: "+8.2% this month", positive: true },
  { label: "Income", value: 8500000, hint: "September" },
  { label: "Expenses", value: 5235000, hint: "September" },
  { label: "Budget left", value: 750000, hint: "of ₹20,000", positive: false },
]

const cashFlow = [
  { month: "Apr", income: 78000, expenses: 42000 },
  { month: "May", income: 78000, expenses: 51000 },
  { month: "Jun", income: 82000, expenses: 46500 },
  { month: "Jul", income: 82000, expenses: 54000 },
  { month: "Aug", income: 85000, expenses: 51200 },
  { month: "Sep", income: 85000, expenses: 46350 },
]

const recent = [
  { icon: UtensilsIcon, name: "Swiggy", category: "Food", when: "Today", amount: -42050 },
  { icon: LandmarkIcon, name: "Salary", category: "Income", when: "Sep 1", amount: 8500000 },
  { icon: CarIcon, name: "Uber", category: "Transportation", when: "Yesterday", amount: -28600 },
  { icon: ShoppingBagIcon, name: "Amazon", category: "Shopping", when: "Sep 18", amount: -124900 },
]

export function DashboardPreview() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const activePoint =
    activeIndex != null && activeIndex >= 0 && activeIndex < cashFlow.length
      ? cashFlow[activeIndex]
      : null

  return (
    <figure
      className="relative mx-auto max-w-5xl"
      aria-label="Spendly dashboard preview with sample data"
    >
      <div className="rounded-2xl border border-border bg-surface p-2 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)]">
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          {/* Window bar */}
          <div className="flex h-10 items-center gap-2 border-b border-border bg-card px-4">
            <span className="size-2.5 rounded-full bg-[#2e2e2e]" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-[#2e2e2e]" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-[#2e2e2e]" aria-hidden="true" />
            <span className="mx-auto hidden rounded-md border border-border bg-background px-3 py-0.5 text-[11px] text-muted-foreground sm:block">
              spendly.app/overview
            </span>
          </div>

          <div className="grid md:grid-cols-[176px_1fr]">
            {/* Mini sidebar */}
            <div className="hidden flex-col gap-1 border-r border-border bg-sidebar p-3 md:flex">
              <div className="flex h-9 items-center px-2">
                <Logo markClassName="size-6" className="text-sm" />
              </div>
              <div className="mt-2 space-y-0.5">
                {miniNav.map((item) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.label}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium",
                        item.active
                          ? "bg-sidebar-accent text-foreground"
                          : "text-muted-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-3.5",
                          item.active ? "text-primary" : "text-muted-foreground"
                        )}
                        aria-hidden="true"
                      />
                      {item.label}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Main panel */}
            <div className="min-w-0 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold sm:text-base">Overview</p>
                  <p className="text-[11px] text-muted-foreground sm:text-xs">
                    Good evening, Aarav
                  </p>
                </div>
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  Sample data
                </Badge>
              </div>

              {/* Stat cards */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-border bg-card p-3"
                  >
                    <p className="text-[11px] text-muted-foreground">
                      {stat.label}
                    </p>
                    <p className="num mt-1.5 truncate text-base font-semibold tracking-tight sm:text-lg">
                      {formatMoney(stat.value)}
                    </p>
                    <p
                      className={cn(
                        "num mt-0.5 truncate text-[10px]",
                        stat.positive ? "text-primary" : "text-muted-foreground"
                      )}
                    >
                      {stat.hint}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-2.5 grid gap-2.5 lg:grid-cols-[1.6fr_1fr]">
                {/* Cash flow chart */}
                <div className="rounded-xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium">Cash flow</p>
                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <span className="size-1.5 rounded-full bg-primary" />
                        Income
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="size-1.5 rounded-full bg-[#52525b]" />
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
                            { name: "Expenses", value: formatMoney(activePoint.expenses), color: "#71717a" },
                          ]
                        : []
                    }
                    hint="Hover or tap a month to see its totals."
                    className="mt-3"
                  />
                  <div className="mt-2 h-[150px] w-full sm:h-[170px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={cashFlow}
                        margin={{ top: 6, right: 4, left: 4, bottom: 0 }}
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
                            id="preview-income"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop offset="0%" stopColor="#22C55E" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#22C55E" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient
                            id="preview-expenses"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop offset="0%" stopColor="#52525b" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="#52525b" stopOpacity={0} />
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
                          tick={{ fill: "#A1A1AA", fontSize: 10 }}
                          dy={6}
                        />
                        <Area
                          type="monotone"
                          dataKey="income"
                          stroke="#22C55E"
                          strokeWidth={2}
                          fill="url(#preview-income)"
                          isAnimationActive={false}
                        />
                        <Area
                          type="monotone"
                          dataKey="expenses"
                          stroke="#71717a"
                          strokeWidth={2}
                          fill="url(#preview-expenses)"
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Recent transactions */}
                <div className="rounded-xl border border-border bg-card p-3.5">
                  <p className="text-xs font-medium">Recent transactions</p>
                  <ul className="mt-2.5 space-y-2.5">
                    {recent.map((item) => {
                      const Icon = item.icon
                      return (
                        <li key={item.name} className="flex items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground">
                            <Icon className="size-3.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium">
                              {item.name}
                            </span>
                            <span className="block truncate text-[10px] text-muted-foreground">
                              {item.category} · {item.when}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "num shrink-0 text-xs font-medium",
                              item.amount > 0 ? "text-primary" : "text-foreground"
                            )}
                          >
                            {item.amount > 0 ? "+" : "−"}
                            {formatMoney(Math.abs(item.amount))}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <figcaption className="mt-4 text-center text-xs text-muted-foreground">
        Dashboard preview with sample data
      </figcaption>
    </figure>
  )
}
