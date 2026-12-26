import { useState } from "react"
import { Alert, StyleSheet, Text, View } from "react-native"
import { Button } from "react-native-paper"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { useNotifications } from "../hooks/use-notifications"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  Pill,
  Screen,
} from "../components/ui"
import { colors, radius, spacing } from "../constants/theme"
import { timeAgo } from "../utils/dates"
import { errorText } from "../utils/errors"

function typeLabel(type: string): string {
  if (type.startsWith("budget")) return "Budget"
  if (type.startsWith("settlement")) return "Settlement"
  if (type.startsWith("group")) return "Group"
  if (type === "expense_added") return "Shared expense"
  return "Spendly"
}

export default function NotificationsScreen() {
  const {
    notifications,
    loading,
    error,
    fromCache,
    unreadCount,
    markRead,
    markAllRead,
    remove,
    reload,
  } = useNotifications()
  const [refreshing, setRefreshing] = useState(false)

  async function runAction(action: () => Promise<void>, failure: string) {
    try {
      await action()
    } catch (caught) {
      Alert.alert(failure, errorText(caught, "Please try again."))
    }
  }

  async function onRefresh() {
    setRefreshing(true)
    await reload()
    setRefreshing(false)
  }

  if (loading && notifications.length === 0) {
    return (
      <Screen>
        <LoadingState label="Loading notifications…" />
      </Screen>
    )
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {fromCache ? <OfflineBanner fromCache cachedAt={null} /> : null}

      {notifications.length > 0 ? (
        <View style={styles.topRow}>
          <Text style={styles.count}>
            {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
          </Text>
          {unreadCount > 0 ? (
            <Button
              compact
              mode="outlined"
              textColor={colors.text}
              style={{ borderColor: colors.border, borderRadius: radius.md }}
              onPress={() => void runAction(markAllRead, "Could not mark all as read")}
            >
              Mark all read
            </Button>
          ) : null}
        </View>
      ) : null}

      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {notifications.length === 0 ? (
        <EmptyState
          icon="bell-outline"
          title="No notifications yet"
          description="Budget alerts, group activity and settlement updates show here."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {notifications.map((n) => (
            <View
              key={n.id}
              style={[styles.card, !n.readAt && styles.unreadCard]}
            >
              <View style={styles.cardHead}>
                <Pill label={typeLabel(n.type)} tone={n.type.startsWith("budget") ? "amber" : n.type.startsWith("settlement") ? "green" : "default"} />
                <Text style={styles.time}>{timeAgo(n.createdAt)}</Text>
              </View>
              <Text style={styles.title}>{n.title}</Text>
              {n.body ? <Text style={styles.body}>{n.body}</Text> : null}
              <View style={styles.actions}>
                {!n.readAt ? (
                  <Button
                    compact
                    mode="text"
                    textColor={colors.primaryBright}
                    onPress={() => void runAction(() => markRead(n.id), "Could not mark as read")}
                  >
                    Mark read
                  </Button>
                ) : null}
                <Button
                  compact
                  mode="text"
                  textColor={colors.textMuted}
                  icon={() => (
                    <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.textMuted} />
                  )}
                  onPress={() => void runAction(() => remove(n.id), "Could not delete notification")}
                >
                  Delete
                </Button>
              </View>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.privacy}>
        Push notifications show a generic message on the lock screen. Open Spendly to see the details.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  count: { color: colors.textMuted, fontSize: 13 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  unreadCard: { borderColor: "rgba(34,197,94,0.35)" },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  time: { color: colors.textFaint, fontSize: 11 },
  title: { color: colors.text, fontSize: 14, fontWeight: "700", marginTop: spacing.xs },
  body: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: "row", justifyContent: "flex-end", marginTop: spacing.xs },
  privacy: { color: colors.textFaint, fontSize: 11, lineHeight: 16, marginTop: spacing.xl, textAlign: "center" },
})
