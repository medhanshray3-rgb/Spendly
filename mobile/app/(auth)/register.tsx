import { useState } from "react"
import { Link, useLocalSearchParams, useRouter } from "expo-router"
import { StyleSheet, Text, View } from "react-native"
import { Button, TextInput } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { AuthShell } from "../../components/auth-shell"
import { useAuth } from "../../services/auth-provider"
import { colors, radius } from "../../constants/theme"

const inputStyle = { backgroundColor: colors.card, borderRadius: radius.md }

export default function RegisterScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ redirect?: string }>()
  const redirect = typeof params.redirect === "string" && params.redirect.startsWith("/")
    ? params.redirect
    : "/(tabs)"
  const { configured, problem, signUp, signInWithGoogle } = useAuth()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; tone: "error" | "info" } | null>(null)

  async function handleSignUp() {
    setNotice(null)
    if (name.trim().length < 2) {
      setNotice({ text: "Enter your full name.", tone: "error" })
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setNotice({ text: "Enter a valid email address.", tone: "error" })
      return
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setNotice({
        text: "Use at least 8 characters with one letter and one number.",
        tone: "error",
      })
      return
    }
    if (password !== confirm) {
      setNotice({ text: "The passwords do not match.", tone: "error" })
      return
    }
    setBusy(true)
    try {
      const result = await signUp(name, email, password)
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      if (result.needsEmailConfirm) {
        setNotice({ text: result.message ?? "Check your email to confirm your account.", tone: "info" })
      } else {
        router.replace(redirect as never)
      }
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "Could not create the account.",
        tone: "error",
      })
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
      setNotice({
        text: error instanceof Error ? error.message : "Google sign-up failed.",
        tone: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      description="Start tracking expenses, setting budgets and splitting bills with friends."
    >
      {!configured ? (
        <Text style={styles.problem}>{problem ?? "Supabase is not configured for this build."}</Text>
      ) : null}

      <TextInput label="Full name" value={name} onChangeText={setName} mode="outlined"
        outlineColor={colors.border} activeOutlineColor={colors.primary} textColor={colors.text} style={inputStyle} />
      <TextInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" autoComplete="email" mode="outlined"
        outlineColor={colors.border} activeOutlineColor={colors.primary} textColor={colors.text} style={inputStyle} />
      <TextInput label="Password" value={password} onChangeText={setPassword} secureTextEntry
        autoComplete="new-password" mode="outlined" outlineColor={colors.border}
        activeOutlineColor={colors.primary} textColor={colors.text} style={inputStyle} />
      <TextInput label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry
        autoComplete="new-password" mode="outlined" outlineColor={colors.border}
        activeOutlineColor={colors.primary} textColor={colors.text} style={inputStyle} />

      {notice ? (
        <View style={[styles.notice, notice.tone === "error" ? styles.noticeError : styles.noticeInfo]}>
          <Text style={[styles.noticeText, { color: notice.tone === "error" ? colors.danger : colors.primaryBright }]}>
            {notice.text}
          </Text>
        </View>
      ) : null}

      <Button mode="contained" onPress={() => void handleSignUp()} loading={busy}
        disabled={busy || !configured} buttonColor={colors.primary} textColor="#052E16"
        contentStyle={{ height: 48 }} style={{ borderRadius: radius.md, marginTop: 4 }}>
        Create account
      </Button>

      <Button mode="outlined" onPress={() => void handleGoogle()} disabled={busy || !configured}
        textColor={colors.text} contentStyle={{ height: 48 }}
        style={{ borderRadius: radius.md, borderColor: colors.border }}>
        Sign up with Google
      </Button>

      <Link href={{ pathname: "/(auth)/login", params: { redirect } }} style={styles.link}>
        Already have an account? Sign in
      </Link>
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  problem: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  notice: { borderWidth: 1, borderRadius: radius.md, padding: 12 },
  noticeError: { borderColor: "rgba(248,113,113,0.35)", backgroundColor: colors.dangerSoft },
  noticeInfo: { borderColor: "rgba(34,197,94,0.35)", backgroundColor: colors.primarySoft },
  noticeText: { fontSize: 13, lineHeight: 19 },
  link: { color: colors.primaryBright, fontSize: 13, fontWeight: "600", textAlign: "center", marginTop: 4 },
})
