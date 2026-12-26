import { Pressable, StyleSheet, Text, View } from "react-native"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import { useFinance } from "../services/finance-provider"
import { colors, radius, spacing } from "../constants/theme"

type Tone = "green" | "amber" | "red" | "blue"

const TONE_COLOR: Record<Tone, string> = {
  green: colors.primaryBright,
  amber: colors.warning,
  red: colors.danger,
  blue: colors.info,
}

/**
 * Online / offline / syncing status bar shown at the top of finance screens.
 * Tap it to open the sync centre with pending changes and conflicts.
 */
export function SyncStatusBar() {
  const router = useRouter()
  const {
    online,
    syncing,
    syncStatus,
    pendingCount,
    failedCount,
    conflictCount,
  } = useFinance()

  let tone: Tone = "green"
  let icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"] =
    "cloud-check-outline"
  let label = "Online · all changes saved"

  if (syncing) {
    tone = "blue"
    icon = "sync"
    label = "Syncing changes…"
  } else if (syncStatus === "failed") {
    tone = "red"
    icon = "alert-circle-outline"
    if (conflictCount > 0) {
      label = `${conflictCount} sync conflict${conflictCount === 1 ? "" : "s"} need${conflictCount === 1 ? "s" : ""} your choice`
    } else if (failedCount > 0) {
      label = `${failedCount} change${failedCount === 1 ? "" : "s"} could not sync`
    } else {
      label = "Sync needs attention"
    }
  } else if (syncStatus === "pending") {
    tone = "amber"
    icon = "cloud-upload-outline"
    label = online
      ? `${pendingCount} change${pendingCount === 1 ? "" : "s"} waiting to sync`
      : `Offline · ${pendingCount} change${pendingCount === 1 ? "" : "s"} saved on this device`
  } else if (syncStatus === "offline") {
    tone = "amber"
    icon = "wifi-off"
    label = "Offline · showing data saved on this device"
  }

  const toneColor = TONE_COLOR[tone]

  return (
    <Pressable
      onPress={() => router.push("/sync")}
      style={[styles.bar, { borderColor: `${toneColor}55` }]}
      accessibilityRole="button"
      accessibilityLabel={`Sync status: ${label}. Open sync centre.`}
    >
      <MaterialCommunityIcons name={icon} size={16} color={toneColor} />
      <Text style={[styles.text, { color: toneColor }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.right}>
        <MaterialCommunityIcons
          name="chevron-right"
          size={16}
          color={colors.textFaint}
        />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    marginBottom: spacing.md,
  },
  text: { flex: 1, fontSize: 12, fontWeight: "600", lineHeight: 16 },
  right: { flexDirection: "row", alignItems: "center" },
})
