import { useMemo, useState } from "react"
import { useRouter } from "expo-router"
import { Alert, Pressable, StyleSheet, Text, View } from "react-native"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { Button } from "react-native-paper"
import { useAuth } from "../../services/auth-provider"
import { useFinance } from "../../services/finance-provider"
import { useNotifications } from "../../hooks/use-notifications"
import {
  Screen,
  SectionTitle,
} from "../../components/ui"
import { SyncStatusBar } from "../../components/sync-status"
import { colors, radius, spacing } from "../../constants/theme"
import { previewPersonalPdf, sharePersonalPdf } from "../../services/pdf-service"
import { errorText } from "../../utils/errors"

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"]

function MenuRow({
  icon,
  label,
  hint,
  badge,
  onPress,
}: {
  icon: IconName
  label: string
  hint?: string
  badge?: number
  onPress: () => void
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.75 }]}>
      <View style={styles.menuIcon}>
        <MaterialCommunityIcons name={icon} size={19} color={colors.primaryBright} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {hint ? <Text style={styles.menuHint}>{hint}</Text> : null}
      </View>
      {badge && badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      ) : null}
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textFaint} />
    </Pressable>
  )
}

export default function ProfileScreen() {
  const router = useRouter()
  const { profile, user, signOut, refreshProfile } = useAuth()
  const {
    transactions,
    preferences,
    reload,
    pendingCount,
    failedCount,
    conflictCount,
  } = useFinance()
  const { unreadCount } = useNotifications()
  const [pdfBusy, setPdfBusy] = useState<"preview" | "share" | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const displayName = useMemo(() => {
    const metaName =
      typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : ""
    return profile?.full_name?.trim() || metaName.trim() || user?.email?.split("@")[0] || "Spendly User"
  }, [profile, user])
  const email = profile?.email || user?.email || "No email"
  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()

  async function onRefresh() {
    setRefreshing(true)
    reload()
    await refreshProfile()
    await new Promise((resolve) => setTimeout(resolve, 500))
    setRefreshing(false)
  }

  async function handlePdf(kind: "preview" | "share") {
    if (!user) return
    setPdfBusy(kind)
    try {
      if (kind === "preview") await previewPersonalPdf(user.id, displayName)
      else await sharePersonalPdf(user.id, displayName)
    } catch (error) {
      Alert.alert("Could not create the PDF", errorText(error, "Please try again."))
    } finally {
      setPdfBusy(null)
    }
  }

  function handleSignOut() {
    Alert.alert("Sign out?", "You will need to sign in again to open Spendly.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut()
            router.replace("/(auth)/login")
          } catch (error) {
            Alert.alert("Sign out failed", errorText(error, "Please try again."))
          }
        },
      },
    ])
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <SyncStatusBar />

      <Text style={styles.title}>Profile</Text>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials || "S"}</Text>
        </View>
        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.email}>{email}</Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{transactions.length}</Text>
            <Text style={styles.statLabel}>Transactions</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{preferences.currency}</Text>
            <Text style={styles.statLabel}>Currency</Text>
          </View>
        </View>
      </View>

      <SectionTitle title="Reports" />
      <View style={styles.card}>
        <Text style={styles.reportHint}>
          Your monthly report uses the transactions saved on this device, so it also works offline.
        </Text>
        <View style={styles.reportRow}>
          <Button
            mode="outlined"
            textColor={colors.text}
            style={[styles.reportButton, { borderColor: colors.border }]}
            loading={pdfBusy === "preview"}
            disabled={pdfBusy !== null}
            onPress={() => void handlePdf("preview")}
          >
            Preview PDF
          </Button>
          <Button
            mode="contained"
            buttonColor={colors.primary}
            textColor="#052E16"
            style={styles.reportButton}
            loading={pdfBusy === "share"}
            disabled={pdfBusy !== null}
            onPress={() => void handlePdf("share")}
          >
            Share PDF
          </Button>
        </View>
      </View>

      <SectionTitle title="Account" />
      <View style={styles.card}>
        <MenuRow
          icon="bell-outline"
          label="Notifications"
          hint="Budget alerts, group activity and settlements"
          badge={unreadCount}
          onPress={() => router.push("/notifications")}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="chart-line"
          label="Analytics"
          hint="Spending trends and category breakdown"
          onPress={() => router.push("/analytics")}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="cloud-sync-outline"
          label="Sync & offline data"
          hint="Pending changes, conflicts and last sync"
          badge={pendingCount + failedCount + conflictCount}
          onPress={() => router.push("/sync")}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="cog-outline"
          label="Settings"
          hint="Profile, currency, alerts and push notifications"
          onPress={() => router.push("/settings")}
        />
      </View>

      <Button
        mode="outlined"
        textColor={colors.danger}
        style={[styles.signOut, { borderColor: "rgba(248,113,113,0.4)" }]}
        onPress={handleSignOut}
      >
        Sign out
      </Button>
    </Screen>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5, marginBottom: spacing.lg },
  profileCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: "center",
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(34,197,94,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.primaryBright, fontSize: 22, fontWeight: "800" },
  name: { color: colors.text, fontSize: 19, fontWeight: "700", marginTop: spacing.md },
  email: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  statsRow: { flexDirection: "row", alignItems: "center", marginTop: spacing.lg, gap: spacing.xl },
  stat: { alignItems: "center" },
  statValue: { color: colors.text, fontSize: 16, fontWeight: "700" },
  statLabel: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: colors.border },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  reportHint: { color: colors.textMuted, fontSize: 12, lineHeight: 18, paddingTop: spacing.md },
  reportRow: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.md },
  reportButton: { flex: 1, borderRadius: radius.md },
  menuRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { color: colors.text, fontSize: 14, fontWeight: "600" },
  menuHint: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  badgeText: { color: "#052E16", fontSize: 10, fontWeight: "800" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  signOut: { borderRadius: radius.md, borderColor: colors.border, marginTop: spacing.xl },
})
