import { useCallback, useMemo, useState } from "react"
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router"
import { Alert, Pressable, StyleSheet, Text, View } from "react-native"
import { Button } from "react-native-paper"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { useAuth } from "../../../services/auth-provider"
import {
  fetchGroup,
  fetchGroupMembers,
  fetchGroupExpenses,
  fetchSettlements,
  deleteGroup,
  deleteGroupExpense,
  type GroupExpense,
  type GroupMember,
  type Settlement,
} from "../../../services/split-service"
import {
  previewGroupPdf,
  shareGroupPdf,
} from "../../../services/pdf-service"
import { loadCache, removeCache, saveCache } from "../../../services/cache"
import { useOnline } from "../../../hooks/use-network"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MoneyText,
  OfflineBanner,
  Pill,
  Screen,
  SectionTitle,
} from "../../../components/ui"
import { colors, radius, spacing } from "../../../constants/theme"
import { calculateSettlements } from "../../../../shared/business-logic/settlement"
import { formatMoney, isCurrencyCode, type CurrencyCode } from "../../../../shared/utils/money"
import { errorText } from "../../../utils/errors"

type GroupBundle = {
  group: Awaited<ReturnType<typeof fetchGroup>>
  members: GroupMember[]
  expenses: GroupExpense[]
  settlements: Settlement[]
}

export default function GroupScreen() {
  const router = useRouter()
  const { groupId } = useLocalSearchParams<{ groupId: string }>()
  const { user } = useAuth()
  const online = useOnline()
  const [data, setData] = useState<GroupBundle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [fromCache, setFromCache] = useState(false)
  const [cacheAt, setCacheAt] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [pdfBusy, setPdfBusy] = useState<"preview" | "share" | null>(null)
  const [deletingGroup, setDeletingGroup] = useState(false)

  const load = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!groupId) return
      if (!options?.silent) setLoading(true)
      setError(null)
      try {
        const [group, members, expenses, settlements] = await Promise.all([
          fetchGroup(groupId),
          fetchGroupMembers(groupId),
          fetchGroupExpenses(groupId),
          fetchSettlements(groupId),
        ])
        const bundle: GroupBundle = { group, members, expenses, settlements }
        setData(bundle)
        setFromCache(false)
        setCacheAt(new Date().toISOString())
        void saveCache<GroupBundle>(`group:${groupId}`, bundle)
      } catch (caught) {
        const cached = await loadCache<GroupBundle>(`group:${groupId}`)
        if (cached) {
          setData(cached.data)
          setFromCache(true)
          setCacheAt(cached.savedAt)
          setError(null)
        } else {
          setError(errorText(caught, "Could not load the group."))
        }
      } finally {
        setLoading(false)
      }
    },
    [groupId]
  )

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load])
  )

  const engine = useMemo(() => {
    if (!data) return { balances: {} as Record<string, number>, transactions: [] as { from: string; to: string; amount: number }[] }
    try {
      const expenses = data.expenses.map((e) => {
        const shares: Record<string, number> = {}
        for (const p of e.participants) shares[p.userId] = p.amountOwed
        return { id: e.id, payers: [{ userId: e.paidBy, amount: e.amount }], shares }
      })
      const payments = data.settlements
        .filter((s) => s.status === "completed")
        .map((s) => ({ from: s.fromUser, to: s.toUser, amount: s.amount, status: "confirmed" as const }))
      return calculateSettlements(expenses, payments)
    } catch {
      return { balances: {} as Record<string, number>, transactions: [] as { from: string; to: string; amount: number }[] }
    }
  }, [data])

  const currency: CurrencyCode = data
    ? isCurrencyCode(data.expenses[0]?.currency)
      ? (data.expenses[0]?.currency as CurrencyCode)
      : "INR"
    : "INR"

  const totalBill = useMemo(
    () => (data ? data.expenses.reduce((sum, e) => sum + e.amount, 0) : 0),
    [data]
  )
  const pendingCount = useMemo(
    () => (data ? data.settlements.filter((s) => s.status === "pending").length : 0),
    [data]
  )

  function nameOf(userId: string): string {
    return data?.members.find((m) => m.userId === userId)?.fullName ?? "Member"
  }

  async function handleDeleteExpense(expense: GroupExpense) {
    Alert.alert("Delete expense?", `"${expense.title}" will be removed for everyone in the group.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteGroupExpense(expense.id)
            await load({ silent: true })
          } catch (caught) {
            Alert.alert("Could not delete expense", errorText(caught, "Try again."))
          }
        },
      },
    ])
  }

  function handleDeleteGroup() {
    if (!data || !groupId) return
    const groupName = data.group.name
    Alert.alert(
      "Delete group?",
      `"${groupName}" and all its expenses and settlements will be removed for everyone. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingGroup(true)
            try {
              await deleteGroup(groupId)
              await removeCache(`group:${groupId}`)
              if (user?.id) await removeCache(`groups:${user.id}`)
              router.replace("/(tabs)/split" as never)
            } catch (caught) {
              Alert.alert("Could not delete group", errorText(caught, "Try again."))
            } finally {
              setDeletingGroup(false)
            }
          },
        },
      ]
    )
  }

  async function handlePdf(kind: "preview" | "share") {
    if (!groupId) return
    setPdfBusy(kind)
    try {
      if (kind === "preview") await previewGroupPdf(groupId)
      else await shareGroupPdf(groupId)
    } catch (caught) {
      Alert.alert("Could not create the PDF", errorText(caught, "Please try again."))
    } finally {
      setPdfBusy(null)
    }
  }

  if (loading && !data) {
    return (
      <>
        <Stack.Screen options={{ title: "Group" }} />
        <Screen>
          <LoadingState label="Loading group…" />
        </Screen>
      </>
    )
  }

  if (error && !data) {
    return (
      <>
        <Stack.Screen options={{ title: "Group" }} />
        <Screen>
          <ErrorState message={error} onRetry={() => void load()} />
        </Screen>
      </>
    )
  }

  if (!data) {
    return (
      <>
        <Stack.Screen options={{ title: "Group" }} />
        <Screen>
          <EmptyState icon="account-group-outline" title="Group not found" />
        </Screen>
      </>
    )
  }

  const { group, members, expenses, settlements } = data
  const pendingSettlements = settlements.filter((s) => s.status === "pending")
  const isOwner = members.find((m) => m.userId === user?.id)?.role === "owner"

  return (
    <>
      <Stack.Screen options={{ title: group.name }} />
      <Screen
        refreshing={refreshing}
        onRefresh={async () => {
          setRefreshing(true)
          await load({ silent: true })
          setRefreshing(false)
        }}
      >
        {!online || fromCache ? <OfflineBanner fromCache={fromCache} cachedAt={cacheAt} /> : null}

        <View style={styles.heroCard}>
          <Text style={styles.groupName}>{group.name}</Text>
          <Text style={styles.groupDesc}>{group.description || group.purpose || "Shared expenses group."}</Text>
          <View style={styles.heroStats}>
            <View style={{ flex: 1 }}>
              <Text style={styles.statLabel}>Total bill</Text>
              <MoneyText amount={totalBill} currency={currency} size={22} />
            </View>
            <View style={styles.statBlock}>
              <Text style={styles.statLabel}>Members</Text>
              <Text style={styles.statValue}>{members.length}</Text>
            </View>
            <View style={styles.statBlock}>
              <Text style={styles.statLabel}>Expenses</Text>
              <Text style={styles.statValue}>{expenses.length}</Text>
            </View>
            <View style={styles.statBlock}>
              <Text style={styles.statLabel}>Pending</Text>
              <Text style={styles.statValue}>{pendingCount}</Text>
            </View>
          </View>
        </View>

        <View style={styles.actionRow}>
          <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
            icon="plus" style={styles.actionButton}
            onPress={() => router.push(`/split/${groupId}/expenses`)}>
            Add expense
          </Button>
          <Button mode="outlined" textColor={colors.text} icon="account-multiple-outline"
            style={[styles.actionButton, { borderColor: colors.border }]}
            onPress={() => router.push(`/split/${groupId}/members`)}>
            Members
          </Button>
        </View>
        <Button mode="outlined" textColor={colors.text} icon="handshake-outline"
          style={[styles.fullButton, { borderColor: colors.border }]}
          onPress={() => router.push(`/split/${groupId}/settle`)}>
          Settle up
        </Button>

        <SectionTitle title="Balances" />
        <View style={styles.card}>
          {members.map((member) => {
            const balance = engine.balances[member.userId] ?? 0
            return (
              <View key={member.id} style={styles.balanceRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {member.fullName}{member.userId === user?.id ? " (you)" : ""}
                  </Text>
                  <Text style={styles.memberRole}>{member.role}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <MoneyText amount={Math.abs(balance)} currency={currency} size={14}
                    tone={balance > 0 ? "income" : balance < 0 ? "expense" : "muted"} />
                  <Text style={styles.balanceHint}>
                    {balance > 0 ? "gets back" : balance < 0 ? "owes" : "settled"}
                  </Text>
                </View>
              </View>
            )
          })}
        </View>

        <SectionTitle title="Suggested payments" action="Settle up" onAction={() => router.push(`/split/${groupId}/settle`)} />
        <View style={styles.card}>
          {engine.transactions.length === 0 ? (
            <Text style={styles.hint}>All settled up. No one needs to pay anyone.</Text>
          ) : (
            engine.transactions.map((tx, index) => (
              <View key={`${tx.from}-${tx.to}-${index}`} style={styles.suggestRow}>
                <Text style={styles.suggestText} numberOfLines={1}>
                  <Text style={{ color: colors.danger }}>{nameOf(tx.from)}</Text> pays{" "}
                  <Text style={{ color: colors.primaryBright }}>{nameOf(tx.to)}</Text>
                </Text>
                <Pill label={formatMoney(tx.amount, currency)} tone="green" />
              </View>
            ))
          )}
        </View>

        <SectionTitle title="Expenses" />
        {expenses.length === 0 ? (
          <EmptyState
            icon="receipt-text-outline"
            title="No expenses yet"
            description="Add the first shared expense for this group."
            action={
              <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
                onPress={() => router.push(`/split/${groupId}/expenses`)}>
                Add expense
              </Button>
            }
          />
        ) : (
          <View style={styles.card}>
            {expenses.map((expense, index) => (
              <View key={expense.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.expenseRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.expenseTitle} numberOfLines={1}>{expense.title}</Text>
                    <Text style={styles.expenseSub} numberOfLines={2}>
                      Paid by {expense.paidByName} · {expense.expenseDate} · {expense.splitType}
                      {expense.description ? ` · ${expense.description}` : ""}
                    </Text>
                  </View>
                  <MoneyText amount={expense.amount} currency={isCurrencyCode(expense.currency) ? expense.currency : currency} size={13} />
                  <Pressable onPress={() => void handleDeleteExpense(expense)} hitSlop={8}
                    accessibilityLabel={`Delete ${expense.title}`} style={{ padding: 4 }}>
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.textFaint} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        <SectionTitle title="Pending settlements" />
        <View style={styles.card}>
          {pendingSettlements.length === 0 ? (
            <Text style={styles.hint}>No pending settlements. All confirmed payments are applied to balances.</Text>
          ) : (
            pendingSettlements.map((s) => (
              <View key={s.id} style={styles.suggestRow}>
                <Text style={styles.suggestText}>
                  {s.fromName} → {s.toName}
                </Text>
                <Pill label="pending" tone="amber" />
              </View>
            ))
          )}
        </View>

        <SectionTitle title="Settlement PDF" />
        <View style={styles.card}>
          <Text style={styles.hint}>
            The PDF uses the latest saved group data. Preview opens the print view; Share sends the file to WhatsApp, email or Files.
          </Text>
          <View style={styles.pdfRow}>
            <Button mode="outlined" textColor={colors.text} loading={pdfBusy === "preview"}
              disabled={pdfBusy !== null} style={[styles.actionButton, { borderColor: colors.border }]}
              onPress={() => void handlePdf("preview")}>
              Preview PDF
            </Button>
            <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
              loading={pdfBusy === "share"} disabled={pdfBusy !== null}
              style={styles.actionButton} onPress={() => void handlePdf("share")}>
              Share PDF
            </Button>
          </View>
        </View>

        {isOwner ? (
          <>
            <SectionTitle title="Danger zone" />
            <View style={styles.card}>
              <Text style={styles.hint}>
                Deleting this group removes its expenses and settlements for all members. This cannot be undone.
              </Text>
              <Button
                mode="outlined"
                textColor={colors.danger}
                icon="trash-can-outline"
                loading={deletingGroup}
                disabled={deletingGroup}
                style={[styles.fullButton, { borderColor: colors.danger, marginTop: 0 }]}
                onPress={handleDeleteGroup}
              >
                Delete group
              </Button>
            </View>
          </>
        ) : null}
      </Screen>
    </>
  )
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    padding: spacing.xl,
    gap: spacing.xs,
  },
  groupName: { color: colors.text, fontSize: 22, fontWeight: "800" },
  groupDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  heroStats: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md, marginTop: spacing.md },
  statLabel: { color: colors.textFaint, fontSize: 10, textTransform: "uppercase", fontWeight: "700" },
  statBlock: { alignItems: "flex-end" },
  statValue: { color: colors.text, fontSize: 18, fontWeight: "700" },
  actionRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  actionButton: { flex: 1, borderRadius: radius.md },
  fullButton: { borderRadius: radius.md, marginTop: spacing.md, borderColor: colors.border },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  balanceRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.xs },
  memberName: { color: colors.text, fontSize: 13, fontWeight: "600" },
  memberRole: { color: colors.textFaint, fontSize: 10, textTransform: "capitalize", marginTop: 2 },
  balanceHint: { color: colors.textFaint, fontSize: 10, marginTop: 2 },
  suggestRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, paddingVertical: 3 },
  suggestText: { color: colors.text, fontSize: 12, flex: 1 },
  expenseRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  expenseTitle: { color: colors.text, fontSize: 13, fontWeight: "600" },
  expenseSub: { color: colors.textFaint, fontSize: 10, marginTop: 2, lineHeight: 15 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  pdfRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.sm },
})
