import { useMemo, useState } from "react"
import { useRouter } from "expo-router"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { Button } from "react-native-paper"
import { useAuth } from "../../services/auth-provider"
import { useFinance } from "../../services/finance-provider"
import { useNotifications } from "../../hooks/use-notifications"
import {
  BarChart,
  CategoryBars,
} from "../../components/charts"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MoneyText,
  ProgressBar,
  Screen,
  SectionTitle,
} from "../../components/ui"
import { SyncStatusBar } from "../../components/sync-status"
import { TransactionItem } from "../../components/transaction-item"
import { colors, radius, spacing } from "../../constants/theme"
import {
  getDailySummary,
  getMonthlySummary,
  formatPercent,
} from "../../../shared/business-logic/budget"
import { formatMoney } from "../../../shared/utils/money"
import type { Transaction } from "../../../shared/types/transactions"

function isoDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export default function HomeScreen() {
  const router = useRouter()
  const { profile, user } = useAuth()
  const {
    loading,
    error,
    reload,
    transactions,
    transactionSync,
    budgetState,
    preferences,
  } = useFinance()
  const { unreadCount } = useNotifications()
  const [refreshing, setRefreshing] = useState(false)

  const currency = preferences.currency
  const displayName =
    profile?.full_name?.trim() ||
    (typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "") ||
    user?.email?.split("@")[0] ||
    "there"
  const firstName = displayName.split(" ")[0]

  const totals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of transactions) {
      if (t.type === "income") income += t.amount
      else expense += t.amount
    }
    return { income, expense, balance: income - expense }
  }, [transactions])

  const daily = useMemo(
    () => getDailySummary(transactions, budgetState.dailyLimit),
    [transactions, budgetState.dailyLimit]
  )
  const monthly = useMemo(
    () => getMonthlySummary(transactions, budgetState),
    [transactions, budgetState]
  )

  const lastSevenDays = useMemo(() => {
    const out: { label: string; value: number }[] = []
    const today = new Date()
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
      const iso = isoDay(day)
      const value = transactions
        .filter((t) => t.type === "expense" && t.date === iso)
        .reduce((sum, t) => sum + t.amount, 0)
      out.push({
        label: day.toLocaleDateString("en-GB", { weekday: "short" }).slice(0, 1),
        value,
      })
    }
    return out
  }, [transactions])

  const categorySpending = useMemo(
    () =>
      Object.entries(monthly.byCategory)
        .filter(([, value]) => value > 0)
        .map(([name, value]) => ({ name, value })),
    [monthly.byCategory]
  )

  const categoryBudgetRows = Object.entries(budgetState.categoryBudgets).map(
    ([name, limit]) => {
      const spent = monthly.byCategory[name as keyof typeof monthly.byCategory] ?? 0
      const percent = limit && limit > 0 ? (spent / limit) * 100 : 0
      return { name, limit: limit ?? 0, spent, percent }
    }
  )

  const recent = transactions.slice(0, 5)

  async function onRefresh() {
    setRefreshing(true)
    reload()
    await new Promise((resolve) => setTimeout(resolve, 700))
    setRefreshing(false)
  }

  if (loading && transactions.length === 0) {
    return (
      <Screen>
        <LoadingState label="Loading your dashboard…" />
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
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <SyncStatusBar />

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Overview</Text>
          <Text style={styles.subGreeting}>Welcome back, {firstName}.</Text>
        </View>
        <Pressable
          onPress={() => router.push("/notifications")}
          style={styles.bell}
          accessibilityLabel="Notifications"
        >
          <MaterialCommunityIcons name="bell-outline" size={21} color={colors.text} />
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable
          onPress={() => router.push("/transactions/new")}
          style={styles.addButton}
          accessibilityLabel="Add transaction"
        >
          <MaterialCommunityIcons name="plus" size={20} color="#052E16" />
        </Pressable>
      </View>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total balance</Text>
        <MoneyText amount={totals.balance} currency={currency} size={34} />
        <View style={styles.balanceRow}>
          <View style={styles.balancePill}>
            <MaterialCommunityIcons name="arrow-down-left" size={16} color={colors.primaryBright} />
            <View>
              <Text style={styles.pillLabel}>Income</Text>
              <Text style={styles.pillValue}>{formatMoney(totals.income, currency)}</Text>
            </View>
          </View>
          <View style={styles.balancePill}>
            <MaterialCommunityIcons name="arrow-up-right" size={16} color={colors.danger} />
            <View>
              <Text style={styles.pillLabel}>Expenses</Text>
              <Text style={styles.pillValue}>{formatMoney(totals.expense, currency)}</Text>
            </View>
          </View>
        </View>
      </View>

      <SectionTitle title="Budgets" action="Manage" onAction={() => router.push("/(tabs)/budgets")} />
      <View style={styles.budgetGrid}>
        <View style={styles.budgetCard}>
          <Text style={styles.cardLabel}>Daily remaining</Text>
          {budgetState.dailyLimit > 0 ? (
            <>
              <MoneyText amount={daily.remaining} currency={currency} size={20} tone={daily.remaining < 0 ? "expense" : "default"} />
              <ProgressBar percent={daily.percent} tone={daily.tier === "exceeded" ? "red" : daily.tier === "safe" ? "green" : "amber"} />
              <Text style={styles.cardHint}>{formatPercent(daily.percent)} of daily limit</Text>
            </>
          ) : (
            <>
              <Text style={styles.cardHint}>No daily limit set.</Text>
              <Button compact mode="text" textColor={colors.primaryBright}
                onPress={() => router.push("/budgets/edit?kind=daily")}>
                Set limit
              </Button>
            </>
          )}
        </View>

        <View style={styles.budgetCard}>
          <Text style={styles.cardLabel}>Monthly remaining</Text>
          {budgetState.monthlyBudget > 0 ? (
            <>
              <MoneyText amount={monthly.remaining} currency={currency} size={20} tone={monthly.remaining < 0 ? "expense" : "default"} />
              <ProgressBar percent={monthly.percent} tone={monthly.tier === "exceeded" ? "red" : monthly.tier === "safe" ? "green" : "amber"} />
              <Text style={styles.cardHint}>{formatPercent(monthly.percent)} used · {monthly.daysLeft} days left</Text>
            </>
          ) : (
            <>
              <Text style={styles.cardHint}>No monthly budget set.</Text>
              <Button compact mode="text" textColor={colors.primaryBright}
                onPress={() => router.push("/budgets/edit?kind=monthly")}>
                Set budget
              </Button>
            </>
          )}
        </View>
      </View>

      <SectionTitle title="Spending analytics" action="Details" onAction={() => router.push("/analytics")} />
      <View style={styles.card}>
        <BarChart data={lastSevenDays} currency={currency} />
      </View>

      <SectionTitle title="Budget utilization" action="Details" onAction={() => router.push("/analytics")} />
      <View style={styles.card}>
        {categoryBudgetRows.length === 0 ? (
          <Text style={styles.cardHint}>No category budgets yet. Add one in Budgets.</Text>
        ) : (
          <View style={{ gap: spacing.md }}>
            {categoryBudgetRows.map((row) => (
              <View key={row.name}>
                <View style={styles.utilRow}>
                  <Text style={styles.utilName}>{row.name}</Text>
                  <Text style={styles.utilValue}>
                    {formatMoney(row.spent, currency)} / {formatMoney(row.limit, currency)}
                  </Text>
                </View>
                <ProgressBar percent={row.percent} tone={row.percent >= 100 ? "red" : row.percent >= 90 ? "amber" : "green"} />
              </View>
            ))}
          </View>
        )}
      </View>

      <SectionTitle title="Category breakdown" />
      <View style={styles.card}>
        <CategoryBars items={categorySpending} currency={currency} />
      </View>

      <SectionTitle
        title="Recent transactions"
        action="See all"
        onAction={() => router.push("/(tabs)/transactions")}
      />
      {recent.length === 0 ? (
        <EmptyState
          icon="swap-horizontal"
          title="No transactions yet"
          description="Add your first expense or income to start your history."
          action={
            <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
              onPress={() => router.push("/transactions/new")}>
              Add transaction
            </Button>
          }
        />
      ) : (
        <View style={styles.card}>
          {recent.map((t: Transaction, index: number) => (
            <View key={t.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <TransactionItem
                transaction={t}
                currency={currency}
                syncState={transactionSync[t.id]}
                onPress={() => router.push(`/transactions/${t.id}`)}
              />
            </View>
          ))}
        </View>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.lg },
  greeting: { color: colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subGreeting: { color: colors.textMuted, fontSize: 13, marginTop: 3 },
  bell: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 5,
    right: 5,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: "#052E16", fontSize: 9, fontWeight: "800" },
  addButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  balanceCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  balanceLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.8 },
  balanceRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  balancePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  pillLabel: { color: colors.textMuted, fontSize: 11 },
  pillValue: { color: colors.text, fontSize: 13, fontWeight: "700", marginTop: 2, fontVariant: ["tabular-nums"] },
  budgetGrid: { flexDirection: "row", gap: spacing.md },
  budgetCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  cardHint: { color: colors.textFaint, fontSize: 11, lineHeight: 16 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  utilRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  utilName: { color: colors.text, fontSize: 13, fontWeight: "600" },
  utilValue: { color: colors.textMuted, fontSize: 12 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
})
