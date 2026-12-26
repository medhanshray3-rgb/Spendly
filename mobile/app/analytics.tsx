import { useMemo, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { startOfMonth, subMonths, endOfMonth } from "date-fns"
import { useFinance } from "../services/finance-provider"
import { BarChart, CategoryBars } from "../components/charts"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MoneyText,
  ProgressBar,
  Screen,
  SectionTitle,
} from "../components/ui"
import { SyncStatusBar } from "../components/sync-status"
import { colors, radius, spacing } from "../constants/theme"
import {
  formatPercent,
  getMonthSpending,
  getMonthlySummary,
} from "../../shared/business-logic/budget"
import { formatMoney, formatCompactMoney } from "../../shared/utils/money"
import { isoDay } from "../utils/dates"

type Period = "this-month" | "last-month" | "all"

function isoBound(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export default function AnalyticsScreen() {
  const {
    transactions,
    budgetState,
    preferences,
    loading,
    error,
    reload,
  } = useFinance()
  const [period, setPeriod] = useState<Period>("this-month")
  const currency = preferences.currency

  const filtered = useMemo(() => {
    const now = new Date()
    if (period === "all") return transactions
    const base = period === "this-month" ? now : subMonths(startOfMonth(now), 1)
    const from = isoBound(startOfMonth(base))
    const to = isoBound(endOfMonth(base))
    return transactions.filter((t) => t.date >= from && t.date <= to)
  }, [transactions, period])

  const totals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of filtered) {
      if (t.type === "income") income += t.amount
      else expense += t.amount
    }
    return { income, expense, net: income - expense }
  }, [filtered])

  const dailySeries = useMemo(() => {
    const byDay = new Map<string, number>()
    for (const t of filtered) {
      if (t.type !== "expense") continue
      byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.amount)
    }
    const days = [...byDay.keys()].sort().slice(-14)
    if (days.length > 0) {
      return days.map((day) => ({
        label: day.slice(8),
        value: byDay.get(day) ?? 0,
      }))
    }
    // Fallback: last 7 days even when empty.
    const out: { label: string; value: number }[] = []
    const today = new Date()
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
      out.push({ label: String(day.getDate()), value: byDay.get(isoDay(day)) ?? 0 })
    }
    return out
  }, [filtered])

  const categories = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of filtered) {
      if (t.type !== "expense") continue
      map.set(t.category, (map.get(t.category) ?? 0) + t.amount)
    }
    return [...map.entries()].map(([name, value]) => ({ name, value }))
  }, [filtered])

  const monthly = useMemo(
    () => getMonthlySummary(transactions, budgetState),
    [transactions, budgetState]
  )
  const monthSpent = useMemo(
    () => getMonthSpending(transactions, new Date()).total,
    [transactions]
  )

  const insights = useMemo(() => {
    const list: string[] = []
    if (totals.expense > totals.income) list.push("Expenses are higher than income for this period.")
    else if (totals.income > 0) list.push(`You are saving ${formatMoney(totals.income - totals.expense, currency)} in this period.`)
    if (categories.length > 0) {
      const top = [...categories].sort((a, b) => b.value - a.value)[0]
      list.push(`Top category: ${top.name} (${formatMoney(top.value, currency)}).`)
    }
    if (budgetState.monthlyBudget > 0) {
      list.push(
        monthly.percent > 100
          ? `Monthly budget exceeded by ${formatPercent(monthly.percent - 100)}.`
          : `Monthly budget used: ${formatPercent(monthly.percent)}.`
      )
    }
    return list
  }, [totals, categories, budgetState.monthlyBudget, monthly.percent, currency])

  if (loading && transactions.length === 0) {
    return (
      <Screen>
        <LoadingState label="Loading analytics…" />
      </Screen>
    )
  }
  if (error && transactions.length === 0) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    )
  }

  return (
    <Screen>
      <SyncStatusBar />

      <View style={styles.periodRow}>
        {([
          { value: "this-month", label: "This month" },
          { value: "last-month", label: "Last month" },
          { value: "all", label: "All time" },
        ] as { value: Period; label: string }[]).map((item) => (
          <Text
            key={item.value}
            onPress={() => setPeriod(item.value)}
            style={[styles.periodChip, period === item.value && styles.periodChipActive]}
          >
            {item.label}
          </Text>
        ))}
      </View>

      {filtered.length === 0 ? (
        <EmptyState
          icon="chart-line"
          title="No data for this period"
          description="Add transactions or choose another period to see trends, categories and savings."
        />
      ) : (
        <>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>Income</Text>
              <MoneyText amount={totals.income} currency={currency} size={18} tone="income" />
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>Expenses</Text>
              <MoneyText amount={totals.expense} currency={currency} size={18} tone="expense" />
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>Net</Text>
              <MoneyText amount={totals.net} currency={currency} size={18} tone={totals.net < 0 ? "expense" : "income"} />
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>Monthly budget used</Text>
              <Text style={styles.summaryValue}>
                {budgetState.monthlyBudget > 0 ? formatPercent(monthly.percent) : "Not set"}
              </Text>
            </View>
          </View>

          <SectionTitle title="Daily spending" />
          <View style={styles.card}>
            <BarChart data={dailySeries} currency={currency} height={140} />
            <Text style={styles.hint}>
              Peak day: {formatCompactMoney(Math.max(...dailySeries.map((d) => d.value), 0), currency)}
            </Text>
          </View>

          <SectionTitle title="Category breakdown" />
          <View style={styles.card}>
            <CategoryBars items={categories} currency={currency} />
          </View>

          <SectionTitle title="Monthly budget utilization" />
          <View style={styles.card}>
            {budgetState.monthlyBudget > 0 ? (
              <>
                <View style={styles.budgetHead}>
                  <Text style={styles.budgetLabel}>{monthly.label}</Text>
                  <Text style={styles.hint}>
                    {formatMoney(monthSpent, currency)} of {formatMoney(budgetState.monthlyBudget, currency)}
                  </Text>
                </View>
                <ProgressBar
                  percent={monthly.percent}
                  tone={monthly.percent >= 100 ? "red" : monthly.percent >= 90 ? "amber" : "green"}
                />
                <Text style={styles.hint}>
                  {monthly.remaining >= 0
                    ? `${formatMoney(monthly.remaining, currency)} remaining · safe daily spend ${formatMoney(monthly.safeDailySpend, currency)}`
                    : `Over budget by ${formatMoney(Math.abs(monthly.remaining), currency)}`}
                </Text>
              </>
            ) : (
              <Text style={styles.hint}>No monthly budget set. Add one in Budgets.</Text>
            )}
          </View>

          <SectionTitle title="Savings & insights" />
          <View style={styles.card}>
            <Text style={styles.savingsValue}>
              {formatMoney(totals.net, currency)}
            </Text>
            <Text style={styles.hint}>
              {totals.net >= 0 ? "Saved in this period" : "Spent more than income in this period"}
            </Text>
            <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
              {insights.map((line, index) => (
                <Text key={index} style={styles.insight}>• {line}</Text>
              ))}
            </View>
          </View>
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  periodRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg },
  periodChip: {
    flex: 1,
    textAlign: "center",
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: "hidden",
  },
  periodChipActive: { color: colors.primaryBright, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  summaryCard: {
    width: "47.5%",
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  cardLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "600" },
  summaryValue: { color: colors.text, fontSize: 18, fontWeight: "700" },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  hint: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  budgetHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  budgetLabel: { color: colors.text, fontSize: 13, fontWeight: "700" },
  savingsValue: { color: colors.text, fontSize: 24, fontWeight: "800" },
  insight: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
})
