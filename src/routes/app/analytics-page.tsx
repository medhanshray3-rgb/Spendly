import { useMemo, useState } from "react"
import { TrendingUpIcon } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { FinanceGate } from "@/components/shared/finance-gate"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useTransactions } from "@/components/transactions/use-transactions"
import { useBudgets } from "@/components/budgets/use-budgets"
import { formatMoney, formatCompactMoney } from "@/lib/money"
import type { MouseHandlerDataParam } from "recharts"
import { ChartReadout, chartActiveIndex } from "@/components/dashboard/chart-readout"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts"

const COLORS = ["#2563eb", "#16a34a", "#dc2626", "#ca8a04", "#9333ea", "#0891b2", "#ea580c", "#4f46e5"]

function dayKey(date: string): string {
  return date.slice(0, 10)
}

function weekKey(date: string): string {
  const d = new Date(date)
  const start = new Date(d)
  start.setDate(d.getDate() - d.getDay())
  return start.toISOString().slice(0, 10)
}

function monthKey(date: string): string {
  return date.slice(0, 7)
}

export function AnalyticsPage() {
  const { transactions } = useTransactions()
  const { state: budgetState } = useBudgets()
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [dailyActive, setDailyActive] = useState<number | null>(null)
  const [weeklyActive, setWeeklyActive] = useState<number | null>(null)
  const [monthlyActive, setMonthlyActive] = useState<number | null>(null)
  const [categoryActive, setCategoryActive] = useState<number | null>(null)
  const [savingsActive, setSavingsActive] = useState<number | null>(null)
  const [incomeExpenseActive, setIncomeExpenseActive] = useState<number | null>(null)

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (fromDate && t.date < fromDate) return false
      if (toDate && t.date > toDate) return false
      return true
    })
  }, [transactions, fromDate, toDate])

  // Daily spending trend
  const dailyData = useMemo(() => {
    const map = new Map<string, { date: string; expense: number; income: number }>()
    for (const t of filtered) {
      const k = dayKey(t.date)
      if (!map.has(k)) map.set(k, { date: k, expense: 0, income: 0 })
      const row = map.get(k)!
      if (t.type === "expense") row.expense += t.amount
      else row.income += t.amount
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
  }, [filtered])

  // Weekly spending trend
  const weeklyData = useMemo(() => {
    const map = new Map<string, { week: string; expense: number; income: number }>()
    for (const t of filtered) {
      const k = weekKey(t.date)
      if (!map.has(k)) map.set(k, { week: k, expense: 0, income: 0 })
      const row = map.get(k)!
      if (t.type === "expense") row.expense += t.amount
      else row.income += t.amount
    }
    return Array.from(map.values()).sort((a, b) => a.week.localeCompare(b.week))
  }, [filtered])

  // Monthly spending trend
  const monthlyData = useMemo(() => {
    const map = new Map<string, { month: string; expense: number; income: number }>()
    for (const t of filtered) {
      const k = monthKey(t.date)
      if (!map.has(k)) map.set(k, { month: k, expense: 0, income: 0 })
      const row = map.get(k)!
      if (t.type === "expense") row.expense += t.amount
      else row.income += t.amount
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month))
  }, [filtered])

  // Category-wise spending
  const categoryData = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of filtered) {
      if (t.type !== "expense") continue
      map.set(t.category, (map.get(t.category) ?? 0) + t.amount)
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }))
  }, [filtered])

  // Income vs expense totals
  const totals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of filtered) {
      if (t.type === "income") income += t.amount
      else expense += t.amount
    }
    return { income, expense }
  }, [filtered])

  const avgDailySpending = useMemo(() => {
    if (dailyData.length === 0) return 0
    const totalExpense = dailyData.reduce((s, d) => s + d.expense, 0)
    return totalExpense / dailyData.length
  }, [dailyData])

  // Savings trend (monthly)
  const savingsData = useMemo(() => {
    return monthlyData.map((m) => ({ month: m.month, savings: m.income - m.expense }))
  }, [monthlyData])

  // Budget utilization
  const budgetUtilization = useMemo(() => {
    const now = new Date()
    const thisMonth = now.toISOString().slice(0, 7)
    const monthSpending = filtered
      .filter((t) => t.type === "expense" && t.date.startsWith(thisMonth))
      .reduce((s, t) => s + t.amount, 0)
    const monthlyBudget = budgetState.monthlyBudget || 0
    const pct = monthlyBudget > 0 ? (monthSpending / monthlyBudget) * 100 : 0
    return { monthSpending, monthlyBudget, pct }
  }, [filtered, budgetState])

  // Previous-month comparison
  const monthComparison = useMemo(() => {
    const now = new Date()
    const thisMonth = now.toISOString().slice(0, 7)
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const prevMonth = prev.toISOString().slice(0, 7)
    const thisTotal = filtered
      .filter((t) => t.type === "expense" && t.date.startsWith(thisMonth))
      .reduce((s, t) => s + t.amount, 0)
    const prevTotal = filtered
      .filter((t) => t.type === "expense" && t.date.startsWith(prevMonth))
      .reduce((s, t) => s + t.amount, 0)
    const change = prevTotal > 0 ? ((thisTotal - prevTotal) / prevTotal) * 100 : 0
    return { thisMonth, prevMonth, thisTotal, prevTotal, change }
  }, [filtered])

  // Insights
  const insights = useMemo(() => {
    const list: string[] = []
    if (totals.expense > totals.income) list.push("Expenses exceed income this period.")
    else if (totals.income > 0) list.push("You are saving " + formatMoney(totals.income - totals.expense) + " this period.")
    if (categoryData.length > 0) {
      const top = categoryData.reduce((a, b) => (b.value > a.value ? b : a))
      list.push("Top spending category: " + top.name + " (" + formatMoney(top.value) + ").")
    }
    if (budgetUtilization.pct > 100) list.push("Monthly budget exceeded by " + budgetUtilization.pct.toFixed(0) + "%.")
    else if (budgetUtilization.monthlyBudget > 0) list.push("Monthly budget used: " + budgetUtilization.pct.toFixed(0) + "%.")
    if (monthComparison.change !== 0) {
      const dir = monthComparison.change > 0 ? "increased" : "decreased"
      list.push("Spending " + dir + " by " + Math.abs(monthComparison.change).toFixed(1) + "% vs last month.")
    }
    if (avgDailySpending > 0) list.push("Average daily spending: " + formatMoney(Math.round(avgDailySpending)) + ".")
    return list
  }, [totals, categoryData, budgetUtilization, monthComparison, avgDailySpending])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics"
        description="Spending trends, category breakdowns and savings over time."
      />

      <FinanceGate>
      <Card>
        <CardHeader>
          <CardTitle>Date filter</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          <div className="space-y-1">
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {transactions.length === 0 ? (
        <EmptyState
          icon={TrendingUpIcon}
          title="No data to analyse yet"
          description="Add a few transactions and your trends, categories and savings will appear here."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={TrendingUpIcon}
          title="No transactions in this date range"
          description="Change or clear the date filter to see your analytics."
        />
      ) : (
        <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Total income</p>
            <p className="text-lg font-semibold text-primary">{formatMoney(totals.income)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Total expense</p>
            <p className="text-lg font-semibold">{formatMoney(totals.expense)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Avg daily spend</p>
            <p className="text-lg font-semibold">{formatMoney(Math.round(avgDailySpending))}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Budget used</p>
            <p className="text-lg font-semibold">{budgetUtilization.pct.toFixed(0)}%</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily spending trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartReadout
            label={
              dailyActive != null && dailyData[dailyActive]
                ? dailyData[dailyActive].date
                : null
            }
            entries={
              dailyActive != null && dailyData[dailyActive]
                ? [
                    { name: "Expense", value: formatMoney(dailyData[dailyActive].expense), color: "#dc2626" },
                    { name: "Income", value: formatMoney(dailyData[dailyActive].income), color: "#16a34a" },
                  ]
                : []
            }
            hint="Hover or tap a point to see that day's totals."
            className="mb-3"
          />
          <ResponsiveContainer width="100%" height={260}>
            <LineChart
              data={dailyData}
              onMouseMove={(state: MouseHandlerDataParam) =>
                setDailyActive(chartActiveIndex(state))
              }
              onMouseLeave={() => setDailyActive(null)}
              onTouchStart={(state: MouseHandlerDataParam) =>
                setDailyActive(chartActiveIndex(state))
              }
              onTouchMove={(state: MouseHandlerDataParam) =>
                setDailyActive(chartActiveIndex(state))
              }
            >
              <CartesianGrid strokeDasharray="3 3" />
              <Tooltip
                content={() => null}
                cursor={false}
                wrapperStyle={{ display: "none" }}
              />
              <XAxis dataKey="date" />
              <YAxis tickFormatter={(v) => formatCompactMoney(v as number)} />
              <Legend />
              <Line type="monotone" dataKey="expense" stroke="#dc2626" />
              <Line type="monotone" dataKey="income" stroke="#16a34a" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly spending trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartReadout
            label={
              weeklyActive != null && weeklyData[weeklyActive]
                ? weeklyData[weeklyActive].week
                : null
            }
            entries={
              weeklyActive != null && weeklyData[weeklyActive]
                ? [
                    { name: "Expense", value: formatMoney(weeklyData[weeklyActive].expense), color: "#dc2626" },
                    { name: "Income", value: formatMoney(weeklyData[weeklyActive].income), color: "#16a34a" },
                  ]
                : []
            }
            hint="Hover or tap a bar to see that week's totals."
            className="mb-3"
          />
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={weeklyData}
              onMouseMove={(state: MouseHandlerDataParam) =>
                setWeeklyActive(chartActiveIndex(state))
              }
              onMouseLeave={() => setWeeklyActive(null)}
              onTouchStart={(state: MouseHandlerDataParam) =>
                setWeeklyActive(chartActiveIndex(state))
              }
              onTouchMove={(state: MouseHandlerDataParam) =>
                setWeeklyActive(chartActiveIndex(state))
              }
            >
              <CartesianGrid strokeDasharray="3 3" />
              <Tooltip
                content={() => null}
                cursor={false}
                wrapperStyle={{ display: "none" }}
              />
              <XAxis dataKey="week" />
              <YAxis tickFormatter={(v) => formatCompactMoney(v as number)} />
              <Legend />
              <Bar dataKey="expense" fill="#dc2626" />
              <Bar dataKey="income" fill="#16a34a" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Monthly spending trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartReadout
            label={
              monthlyActive != null && monthlyData[monthlyActive]
                ? monthlyData[monthlyActive].month
                : null
            }
            entries={
              monthlyActive != null && monthlyData[monthlyActive]
                ? [
                    { name: "Expense", value: formatMoney(monthlyData[monthlyActive].expense), color: "#dc2626" },
                    { name: "Income", value: formatMoney(monthlyData[monthlyActive].income), color: "#16a34a" },
                  ]
                : []
            }
            hint="Hover or tap a bar to see that month's totals."
            className="mb-3"
          />
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={monthlyData}
              onMouseMove={(state: MouseHandlerDataParam) =>
                setMonthlyActive(chartActiveIndex(state))
              }
              onMouseLeave={() => setMonthlyActive(null)}
              onTouchStart={(state: MouseHandlerDataParam) =>
                setMonthlyActive(chartActiveIndex(state))
              }
              onTouchMove={(state: MouseHandlerDataParam) =>
                setMonthlyActive(chartActiveIndex(state))
              }
            >
              <CartesianGrid strokeDasharray="3 3" />
              <Tooltip
                content={() => null}
                cursor={false}
                wrapperStyle={{ display: "none" }}
              />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(v) => formatCompactMoney(v as number)} />
              <Legend />
              <Bar dataKey="expense" fill="#dc2626" />
              <Bar dataKey="income" fill="#16a34a" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category-wise spending</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartReadout
              label={
                categoryActive != null && categoryData[categoryActive]
                  ? categoryData[categoryActive].name
                  : null
              }
              entries={
                categoryActive != null && categoryData[categoryActive]
                  ? [{ name: "Amount", value: formatMoney(categoryData[categoryActive].value), color: COLORS[categoryActive % COLORS.length] }]
                  : []
              }
              hint="Hover or tap a slice to see that category."
              className="mb-3"
            />
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={90}
                  label={false}
                  onMouseEnter={(_, index) => setCategoryActive(index)}
                  onMouseLeave={() => setCategoryActive(null)}
                  onClick={(_, index) =>
                    setCategoryActive((prev) => (prev === index ? null : index))
                  }
                >
                  {categoryData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Savings trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartReadout
              label={
                savingsActive != null && savingsData[savingsActive]
                  ? savingsData[savingsActive].month
                  : null
              }
              entries={
                savingsActive != null && savingsData[savingsActive]
                  ? [{ name: "Savings", value: formatMoney(savingsData[savingsActive].savings), color: "#2563eb" }]
                  : []
              }
              hint="Hover or tap a point to see that month's savings."
              className="mb-3"
            />
            <ResponsiveContainer width="100%" height={260}>
              <LineChart
                data={savingsData}
                onMouseMove={(state: MouseHandlerDataParam) =>
                  setSavingsActive(chartActiveIndex(state))
                }
                onMouseLeave={() => setSavingsActive(null)}
                onTouchStart={(state: MouseHandlerDataParam) =>
                  setSavingsActive(chartActiveIndex(state))
                }
                onTouchMove={(state: MouseHandlerDataParam) =>
                  setSavingsActive(chartActiveIndex(state))
                }
              >
                <CartesianGrid strokeDasharray="3 3" />
                <Tooltip
                  content={() => null}
                  cursor={false}
                  wrapperStyle={{ display: "none" }}
                />
                <XAxis dataKey="month" />
                <YAxis tickFormatter={(v) => formatCompactMoney(v as number)} />
                <Line type="monotone" dataKey="savings" stroke="#2563eb" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Income vs expense</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartReadout
            label={
              incomeExpenseActive != null
                ? "Period"
                : null
            }
            entries={
              incomeExpenseActive != null
                ? [
                    { name: "Income", value: formatMoney(totals.income), color: "#16a34a" },
                    { name: "Expense", value: formatMoney(totals.expense), color: "#dc2626" },
                  ]
                : []
            }
            hint="Hover or tap a bar to see the totals."
            className="mb-3"
          />
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={[{ name: "Period", income: totals.income, expense: totals.expense }]}
              onMouseMove={(state: MouseHandlerDataParam) =>
                setIncomeExpenseActive(chartActiveIndex(state))
              }
              onMouseLeave={() => setIncomeExpenseActive(null)}
              onTouchStart={(state: MouseHandlerDataParam) =>
                setIncomeExpenseActive(chartActiveIndex(state))
              }
              onTouchMove={(state: MouseHandlerDataParam) =>
                setIncomeExpenseActive(chartActiveIndex(state))
              }
            >
              <CartesianGrid strokeDasharray="3 3" />
              <Tooltip
                content={() => null}
                cursor={false}
                wrapperStyle={{ display: "none" }}
              />
              <XAxis dataKey="name" />
              <YAxis tickFormatter={(v) => formatCompactMoney(v as number)} />
              <Legend />
              <Bar dataKey="income" fill="#16a34a" />
              <Bar dataKey="expense" fill="#dc2626" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Budget utilization</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>Monthly budget: {formatMoney(budgetUtilization.monthlyBudget)}</p>
          <p>Spent this month: {formatMoney(budgetUtilization.monthSpending)}</p>
          <p>Utilization: {budgetUtilization.pct.toFixed(1)}%</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Previous-month comparison</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>{monthComparison.prevMonth}: {formatMoney(monthComparison.prevTotal)}</p>
          <p>{monthComparison.thisMonth}: {formatMoney(monthComparison.thisTotal)}</p>
          <p>Change: {monthComparison.change.toFixed(1)}%</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Insights</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {insights.map((ins, i) => (
              <li key={i}>{ins}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
        </>
      )}
      </FinanceGate>
    </div>
  )
}
