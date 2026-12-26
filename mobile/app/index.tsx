import { Redirect } from "expo-router"
import { ActivityIndicator, StyleSheet, Text, View } from "react-native"
import { useAuth } from "../services/auth-provider"
import { colors, radius, spacing } from "../constants/theme"

export default function Index() {
  const { configured, problem, loading, session } = useAuth()

  if (loading) {
    return (
      <View style={styles.center} accessibilityRole="progressbar">
        <View style={styles.mark}>
          <Text style={styles.markText}>S</Text>
        </View>
        <Text style={styles.brand}>Spendly</Text>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} />
        <Text style={styles.muted}>Checking your session…</Text>
      </View>
    )
  }

  if (!configured) {
    return (
      <View style={styles.center}>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Spendly is not connected</Text>
          <Text style={styles.errorText}>
            {problem ?? "Supabase is not configured for this build."}
          </Text>
        </View>
      </View>
    )
  }

  return <Redirect href={session ? "/(tabs)" : "/(auth)/login"} />
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: { color: "#052E16", fontSize: 28, fontWeight: "800" },
  brand: { color: colors.text, fontSize: 22, fontWeight: "800", marginTop: spacing.md },
  muted: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm },
  errorCard: {
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.35)",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.xl,
    maxWidth: 420,
  },
  errorTitle: { color: colors.text, fontSize: 17, fontWeight: "700", marginBottom: spacing.sm },
  errorText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
})
