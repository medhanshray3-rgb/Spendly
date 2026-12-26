import { createContext, useContext, type ReactNode } from "react"
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { colors, radius, spacing } from "../constants/theme"
import { formatMoney, type CurrencyCode } from "../../shared/utils/money"

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"]

/** Total height of the bottom tab bar, including the system navigation inset. */
export const TabBarHeightContext = createContext(0)

export function Screen({
  children,
  scroll = true,
  refreshing = false,
  onRefresh,
  padded = true,
  style,
}: {
  children: ReactNode
  scroll?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  padded?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const insets = useSafeAreaInsets()
  const tabBarHeight = useContext(TabBarHeightContext)
  // Tab screens sit above the tab bar. Other screens pad for the system bar.
  const bottomPadding =
    tabBarHeight > 0
      ? Math.max(120, tabBarHeight + spacing.xl)
      : 120 + Math.max(insets.bottom, 0)
  const contentStyle = [
    padded && {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: bottomPadding,
    },
    style,
  ]
  if (!scroll) {
    return (
      <SafeAreaView edges={["top", "left", "right"]} style={styles.flex}>
        <View style={[styles.flex, contentStyle]}>{children}</View>
      </SafeAreaView>
    )
  }
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 72 : 0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={contentStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

export function Card({
  children,
  onPress,
  style,
}: {
  children: ReactNode
  onPress?: () => void
  style?: StyleProp<ViewStyle>
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.85 }]}
      >
        {children}
      </Pressable>
    )
  }
  return <View style={[styles.card, style]}>{children}</View>
}

export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string
  action?: string
  onAction?: () => void
}) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

export function Pill({ label, tone = "default" }: { label: string; tone?: "default" | "green" | "red" | "amber" }) {
  const bg =
    tone === "green"
      ? colors.primarySoft
      : tone === "red"
        ? colors.dangerSoft
        : tone === "amber"
          ? colors.warningSoft
          : colors.surfaceElevated
  const fg =
    tone === "green"
      ? colors.primaryBright
      : tone === "red"
        ? colors.danger
        : tone === "amber"
          ? colors.warning
          : colors.textMuted
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  )
}

export function MoneyText({
  amount,
  currency,
  tone = "default",
  size = 15,
}: {
  amount: number
  currency?: CurrencyCode
  tone?: "default" | "income" | "expense" | "muted"
  size?: number
}) {
  const color =
    tone === "income"
      ? colors.primaryBright
      : tone === "expense"
        ? colors.danger
        : tone === "muted"
          ? colors.textMuted
          : colors.text
  return (
    <Text style={{ color, fontSize: size, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
      {formatMoney(amount, currency)}
    </Text>
  )
}

export function ProgressBar({
  percent,
  tone = "green",
}: {
  percent: number
  tone?: "green" | "amber" | "red"
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))
  const fill = tone === "red" ? colors.danger : tone === "amber" ? colors.warning : colors.primary
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${clamped}%`, backgroundColor: fill }]} />
    </View>
  )
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.centerBox} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.primary} />
      <Text style={styles.mutedText}>{label}</Text>
    </View>
  )
}

export function EmptyState({
  icon = "inbox-outline",
  title,
  description,
  action,
}: {
  icon?: IconName
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIcon}>
        <MaterialCommunityIcons name={icon} size={24} color={colors.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Text style={styles.emptyDesc}>{description}</Text> : null}
      {action ? <View style={{ marginTop: spacing.lg }}>{action}</View> : null}
    </View>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.errorBox} accessibilityRole="alert">
      <MaterialCommunityIcons name="alert-circle-outline" size={22} color={colors.danger} />
      <Text style={styles.errorTitle}>Something needs attention</Text>
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.retryButton}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

export function OfflineBanner({ fromCache, cachedAt }: { fromCache?: boolean; cachedAt?: string | null }) {
  const when = cachedAt
    ? new Date(cachedAt).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null
  return (
    <View style={styles.offlineBanner}>
      <MaterialCommunityIcons name="wifi-off" size={16} color={colors.warning} />
      <Text style={styles.offlineText}>
        {fromCache
          ? `Offline. Showing saved data${when ? ` from ${when}` : ""}. Changes need a connection.`
          : "You are offline. Saved data is shown. Changes need a connection."}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  sectionAction: { color: colors.primaryBright, fontSize: 13, fontWeight: "600" },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
  pillText: { fontSize: 11, fontWeight: "700" },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: radius.pill },
  centerBox: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xxl * 2,
  },
  mutedText: { color: colors.textMuted, fontSize: 13 },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "700", textAlign: "center" },
  emptyDesc: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: "center",
    marginTop: spacing.xs,
    lineHeight: 19,
  },
  errorBox: {
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.35)",
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  errorTitle: { color: colors.text, fontSize: 15, fontWeight: "700", marginTop: spacing.xs },
  errorText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  retryButton: {
    marginTop: spacing.sm,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  retryText: { color: colors.text, fontSize: 13, fontWeight: "600" },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.35)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  offlineText: { color: colors.warning, fontSize: 12, flex: 1, lineHeight: 17 },
})
