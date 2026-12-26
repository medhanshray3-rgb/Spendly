import { useMemo, useState } from "react"
import { useRouter } from "expo-router"
import { StyleSheet, Text, View } from "react-native"
import { Button } from "react-native-paper"
import { useFinance } from "../../services/finance-provider"
import {
  ErrorState,
  LoadingState,
  MoneyText,
  ProgressBar,
  Screen,
  SectionTitle,
} from "../../components/ui"
import { SyncStatusBar } from "../../components/sync-status"
import { colors, radius, spacing } from "../../constants/theme"
import {
  buildBudgetHistory,
  formatPercent,
  getDailySummary,
  getMonthSpending,
  getMonthlySummary,
  type BudgetTier,
} from "../../../shared/business-logic/budget"
import { formatMoney } from "../../../shared/utils/money"
import { TRANSACTION_CATEGORIES } from "../../../shared/types/transactions"

function toneFor(tier: BudgetTier): "green" | "amber" | "red" {
  if (tier === "exceeded") return "red"
  if (tier === "safe") return "green"
  return "amber"
}

const TIER_LABEL: Record<BudgetTier, string> = {
  safe: "On track",
  warning: "Watch spending",
  alert: "Near limit",
  exceeded: "Over budget",
}

export default function BudgetsScreen() {
  const router = useRouter()
  const {
    transactions,
    budgetState,
    preferences,
    loading,
    error,
    reload,
  } = useFinance()
  const [refreshing, setRefreshing] = useState(false)
  const currency = preferences.currency

  const daily = useMemo(
    () => getDailySummary(transactions, budgetState.dailyLimit),
    [transactions, budgetState.dailyLimit]
  )
  const monthly = useMemo(
    () => getMonthlySummary(transactions, budgetState),
    [transactions, budgetState]
  )
  const history = useMemo(
    () => buildBudgetHistory(transactions, budgetState),
    [transactions, budgetState]
  )
  const monthSpending = useMemo(
    () => getMonthSpending(transactions, new Date()),
    [transactions]
  )

  const categoryRows = (Object.keys(budgetState.categoryBudgets) as (keyof typeof budgetState.categoryBudgets)[])
    .map((category) => {
      const limit = budgetState.categoryBudgets[category] ?? 0
      const spent = monthSpending.byCategory[category] ?? 0
      const percent = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0
      return { category, limit, spent, percent }
    })
    .sort((a, b) => b.percent - a.percent)

  async function onRefresh() {
    setRefreshing(true)
    reload()
    await new Promise((resolve) => setTimeout(resolve, 700))
    setRefreshing(false)
  }

  if (loading && transactions.length === 0) {
    return (
      <Screen>
        <LoadingState label="Loading budgets…" />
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

      <Text style={styles.title}>Budgets</Text>
      <Text style={styles.subtitle}>Daily, monthly and category limits for {monthly.label}.</Text>

      {daily.tier !== "safe" && budgetState.dailyLimit > 0 ? (
        <View style={[styles.warning, { borderColor: "rgba(251,191,36,0.35)" }]}>
          <Text style={styles.warningText}>
            Daily budget: {TIER_LABEL[daily.tier]}. {formatMoney(daily.spent, currency)} spent of{" "}
            {formatMoney(budgetState.dailyLimit, currency)}.
          </Text>
        </View>
      ) : null}
      {monthly.tier !== "safe" && budgetState.monthlyBudget > 0 ? (
        <View style={[styles.warning, { borderColor: "rgba(248,113,113,0.35)" }]}>
          <Text style={[styles.warningText, { color: colors.danger }]}>
            Monthly budget: {TIER_LABEL[monthly.tier]}. {formatPercent(monthly.percent)} used.
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardLabel}>Daily limit</Text>
            <Text style={styles.cardHint}>Today · {formatMoney(daily.spent, currency)} spent</Text>
          </View>
          <Button compact mode="outlined" textColor={colors.text} style={{ borderColor: colors.border }}
            onPress={() => router.push("/budgets/edit?kind=daily")}>
            Edit
          </Button>
        </View>
        {budgetState.dailyLimit > 0 ? (
          <>
            <MoneyText amount={daily.remaining} currency={currency} size={24}
              tone={daily.remaining < 0 ? "expense" : "default"} />
            <Text style={styles.remainingLabel}>{daily.remaining < 0 ? "Over limit by" : "Remaining"}</Text>
            <ProgressBar percent={daily.percent} tone={toneFor(daily.tier)} />
            <Text style={styles.cardHint}>{formatPercent(daily.percent)} of daily limit</Text>
          </>
        ) : (
          <Text style={styles.cardHint}>No daily limit set. Set one to track today's spending.</Text>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardLabel}>Monthly budget · {monthly.label}</Text>
            <Text style={styles.cardHint}>{formatMoney(monthly.spent, currency)} spent of {formatMoney(budgetState.monthlyBudget, currency)}</Text>
          </View>
          <Button compact mode="outlined" textColor={colors.text} style={{ borderColor: colors.border }}
            onPress={() => router.push("/budgets/edit?kind=monthly")}>
            Edit
          </Button>
        </View>
        {budgetState.monthlyBudget > 0 ? (
          <>
            <MoneyText amount={monthly.remaining} currency={currency} size={24}
              tone={monthly.remaining < 0 ? "expense" : "default"} />
            <Text style={styles.remainingLabel}>{monthly.remaining < 0 ? "Over budget by" : "Remaining"}</Text>
            <ProgressBar percent={monthly.percent} tone={toneFor(monthly.tier)} />
            <Text style={styles.cardHint}>
              {formatPercent(monthly.percent)} used · {monthly.daysLeft} days left
              {monthly.safeDailySpend > 0 ? ` · safe daily spend ${formatMoney(monthly.safeDailySpend, currency)}` : ""}
            </Text>
          </>
        ) : (
          <Text style={styles.cardHint}>No monthly budget set yet.</Text>
        )}
      </View>

      <SectionTitle title="Category budgets" />
      {categoryRows.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardHint}>No category budgets yet. Add one to track a single category.</Text>
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          {categoryRows.map((row) => (
            <View key={row.category} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.catName}>{row.category}</Text>
                  <Text style={styles.cardHint}>
                    {formatMoney(row.spent, currency)} of {formatMoney(row.limit, currency)} · {formatPercent(row.percent)}
                  </Text>
                </View>
                <Button compact mode="text" textColor={colors.primaryBright}
                  onPress={() => router.push(`/budgets/edit?kind=category&category=${row.category}`)}>
                  Edit
                </Button>
              </View>
              <ProgressBar
                percent={row.percent}
                tone={row.percent >= 100 ? "red" : row.percent >= 90 ? "amber" : "green"}
              />
            </View>
          ))}
        </View>
      )}
      <Button
        mode="outlined"
        textColor={colors.text}
        style={[styles.addButton, { borderColor: colors.border }]}
        onPress={() => router.push("/budgets/edit?kind=category")}
      >
        Add category budget
      </Button>

      <SectionTitle title="Budget history" />
      <View style={styles.card}>
        {history.map((row, index) => (
          <View key={row.month} style={{ marginTop: index > 0 ? spacing.lg : 0 }}>
            <View style={styles.historyHead}>
              <Text style={styles.historyMonth}>{row.label}{row.isCurrent ? " · current" : ""}</Text>
              <Text style={styles.cardHint}>
                {formatMoney(row.spent, currency)} / {formatMoney(row.budget, currency)}
              </Text>
            </View>
            <ProgressBar percent={row.percent} tone={toneFor(row.tier)} />
          </View>
        ))}
      </View>
      <Text style={[styles.cardHint, { marginTop: spacing.lg }]}>
        Spending always comes from your saved transactions. Limits are saved on this device and sync to your Supabase account.
      </Text>
      <Text style={[styles.cardHint, { marginTop: spacing.xs }]}>
        Available categories: {TRANSACTION_CATEGORIES.join(", ")}.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 3, marginBottom: spacing.lg },
  warning: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.warningSoft,
  },
  warningText: { color: colors.warning, fontSize: 12, lineHeight: 18 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardLabel: { color: colors.text, fontSize: 14, fontWeight: "700" },
  cardHint: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  remainingLabel: { color: colors.textFaint, fontSize: 11, marginTop: -4 },
  catName: { color: colors.text, fontSize: 14, fontWeight: "700" },
  addButton: { borderRadius: radius.md, borderColor: colors.border },
  historyHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6, gap: spacing.sm },
  historyMonth: { color: colors.text, fontSize: 12, fontWeight: "600" },
})
