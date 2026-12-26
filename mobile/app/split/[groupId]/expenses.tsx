import { useCallback, useEffect, useState } from "react"
import { useLocalSearchParams, useRouter } from "expo-router"
import { ScrollView, StyleSheet, Text, View } from "react-native"
import { Button, TextInput } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { useAuth } from "../../../services/auth-provider"
import {
  fetchGroupMembers,
  fetchGroupExpenses,
  addGroupExpense,
  type GroupMember,
} from "../../../services/split-service"
import { notifyGroupMembers } from "../../../services/notification-service"
import { BUILT_IN_CATEGORY_IDS } from "../../../services/mappers"
import { useOnline } from "../../../hooks/use-network"
import {
  ErrorState,
  LoadingState,
  Screen,
} from "../../../components/ui"
import { colors, radius, spacing } from "../../../constants/theme"
import {
  splitEqually,
  splitByPercentage,
  splitByShares,
} from "../../../../shared/business-logic/settlement"
import {
  formatMoney,
  getActiveCurrency,
  isCurrencyCode,
  parseAmountToMinor,
  type CurrencyCode,
} from "../../../../shared/utils/money"
import {
  TRANSACTION_CATEGORIES,
  todayISO,
  type TransactionCategory,
} from "../../../../shared/types/transactions"
import { errorText } from "../../../utils/errors"

type SplitType = "equal" | "exact" | "percentage" | "shares"

const SPLIT_TYPES: { value: SplitType; label: string }[] = [
  { value: "equal", label: "Equal" },
  { value: "exact", label: "Exact" },
  { value: "percentage", label: "Percent" },
  { value: "shares", label: "Shares" },
]

export default function AddExpenseScreen() {
  const router = useRouter()
  const { groupId } = useLocalSearchParams<{ groupId: string }>()
  const { user } = useAuth()
  const online = useOnline()

  const [members, setMembers] = useState<GroupMember[]>([])
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    const active = getActiveCurrency()
    return isCurrencyCode(active) ? active : "INR"
  })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [paidBy, setPaidBy] = useState("")
  const [date, setDate] = useState(todayISO())
  const [category, setCategory] = useState<TransactionCategory>("Other")
  const [splitType, setSplitType] = useState<SplitType>("equal")
  const [selected, setSelected] = useState<string[]>([])
  const [exact, setExact] = useState<Record<string, string>>({})
  const [percent, setPercent] = useState<Record<string, string>>({})
  const [shares, setShares] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!groupId) return
    setLoading(true)
    setLoadError(null)
    try {
      const [m, expenses] = await Promise.all([
        fetchGroupMembers(groupId),
        fetchGroupExpenses(groupId),
      ])
      setMembers(m)
      if (isCurrencyCode(expenses[0]?.currency)) setCurrency(expenses[0].currency as CurrencyCode)
      const me = m.find((member) => member.userId === user?.id)
      setPaidBy((prev) => prev || me?.userId || m[0]?.userId || "")
      setSelected((prev) => (prev.length > 0 ? prev : m.map((member) => member.userId)))
    } catch (caught) {
      setLoadError(errorText(caught, "Could not load the group members."))
    } finally {
      setLoading(false)
    }
  }, [groupId, user?.id])

  useEffect(() => {
    void load()
  }, [load])

  function toggleParticipant(userId: string) {
    setSelected((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    )
  }

  function parseDecimal(value: string): number | null {
    const text = value.trim()
    if (text === "") return 0
    if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
    const n = Number(text)
    return Number.isFinite(n) && n >= 0 ? n : null
  }

  async function handleAdd() {
    setError(null)
    if (!groupId || !user) return
    if (!online) {
      setError("You are offline. Connect to the internet to add a shared expense.")
      return
    }
    if (!title.trim()) {
      setError("Title is required.")
      return
    }
    if (title.trim().length > 120) {
      setError("Title must be 120 characters or fewer.")
      return
    }
    if (description.trim().length > 240) {
      setError("Description must be 240 characters or fewer.")
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Enter the date as YYYY-MM-DD.")
      return
    }
    const minor = parseAmountToMinor(amount)
    if (minor === null) {
      setError("Enter a valid amount greater than zero.")
      return
    }
    if (selected.length === 0) {
      setError("Select at least one person to split with.")
      return
    }
    if (!paidBy) {
      setError("Choose who paid the bill.")
      return
    }

    let participants: { userId: string; amountOwed: number; shareUnits: number | null }[] = []
    try {
      if (splitType === "equal") {
        const result = splitEqually(minor, selected)
        participants = selected.map((userId) => ({
          userId,
          amountOwed: result[userId] ?? 0,
          shareUnits: null,
        }))
      } else if (splitType === "exact") {
        let total = 0
        const rows = selected.map((userId) => {
          const value = parseDecimal(exact[userId] ?? "")
          if (value === null) throw new Error("Custom amounts cannot be negative or invalid.")
          const owed = Math.round(value * 100)
          total += owed
          return { userId, amountOwed: owed, shareUnits: null }
        })
        if (total !== minor) {
          throw new Error(`Custom amounts must equal ${formatMoney(minor, currency)}.`)
        }
        participants = rows
      } else if (splitType === "percentage") {
        const map: Record<string, number> = {}
        let sum = 0
        for (const userId of selected) {
          const value = parseDecimal(percent[userId] ?? "")
          if (value === null) throw new Error("Percentages cannot be negative or invalid.")
          map[userId] = value
          sum += value
        }
        if (Math.abs(sum - 100) > 0.001) throw new Error("Percentages must add up to 100%.")
        const result = splitByPercentage(minor, map)
        participants = selected.map((userId) => ({
          userId,
          amountOwed: result[userId] ?? 0,
          shareUnits: map[userId],
        }))
      } else {
        const map: Record<string, number> = {}
        for (const userId of selected) {
          const value = parseDecimal(shares[userId] ?? "")
          if (value === null) throw new Error("Shares cannot be negative or invalid.")
          map[userId] = value
        }
        const result = splitByShares(minor, map)
        participants = selected.map((userId) => ({
          userId,
          amountOwed: result[userId] ?? 0,
          shareUnits: map[userId],
        }))
      }
    } catch (caught) {
      setError(errorText(caught, "Check the split amounts."))
      return
    }

    setSaving(true)
    try {
      await addGroupExpense({
        groupId,
        title: title.trim(),
        description: description.trim(),
        amount: minor,
        currency,
        paidBy,
        splitType,
        expenseDate: date,
        categoryId: BUILT_IN_CATEGORY_IDS[category],
        participants,
      })
      try {
        await notifyGroupMembers({
          groupId,
          type: "expense_added",
          title: "New shared expense",
          body: `${title.trim()} was added to the group.`,
          data: { group_id: groupId },
          fallbackMemberIds: members
            .filter((member) => member.userId !== user.id)
            .map((member) => member.userId),
        })
      } catch (notifyError) {
        console.warn("[spendly] expense notification failed", notifyError)
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.back()
    } catch (caught) {
      setError(errorText(caught, "Could not add the expense."))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Screen>
        <LoadingState label="Loading group members…" />
      </Screen>
    )
  }
  if (loadError) {
    return (
      <Screen>
        <ErrorState message={loadError} onRetry={() => void load()} />
      </Screen>
    )
  }

  const selectedMembers = members.filter((m) => selected.includes(m.userId))

  return (
    <Screen>
      <TextInput label="Title" value={title} onChangeText={setTitle} mode="outlined"
        outlineColor={colors.border} activeOutlineColor={colors.primary}
        textColor={colors.text} style={styles.input} maxLength={120} />
      <TextInput label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad"
        mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.primary}
        textColor={colors.text} style={styles.input} placeholder="0.00" placeholderTextColor={colors.textFaint} />
      <TextInput label="Description (optional)" value={description} onChangeText={setDescription}
        mode="outlined" multiline outlineColor={colors.border}
        activeOutlineColor={colors.primary} textColor={colors.text} style={styles.input} maxLength={240} />

      <Text style={styles.fieldLabel}>Paid by</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {members.map((member) => (
          <Button key={member.userId} compact
            mode={paidBy === member.userId ? "contained" : "outlined"}
            buttonColor={paidBy === member.userId ? colors.primary : undefined}
            textColor={paidBy === member.userId ? "#052E16" : colors.text}
            style={{ borderColor: colors.border, borderRadius: radius.pill }}
            onPress={() => setPaidBy(member.userId)}>
            {member.fullName}
          </Button>
        ))}
      </ScrollView>

      <Text style={styles.fieldLabel}>Date (YYYY-MM-DD)</Text>
      <View style={styles.inlineRow}>
        <TextInput value={date} onChangeText={setDate} mode="outlined" autoCapitalize="none"
          outlineColor={colors.border} activeOutlineColor={colors.primary}
          textColor={colors.text} style={[styles.input, { flex: 1, marginBottom: 0 }]} />
        <Button mode="outlined" textColor={colors.text}
          style={{ borderColor: colors.border, borderRadius: radius.md }}
          onPress={() => setDate(todayISO())}>
          Today
        </Button>
      </View>

      <Text style={styles.fieldLabel}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {TRANSACTION_CATEGORIES.map((cat) => (
          <Button key={cat} compact
            mode={category === cat ? "contained" : "outlined"}
            buttonColor={category === cat ? colors.primary : undefined}
            textColor={category === cat ? "#052E16" : colors.text}
            style={{ borderColor: colors.border, borderRadius: radius.pill }}
            onPress={() => setCategory(cat)}>
            {cat}
          </Button>
        ))}
      </ScrollView>

      <Text style={styles.fieldLabel}>Split method</Text>
      <View style={styles.segmentRow}>
        {SPLIT_TYPES.map((item) => (
          <Button key={item.value} compact
            mode={splitType === item.value ? "contained" : "outlined"}
            buttonColor={splitType === item.value ? colors.primary : undefined}
            textColor={splitType === item.value ? "#052E16" : colors.text}
            style={{ flex: 1, borderColor: colors.border, borderRadius: radius.md }}
            onPress={() => setSplitType(item.value)}>
            {item.label}
          </Button>
        ))}
      </View>

      <Text style={styles.fieldLabel}>Split among</Text>
      <View style={styles.memberList}>
        {members.map((member) => {
          const active = selected.includes(member.userId)
          return (
            <Button key={member.userId} compact
              mode={active ? "contained" : "outlined"}
              buttonColor={active ? colors.primarySoft : undefined}
              textColor={active ? colors.primaryBright : colors.textMuted}
              style={{ borderColor: active ? colors.primary : colors.border, borderRadius: radius.md }}
              onPress={() => toggleParticipant(member.userId)}>
              {active ? "✓ " : ""}{member.fullName}
            </Button>
          )
        })}
      </View>

      {splitType !== "equal" && selectedMembers.length > 0 ? (
        <View style={styles.perPerson}>
          <Text style={styles.fieldLabel}>
            {splitType === "exact" ? `Amount per person (${currency})` : splitType === "percentage" ? "Percentage per person" : "Shares per person"}
          </Text>
          {selectedMembers.map((member) => (
            <View key={member.userId} style={styles.personRow}>
              <Text style={styles.personName} numberOfLines={1}>{member.fullName}</Text>
              <TextInput
                value={
                  splitType === "exact"
                    ? exact[member.userId] ?? ""
                    : splitType === "percentage"
                      ? percent[member.userId] ?? ""
                      : shares[member.userId] ?? ""
                }
                onChangeText={(text) => {
                  if (splitType === "exact") setExact((prev) => ({ ...prev, [member.userId]: text }))
                  else if (splitType === "percentage") setPercent((prev) => ({ ...prev, [member.userId]: text }))
                  else setShares((prev) => ({ ...prev, [member.userId]: text }))
                }}
                keyboardType="decimal-pad"
                mode="outlined"
                dense
                outlineColor={colors.border}
                activeOutlineColor={colors.primary}
                textColor={colors.text}
                style={{ flex: 1, backgroundColor: colors.card, borderRadius: radius.sm }}
              />
              {splitType === "percentage" ? <Text style={styles.personSuffix}>%</Text> : null}
            </View>
          ))}
        </View>
      ) : null}

      {!online ? (
        <Text style={styles.offlineNote}>You are offline. Adding a shared expense needs a connection.</Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
        loading={saving} disabled={saving} contentStyle={{ height: 48 }}
        style={{ borderRadius: radius.md, marginTop: spacing.md }}
        onPress={() => void handleAdd()}>
        Add expense
      </Button>
      <Text style={styles.hint}>
        Splits use the same integer minor-unit engine as the web app. The server checks that all shares add up to the bill.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  input: { backgroundColor: colors.card, borderRadius: radius.md, marginBottom: spacing.md },
  fieldLabel: { color: colors.text, fontSize: 13, fontWeight: "600", marginBottom: spacing.sm, marginTop: spacing.sm },
  chips: { gap: spacing.sm, paddingBottom: spacing.md },
  inlineRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  segmentRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  memberList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  perPerson: { marginTop: spacing.lg, gap: spacing.sm },
  personRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  personName: { color: colors.textMuted, fontSize: 12, width: 110 },
  personSuffix: { color: colors.textMuted, fontSize: 12, width: 16 },
  offlineNote: { color: colors.warning, fontSize: 12, marginTop: spacing.lg },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19, marginTop: spacing.md },
  hint: { color: colors.textFaint, fontSize: 11, lineHeight: 16, marginTop: spacing.lg },
})
