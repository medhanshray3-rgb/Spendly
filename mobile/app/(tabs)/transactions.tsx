import { useMemo, useState } from "react"
import { useRouter } from "expo-router"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { Button, Searchbar } from "react-native-paper"
import { useFinance } from "../../services/finance-provider"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from "../../components/ui"
import { SyncStatusBar } from "../../components/sync-status"
import { TransactionItem } from "../../components/transaction-item"
import { colors, radius, spacing } from "../../constants/theme"
import {
  queryTransactions,
  defaultTransactionQuery,
  type DatePreset,
  type CategoryFilter,
} from "../../../shared/utils/transaction-query"
import { TRANSACTION_CATEGORIES } from "../../../shared/types/transactions"

const TYPE_FILTERS = ["all", "expense", "income"] as const
const DATE_FILTERS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "7d", label: "7 days" },
  { value: "today", label: "Today" },
]

function Chip({
  label,
  active,
  onPress,
}: {
  label: string
  active: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  )
}

export default function TransactionsScreen() {
  const router = useRouter()
  const {
    transactions,
    transactionSync,
    preferences,
    loading,
    error,
    reload,
  } = useFinance()
  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState<(typeof TYPE_FILTERS)[number]>("all")
  const [category, setCategory] = useState<CategoryFilter>("all")
  const [datePreset, setDatePreset] = useState<DatePreset>("all")
  const [refreshing, setRefreshing] = useState(false)

  const query = useMemo(
    () => ({ ...defaultTransactionQuery, search, category, datePreset }),
    [search, category, datePreset]
  )

  const visible = useMemo(() => {
    const list = queryTransactions(transactions, query)
    if (typeFilter === "all") return list
    return list.filter((t) => t.type === typeFilter)
  }, [transactions, query, typeFilter])

  function clearFilters() {
    setSearch("")
    setCategory("all")
    setDatePreset("all")
    setTypeFilter("all")
  }

  async function onRefresh() {
    setRefreshing(true)
    reload()
    await new Promise((resolve) => setTimeout(resolve, 700))
    setRefreshing(false)
  }

  if (loading && transactions.length === 0) {
    return (
      <Screen>
        <LoadingState label="Loading transactions…" />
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
          <Text style={styles.title}>Transactions</Text>
          <Text style={styles.subtitle}>
            {transactions.length} record{transactions.length === 1 ? "" : "s"}
          </Text>
        </View>
        <Button
          mode="contained"
          buttonColor={colors.primary}
          textColor="#052E16"
          style={{ borderRadius: radius.md }}
          onPress={() => router.push("/transactions/new")}
        >
          Add
        </Button>
      </View>

      <Searchbar
        placeholder="Search title, note, category"
        value={search}
        onChangeText={setSearch}
        style={styles.search}
        inputStyle={{ color: colors.text, fontSize: 14 }}
        placeholderTextColor={colors.textFaint}
        iconColor={colors.textMuted}
        elevation={0}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {TYPE_FILTERS.map((type) => (
          <Chip
            key={type}
            label={type === "all" ? "All types" : type === "expense" ? "Expenses" : "Income"}
            active={typeFilter === type}
            onPress={() => setTypeFilter(type)}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {DATE_FILTERS.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            active={datePreset === item.value}
            onPress={() => setDatePreset(item.value)}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        <Chip label="All categories" active={category === "all"} onPress={() => setCategory("all")} />
        {TRANSACTION_CATEGORIES.map((cat) => (
          <Chip
            key={cat}
            label={cat}
            active={category === cat}
            onPress={() => setCategory(cat)}
          />
        ))}
      </ScrollView>

      {transactions.length === 0 ? (
        <EmptyState
          icon="swap-horizontal"
          title="No transactions yet"
          description="Add your first expense or income to start your history."
          action={
            <Button
              mode="contained"
              buttonColor={colors.primary}
              textColor="#052E16"
              onPress={() => router.push("/transactions/new")}
            >
              Add transaction
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="filter-remove-outline"
          title="No transactions match your filters"
          description="Try a different search, or clear the filters to see all transactions."
          action={
            <Button
              mode="outlined"
              textColor={colors.text}
              style={{ borderColor: colors.border }}
              onPress={clearFilters}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <View style={styles.listCard}>
          {visible.map((t, index) => (
            <View key={t.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <TransactionItem
                transaction={t}
                currency={preferences.currency}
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  title: { color: colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  search: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  chipsRow: { gap: spacing.sm, paddingVertical: spacing.xs, paddingRight: spacing.lg },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  chipTextActive: { color: colors.primaryBright },
  listCard: {
    marginTop: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
})
