import { Pressable, StyleSheet, Text, View } from "react-native"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { colors, radius, spacing } from "../constants/theme"
import { formatTransactionDate, type Transaction, type TransactionCategory } from "../../shared/types/transactions"
import { formatMoney, type CurrencyCode } from "../../shared/utils/money"
import type { LocalSyncState } from "../services/offline/types"

const CATEGORY_ICONS: Record<TransactionCategory, React.ComponentProps<typeof MaterialCommunityIcons>["name"]> = {
  Food: "silverware-fork-knife",
  Shopping: "shopping-outline",
  Travel: "airplane",
  Transportation: "car-outline",
  Education: "school-outline",
  Healthcare: "heart-pulse",
  Entertainment: "movie-outline",
  Bills: "lightning-bolt-outline",
  Groceries: "cart-outline",
  Other: "tag-outline",
}

export function TransactionItem({
  transaction,
  onPress,
  currency,
  syncState = "synced",
}: {
  transaction: Transaction
  onPress?: () => void
  currency?: CurrencyCode
  syncState?: LocalSyncState
}) {
  const isIncome = transaction.type === "income"
  const pendingLabel =
    syncState === "pending"
      ? "Waiting to sync"
      : syncState === "failed"
        ? "Sync failed"
        : syncState === "conflict"
          ? "Sync conflict"
          : null
  const syncColor =
    syncState === "pending" ? colors.warning : colors.danger
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.75 }]}
    >
      <View style={[styles.iconWrap, isIncome && { backgroundColor: colors.primarySoft }]}>
        <MaterialCommunityIcons
          name={CATEGORY_ICONS[transaction.category] ?? "tag-outline"}
          size={19}
          color={isIncome ? colors.primaryBright : colors.textMuted}
        />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {transaction.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {transaction.category} · {formatTransactionDate(transaction.date)}
          {transaction.description ? ` · ${transaction.description}` : ""}
        </Text>
        {pendingLabel ? (
          <View style={styles.syncRow}>
            <MaterialCommunityIcons
              name={
                syncState === "pending"
                  ? "cloud-upload-outline"
                  : "alert-circle-outline"
              }
              size={11}
              color={syncColor}
            />
            <Text style={[styles.syncText, { color: syncColor }]}>
              {pendingLabel}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.amount, { color: isIncome ? colors.primaryBright : colors.danger }]}>
        {isIncome ? "+" : "−"}
        {formatMoney(transaction.amount, currency)}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, minWidth: 0 },
  syncRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  syncText: { fontSize: 10, fontWeight: "600" },
  title: { color: colors.text, fontSize: 14, fontWeight: "600" },
  sub: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
  amount: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
})
