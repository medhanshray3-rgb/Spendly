import { useState } from "react"
import { Alert, StyleSheet, Text, View } from "react-native"
import { Button } from "react-native-paper"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { useFinance, type ConflictChoice } from "../services/finance-provider"
import { EmptyState, ErrorState, Pill, Screen, SectionTitle } from "../components/ui"
import { colors, radius, spacing } from "../constants/theme"
import { formatMoney, type CurrencyCode } from "../../shared/utils/money"
import { SYNC_STATUS_LABEL } from "../services/offline/status"
import type { QueueItem } from "../services/offline/types"
import type { Transaction } from "../../shared/types/transactions"
import { errorText } from "../utils/errors"

function describeItem(item: QueueItem): string {
  if (item.entity === "transaction") {
    if (item.op === "create") return "New transaction"
    if (item.op === "update") return "Edited transaction"
    return "Deleted transaction"
  }
  if (item.entity === "daily_budget") {
    const payload = item.payload as { date?: string } | null
    return payload?.date ? `Daily limit · ${payload.date}` : "Daily limit"
  }
  if (item.entity === "monthly_budget") return "Monthly budget"
  if (item.entity === "category_budget") return "Category budget"
  return "Settings"
}

function formatTime(iso: string | null): string {
  if (!iso) return "not yet"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "not yet"
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function localCopyText(
  item: QueueItem,
  local: Transaction | undefined,
  currency: CurrencyCode
): string {
  if (item.op === "delete") {
    return "You deleted this transaction on this device."
  }
  if (local) {
    return `${local.title} · ${formatMoney(local.amount, currency)} · ${local.date}`
  }
  if (item.op === "create") {
    const payload = item.payload as { title?: string; amount?: number; date?: string } | null
    if (payload?.title) {
      return `${payload.title} · ${formatMoney(payload.amount ?? 0, currency)} · ${payload.date ?? ""}`
    }
    return "A new transaction saved on this device."
  }
  return "Your edited version is saved on this device."
}

function serverCopyText(item: QueueItem, currency: CurrencyCode): string {
  if (item.serverRow) {
    return `${item.serverRow.title} · ${formatMoney(item.serverRow.amount, currency)} · ${item.serverRow.date}`
  }
  return "This transaction was deleted on another device."
}

export default function SyncScreen() {
  const {
    online,
    syncing,
    syncStatus,
    transactions,
    preferences,
    queueItems,
    pendingCount,
    failedCount,
    conflictCount,
    lastSyncAt,
    error,
    syncNow,
    resolveConflict,
    retryChange,
    discardChange,
  } = useFinance()
  const [busyId, setBusyId] = useState<string | null>(null)
  const currency = preferences.currency

  const conflicts = queueItems.filter((item) => item.status === "conflict")
  const failed = queueItems.filter((item) => item.status === "failed")
  const pending = queueItems.filter((item) => item.status === "pending")

  async function run(
    itemId: string,
    action: () => Promise<void>,
    failureTitle: string
  ) {
    setBusyId(itemId)
    try {
      await action()
    } catch (caught) {
      Alert.alert(failureTitle, errorText(caught, "Please try again."))
    } finally {
      setBusyId(null)
    }
  }

  async function handleSyncNow() {
    setBusyId("sync-now")
    try {
      await syncNow()
    } catch (caught) {
      Alert.alert("Sync failed", errorText(caught, "Please try again."))
    } finally {
      setBusyId(null)
    }
  }

  function explainStatus(): string {
    if (syncStatus === "syncing") return "Sending saved changes to Spendly…"
    if (syncStatus === "failed") {
      return `${conflictCount} conflict${conflictCount === 1 ? "" : "s"} need a choice and ${failedCount} change${failedCount === 1 ? "" : "s"} failed. Pick a copy or try again.`
    }
    if (syncStatus === "pending") {
      return online
        ? `${pendingCount} change${pendingCount === 1 ? "" : "s"} wait to reach Spendly.`
        : `You are offline. ${pendingCount} change${pendingCount === 1 ? "" : "s"} stay safe on this device and sync when the connection returns.`
    }
    if (syncStatus === "offline") {
      return "You are offline. Saved data stays available. Changes save on this device and sync automatically when the connection returns."
    }
    return "All changes on this device match your Spendly account in Supabase."
  }

  function handleConflict(item: QueueItem, choice: ConflictChoice) {
    void run(
      item.id,
      () => resolveConflict(item.id, choice),
      "Could not resolve the conflict"
    )
  }

  return (
    <Screen>
      <View style={styles.statusCard}>
        <View style={styles.statusHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.statusLabel}>Sync status</Text>
            <Text style={styles.statusTitle}>{SYNC_STATUS_LABEL[syncStatus]}</Text>
          </View>
          <Pill
            label={online ? "Online" : "Offline"}
            tone={online ? "green" : "amber"}
          />
        </View>
        <Text style={styles.hint}>{explainStatus()}</Text>
        <Text style={styles.meta}>Last sync: {formatTime(lastSyncAt)}</Text>
        <Button
          mode="contained"
          buttonColor={colors.primary}
          textColor="#052E16"
          loading={busyId === "sync-now" || syncing}
          disabled={busyId !== null || syncing}
          style={{ borderRadius: radius.md, marginTop: spacing.sm }}
          onPress={() => void handleSyncNow()}
        >
          Sync now
        </Button>
      </View>

      {error ? (
        <View style={{ marginTop: spacing.md }}>
          <ErrorState message={error} onRetry={() => void handleSyncNow()} />
        </View>
      ) : null}

      {conflicts.length > 0 ? (
        <>
          <SectionTitle title={`Conflicts (${conflicts.length})`} />
          {conflicts.map((item) => {
            const local = transactions.find((t) => t.id === item.entityId)
            const busy = busyId === item.id
            return (
              <View key={item.id} style={[styles.card, styles.conflictCard]}>
                <View style={styles.cardHead}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={18}
                    color={colors.danger}
                  />
                  <Text style={styles.cardTitle}>{describeItem(item)}</Text>
                </View>
                <Text style={styles.hint}>
                  {item.lastError ??
                    "This transaction changed on another device. Choose which copy to keep."}
                </Text>
                <View style={styles.copyBox}>
                  <Text style={styles.copyLabel}>Your copy on this device</Text>
                  <Text style={styles.copyValue}>
                    {localCopyText(item, local, currency)}
                  </Text>
                </View>
                <View style={styles.copyBox}>
                  <Text style={styles.copyLabel}>Copy in Spendly</Text>
                  <Text style={styles.copyValue}>
                    {serverCopyText(item, currency)}
                  </Text>
                </View>
                <View style={styles.actionRow}>
                  <Button
                    mode="outlined"
                    textColor={colors.text}
                    style={[styles.actionButton, { borderColor: colors.border }]}
                    disabled={busyId !== null}
                    loading={busy}
                    onPress={() => handleConflict(item, "server")}
                  >
                    Use server copy
                  </Button>
                  <Button
                    mode="contained"
                    buttonColor={colors.primary}
                    textColor="#052E16"
                    style={styles.actionButton}
                    disabled={busyId !== null}
                    onPress={() => handleConflict(item, "local")}
                  >
                    Keep mine
                  </Button>
                </View>
              </View>
            )
          })}
        </>
      ) : null}

      {failed.length > 0 ? (
        <>
          <SectionTitle title={`Failed changes (${failed.length})`} />
          {failed.map((item) => {
            const busy = busyId === item.id
            return (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHead}>
                  <MaterialCommunityIcons
                    name="cloud-alert-outline"
                    size={18}
                    color={colors.danger}
                  />
                  <Text style={styles.cardTitle}>{describeItem(item)}</Text>
                </View>
                <Text style={styles.errorText}>
                  {item.lastError ?? "Spendly could not save this change."}
                </Text>
                <View style={styles.actionRow}>
                  <Button
                    mode="outlined"
                    textColor={colors.danger}
                    style={[styles.actionButton, { borderColor: "rgba(248,113,113,0.4)" }]}
                    disabled={busyId !== null}
                    onPress={() =>
                      void run(
                        item.id,
                        () => discardChange(item.id),
                        "Could not discard the change"
                      )
                    }
                  >
                    Discard
                  </Button>
                  <Button
                    mode="contained"
                    buttonColor={colors.primary}
                    textColor="#052E16"
                    style={styles.actionButton}
                    disabled={busyId !== null || !online}
                    loading={busy}
                    onPress={() =>
                      void run(
                        item.id,
                        () => retryChange(item.id),
                        "Could not retry the change"
                      )
                    }
                  >
                    Try again
                  </Button>
                </View>
                {!online ? (
                  <Text style={styles.hint}>
                    It will be tried again automatically when you are online.
                  </Text>
                ) : null}
              </View>
            )
          })}
        </>
      ) : null}

      {pending.length > 0 ? (
        <>
          <SectionTitle title={`Waiting to sync (${pending.length})`} />
          {pending.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHead}>
                <MaterialCommunityIcons
                  name="cloud-upload-outline"
                  size={18}
                  color={colors.warning}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{describeItem(item)}</Text>
                  <Text style={styles.hint}>
                    {online
                      ? "Saved on this device. Waiting to reach Spendly."
                      : "Saved on this device. It syncs when the connection returns."}
                  </Text>
                </View>
                <Button
                  compact
                  mode="text"
                  textColor={colors.textMuted}
                  disabled={busyId !== null}
                  onPress={() =>
                    void run(
                      item.id,
                      () => discardChange(item.id),
                      "Could not discard the change"
                    )
                  }
                >
                  Discard
                </Button>
              </View>
            </View>
          ))}
        </>
      ) : null}

      {queueItems.length === 0 ? (
        <View style={{ marginTop: spacing.xl }}>
          <EmptyState
            icon="cloud-check-outline"
            title="Everything is synced"
            description="Transactions, budgets and settings on this device match your Spendly account."
          />
        </View>
      ) : null}

      <Text style={styles.footer}>
        Spendly keeps your finance records in a private SQLite database on this
        device. Changes made offline are queued here and sent in order when you
        reconnect. New records use a device-made ID, so a retry never makes a
        duplicate.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  statusCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  statusHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  statusLabel: {
    color: colors.textFaint,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  statusTitle: { color: colors.text, fontSize: 20, fontWeight: "800", marginTop: 2 },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  meta: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  conflictCard: { borderColor: "rgba(248,113,113,0.4)" },
  cardHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: "700", flex: 1 },
  errorText: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  copyBox: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 3,
  },
  copyLabel: { color: colors.textFaint, fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  copyValue: { color: colors.text, fontSize: 12, lineHeight: 18 },
  actionRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xs },
  actionButton: { flex: 1, borderRadius: radius.md },
  footer: {
    color: colors.textFaint,
    fontSize: 11,
    lineHeight: 16,
    marginTop: spacing.xl,
  },
})
