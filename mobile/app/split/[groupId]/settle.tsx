import { useCallback, useMemo, useState } from "react"
import { useFocusEffect, useLocalSearchParams } from "expo-router"
import { Alert, StyleSheet, Text, View } from "react-native"
import { Button } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { useAuth } from "../../../services/auth-provider"
import { isOnlineNow } from "../../../hooks/use-network"
import {
  fetchGroupMembers,
  fetchGroupExpenses,
  fetchSettlements,
  markSettlementPaid,
  confirmSettlement,
  rejectSettlement,
  disputeSettlement,
  cancelSettlement,
  type GroupExpense,
  type GroupMember,
  type Settlement,
} from "../../../services/split-service"
import { createNotification } from "../../../services/notification-service"
import { previewGroupPdf, shareGroupPdf } from "../../../services/pdf-service"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MoneyText,
  Pill,
  Screen,
  SectionTitle,
} from "../../../components/ui"
import { colors, radius, spacing } from "../../../constants/theme"
import { calculateSettlements } from "../../../../shared/business-logic/settlement"
import { formatMoney, isCurrencyCode, type CurrencyCode } from "../../../../shared/utils/money"
import { errorText } from "../../../utils/errors"

export default function SettleScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>()
  const { user } = useAuth()
  const [members, setMembers] = useState<GroupMember[]>([])
  const [expenses, setExpenses] = useState<GroupExpense[]>([])
  const [settlements, setSettlements] = useState<Settlement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [pdfBusy, setPdfBusy] = useState<"preview" | "share" | null>(null)

  const load = useCallback(async () => {
    if (!groupId) return
    setLoading(true)
    setError(null)
    try {
      const [m, e, s] = await Promise.all([
        fetchGroupMembers(groupId),
        fetchGroupExpenses(groupId),
        fetchSettlements(groupId),
      ])
      setMembers(m)
      setExpenses(e)
      setSettlements(s)
    } catch (caught) {
      setError(errorText(caught, "Could not load settlements."))
    } finally {
      setLoading(false)
    }
  }, [groupId])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load])
  )

  const currency: CurrencyCode = isCurrencyCode(expenses[0]?.currency)
    ? (expenses[0].currency as CurrencyCode)
    : "INR"

  const engine = useMemo(() => {
    try {
      const engineExpenses = expenses.map((e) => {
        const shares: Record<string, number> = {}
        for (const p of e.participants) shares[p.userId] = p.amountOwed
        return { id: e.id, payers: [{ userId: e.paidBy, amount: e.amount }], shares }
      })
      const payments = settlements
        .filter((s) => s.status === "completed")
        .map((s) => ({ from: s.fromUser, to: s.toUser, amount: s.amount, status: "confirmed" as const }))
      return calculateSettlements(engineExpenses, payments)
    } catch {
      return { balances: {} as Record<string, number>, transactions: [] as { from: string; to: string; amount: number }[] }
    }
  }, [expenses, settlements])

  const nameOf = (id: string) => members.find((m) => m.userId === id)?.fullName ?? "Member"
  const pending = settlements.filter((s) => s.status === "pending")
  const history = settlements.filter((s) => s.status !== "pending")

  async function guardOnline(): Promise<boolean> {
    if (await isOnlineNow()) return true
    Alert.alert("You are offline", "Connect to the internet to settle payments. Nothing was sent.")
    return false
  }

  async function handleMarkPaid(fromUser: string, toUser: string, amount: number) {
    if (!groupId || !user || busy) return
    if (!(await guardOnline())) return
    setBusy(`pay-${fromUser}-${toUser}`)
    try {
      const settlementId = await markSettlementPaid({
        groupId,
        fromUser,
        toUser,
        amount,
      })
      try {
        await createNotification({
          userId: toUser,
          type: "settlement_request",
          title: "Settlement request",
          body: "A group member marked a payment to you as paid. Open Spendly to confirm it.",
          data: { group_id: groupId, settlement_id: settlementId },
        })
      } catch (notifyError) {
        console.warn("[spendly] settlement notification failed", notifyError)
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      await load()
    } catch (caught) {
      Alert.alert("Could not mark as paid", errorText(caught, "Try again."))
    } finally {
      setBusy(null)
    }
  }

  async function handleConfirm(settlement: Settlement) {
    if (!groupId || busy) return
    if (!(await guardOnline())) return
    setBusy(`confirm-${settlement.id}`)
    try {
      await confirmSettlement(settlement.id, groupId)
      try {
        await createNotification({
          userId: settlement.fromUser,
          type: "settlement_confirmed",
          title: "Payment confirmed",
          body: "Your payment was confirmed by the receiver.",
          data: { group_id: groupId, settlement_id: settlement.id },
        })
      } catch (notifyError) {
        console.warn("[spendly] settlement notification failed", notifyError)
      }
      await load()
    } catch (caught) {
      Alert.alert("Could not confirm payment", errorText(caught, "Try again."))
    } finally {
      setBusy(null)
    }
  }

  async function handleRespond(settlement: Settlement, action: "reject" | "dispute" | "cancel") {
    if (!groupId || busy) return
    if (!(await guardOnline())) return
    setBusy(`${action}-${settlement.id}`)
    try {
      if (action === "reject") await rejectSettlement(settlement.id, groupId)
      else if (action === "dispute") await disputeSettlement(settlement.id, groupId)
      else await cancelSettlement(settlement.id, groupId)
      await load()
    } catch (caught) {
      Alert.alert("Could not update the payment", errorText(caught, "Try again."))
    } finally {
      setBusy(null)
    }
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

  if (loading && members.length === 0) {
    return (
      <Screen>
        <LoadingState label="Loading settlements…" />
      </Screen>
    )
  }
  if (error) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={() => void load()} />
      </Screen>
    )
  }

  return (
    <Screen>
      <SectionTitle title="Suggested payments" />
      {engine.transactions.length === 0 ? (
        <EmptyState
          icon="handshake-outline"
          title="All settled up"
          description="No one needs to pay anyone right now."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {engine.transactions.map((tx, index) => {
            const key = `${tx.from}-${tx.to}-${index}`
            return (
              <View key={key} style={styles.payCard}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.payNames} numberOfLines={2}>
                    <Text style={{ color: colors.danger }}>{nameOf(tx.from)}</Text> pays{" "}
                    <Text style={{ color: colors.primaryBright }}>{nameOf(tx.to)}</Text>
                  </Text>
                  <Text style={styles.hint}>
                    {tx.from === user?.id
                      ? "You can mark this payment as paid. The receiver confirms it."
                      : "The payer marks it paid; the receiver confirms."}
                  </Text>
                </View>
                <MoneyText amount={tx.amount} currency={currency} size={15} />
                <Button
                  compact
                  mode="contained"
                  buttonColor={colors.primary}
                  textColor="#052E16"
                  loading={busy === `pay-${tx.from}-${tx.to}`}
                  disabled={busy !== null}
                  style={{ borderRadius: radius.sm }}
                  onPress={() => void handleMarkPaid(tx.from, tx.to, tx.amount)}
                >
                  Mark paid
                </Button>
              </View>
            )
          })}
        </View>
      )}

      <SectionTitle title="Pending confirmation" />
      {pending.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.hint}>No payments are waiting for confirmation.</Text>
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {pending.map((s) => {
            const isReceiver = s.toUser === user?.id
            const isPayer = s.fromUser === user?.id
            return (
              <View key={s.id} style={styles.card}>
                <View style={styles.pendingHead}>
                  <Text style={styles.payNames} numberOfLines={2}>
                    {s.fromName} → {s.toName}
                  </Text>
                  <Pill label="pending" tone="amber" />
                </View>
                <MoneyText amount={s.amount} currency={currency} size={16} />
                <Text style={styles.hint}>
                  {isReceiver
                    ? "Confirm when you have received the money."
                    : isPayer
                      ? "Waiting for the receiver to confirm. You can cancel this request."
                      : "Waiting for the receiver to confirm."}
                </Text>
                {isReceiver ? (
                  <View style={styles.buttonRow}>
                    <Button compact mode="contained" buttonColor={colors.primary} textColor="#052E16"
                      loading={busy === `confirm-${s.id}`} disabled={busy !== null}
                      style={{ flex: 1, borderRadius: radius.sm }}
                      onPress={() => void handleConfirm(s)}>
                      Confirm
                    </Button>
                    <Button compact mode="outlined" textColor={colors.text}
                      style={{ flex: 1, borderColor: colors.border, borderRadius: radius.sm }}
                      disabled={busy !== null}
                      onPress={() => void handleRespond(s, "reject")}>
                      Reject
                    </Button>
                    <Button compact mode="outlined" textColor={colors.danger}
                      style={{ flex: 1, borderColor: "rgba(248,113,113,0.4)", borderRadius: radius.sm }}
                      disabled={busy !== null}
                      onPress={() => void handleRespond(s, "dispute")}>
                      Dispute
                    </Button>
                  </View>
                ) : isPayer ? (
                  <Button compact mode="outlined" textColor={colors.danger}
                    style={{ borderColor: "rgba(248,113,113,0.4)", borderRadius: radius.sm, alignSelf: "flex-start" }}
                    loading={busy === `cancel-${s.id}`} disabled={busy !== null}
                    onPress={() => void handleRespond(s, "cancel")}>
                    Cancel request
                  </Button>
                ) : null}
              </View>
            )
          })}
        </View>
      )}

      <SectionTitle title="Settlement history" />
      <View style={styles.card}>
        {history.length === 0 ? (
          <Text style={styles.hint}>No completed, rejected or disputed settlements yet.</Text>
        ) : (
          history.map((s) => (
            <View key={s.id} style={styles.historyRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.payNames} numberOfLines={1}>
                  {s.fromName} → {s.toName}
                </Text>
                <Text style={styles.hint}>
                  {new Date(s.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  {s.note ? ` · ${s.note}` : ""}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <MoneyText amount={s.amount} currency={currency} size={13} />
                <Pill
                  label={s.status}
                  tone={s.status === "completed" ? "green" : s.status === "pending" ? "amber" : "red"}
                />
              </View>
            </View>
          ))
        )}
      </View>

      <SectionTitle title="Balances" />
      <View style={styles.card}>
        {members.map((member) => {
          const balance = engine.balances[member.userId] ?? 0
          return (
            <View key={member.id} style={styles.historyRow}>
              <Text style={styles.payNames}>{member.fullName}{member.userId === user?.id ? " (you)" : ""}</Text>
              <View style={{ alignItems: "flex-end" }}>
                <MoneyText amount={Math.abs(balance)} currency={currency} size={13}
                  tone={balance > 0 ? "income" : balance < 0 ? "expense" : "muted"} />
                <Text style={styles.hint}>
                  {balance > 0 ? "gets back" : balance < 0 ? "owes" : "settled"}
                </Text>
              </View>
            </View>
          )
        })}
      </View>

      <SectionTitle title="Settlement PDF" />
      <View style={styles.card}>
        <Text style={styles.hint}>
          The PDF is built from the latest saved expenses and settlements. Share it on WhatsApp, email or Files.
        </Text>
        <View style={styles.buttonRow}>
          <Button mode="outlined" textColor={colors.text} loading={pdfBusy === "preview"}
            disabled={pdfBusy !== null} style={[styles.pdfButton, { borderColor: colors.border }]}
            onPress={() => void handlePdf("preview")}>
            Preview PDF
          </Button>
          <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
            loading={pdfBusy === "share"} disabled={pdfBusy !== null}
            style={styles.pdfButton} onPress={() => void handlePdf("share")}>
            Share PDF
          </Button>
        </View>
        <Text style={styles.hint}>
          One more check: {formatMoney(engine.transactions.reduce((sum, t) => sum + t.amount, 0), currency)} to settle in total.
        </Text>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  payCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  payNames: { color: colors.text, fontSize: 13, fontWeight: "600" },
  hint: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  pendingHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  buttonRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pdfButton: { flex: 1, borderRadius: radius.md },
})
