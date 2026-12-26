import { useState } from "react"
import { Link, useLocalSearchParams, useRouter } from "expo-router"
import { StyleSheet, Text, View } from "react-native"
import { Button, HelperText, TextInput } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { AuthShell } from "../../components/auth-shell"
import { useAuth } from "../../services/auth-provider"
import { colors, radius } from "../../constants/theme"

const inputStyle = { backgroundColor: colors.card, borderRadius: radius.md }

export default function LoginScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ redirect?: string }>()
  const redirect = typeof params.redirect === "string" && params.redirect.startsWith("/")
    ? params.redirect
    : "/(tabs)"
  const { configured, problem, signIn, signInWithGoogle } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  async function handleSignIn() {
    setNotice(null)
    if (!email.trim() || !password) {
      setNotice("Enter your email and password.")
      return
    }
    setBusy(true)
    try {
      await signIn(email, password)
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace(redirect as never)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Sign in failed.")
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogle() {
    setNotice(null)
    setBusy(true)
    try {
      await signInWithGoogle()
      router.replace(redirect as never)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Google sign-in failed.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to open your dashboard, budgets and shared groups."
    >
      {!configured ? (
        <HelperText type="error" visible>
          {problem ?? "Supabase is not configured for this build."}
        </HelperText>
      ) : null}

      <TextInput
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        mode="outlined"
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={inputStyle}
      />
      <TextInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        mode="outlined"
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={inputStyle}
        onSubmitEditing={() => void handleSignIn()}
      />

      {notice ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      <Button
        mode="contained"
        onPress={() => void handleSignIn()}
        loading={busy}
        disabled={busy || !configured}
        buttonColor={colors.primary}
        textColor="#052E16"
        contentStyle={styles.buttonContent}
        style={styles.button}
      >
        Sign in
      </Button>

      <Button
        mode="outlined"
        onPress={() => void handleGoogle()}
        disabled={busy || !configured}
        textColor={colors.text}
        style={styles.outlineButton}
        contentStyle={styles.buttonContent}
      >
        Continue with Google
      </Button>

      <View style={styles.links}>
        <Link href="/forgot-password" style={styles.link}>
          Forgot password?
        </Link>
        <Link
          href={{ pathname: "/(auth)/register", params: { redirect } }}
          style={styles.link}
        >
          Create an account
        </Link>
      </View>
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  button: { borderRadius: radius.md, marginTop: 4 },
  outlineButton: {
    borderRadius: radius.md,
    borderColor: colors.border,
  },
  buttonContent: { height: 48 },
  notice: {
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.35)",
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: 12,
  },
  noticeText: { color: colors.warning, fontSize: 13, lineHeight: 19 },
  links: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  link: { color: colors.primaryBright, fontSize: 13, fontWeight: "600" },
})
