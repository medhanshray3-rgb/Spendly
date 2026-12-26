import { useEffect } from "react"
import { useRouter } from "expo-router"
import { ActivityIndicator, StyleSheet, Text, View } from "react-native"
import { colors, spacing } from "../constants/theme"

/** Handles the return from Google sign-in and goes to the app. */
export default function AuthCallbackScreen() {
  const router = useRouter()

  useEffect(() => {
    const timer = setTimeout(() => router.replace("/"), 600)
    return () => clearTimeout(timer)
  }, [router])

  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.primary} />
      <Text style={styles.text}>Finishing sign-in…</Text>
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
  },
  text: { color: colors.textMuted, fontSize: 13 },
})
