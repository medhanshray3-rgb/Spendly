import { useEffect, useState } from "react"
import { useLocalSearchParams, useRouter } from "expo-router"
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native"
import { useAuth } from "../services/auth-provider"
import { colors, radius, spacing } from "../constants/theme"

/**
 * Android deep link target for Google sign-in.
 * Supabase returns to com.spendly.app://login-callback?code=...
 * AuthProvider exchanges the code, then this screen opens the dashboard.
 */
export default function LoginCallbackScreen() {
  const router = useRouter()
  const { session } = useAuth()
  const params = useLocalSearchParams<{ error?: string; error_description?: string }>()
  const [timedOut, setTimedOut] = useState(false)

  const urlError = typeof params.error === "string" ? params.error : null
  const urlDescription =
    typeof params.error_description === "string" ? params.error_description.toLowerCase() : ""
  const errorMessage = urlError
    ? urlError === "access_denied" ||
      urlDescription.includes("cancel") ||
      urlDescription.includes("denied")
      ? "Google sign-in was cancelled."
      : "Google sign-in could not finish. Try again."
    : null

  useEffect(() => {
    if (session) router.replace("/(tabs)")
  }, [session, router])

  useEffect(() => {
    if (session || errorMessage) return
    const timer = setTimeout(() => setTimedOut(true), 10000)
    return () => clearTimeout(timer)
  }, [session, errorMessage])

  const failed =
    errorMessage ?? (timedOut && !session ? "Google sign-in could not finish. Try again." : null)

  return (
    <View style={styles.center}>
      {failed ? (
        <>
          <Text style={styles.title}>Sign-in did not finish</Text>
          <Text style={styles.message}>{failed}</Text>
          <Pressable
            onPress={() => router.replace("/(auth)/login")}
            style={styles.button}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Back to sign in</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.message}>Finishing sign-in…</Text>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: "700" },
  message: { color: colors.textMuted, fontSize: 13, textAlign: "center", lineHeight: 19 },
  button: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonText: { color: "#052E16", fontWeight: "700", fontSize: 14 },
})
