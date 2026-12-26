import { useState } from "react"
import { Link } from "expo-router"
import { StyleSheet, Text } from "react-native"
import { Button, TextInput } from "react-native-paper"
import { AuthShell } from "../../components/auth-shell"
import { useAuth } from "../../services/auth-provider"
import { colors, radius } from "../../constants/theme"

export default function ForgotPasswordScreen() {
  const { resetPassword, configured } = useAuth()
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; tone: "error" | "info" } | null>(null)

  async function handleSubmit() {
    setNotice(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setNotice({ text: "Enter a valid email address.", tone: "error" })
      return
    }
    setBusy(true)
    try {
      await resetPassword(email)
      setNotice({
        text: "If an account exists for this email, a reset link is on the way. Open it on this phone to set a new password.",
        tone: "info",
      })
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "Could not send the reset link.",
        tone: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Forgot your password"
      description="Enter your email and we will send a link to set a new password."
    >
      <TextInput
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        mode="outlined"
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={{ backgroundColor: colors.card, borderRadius: radius.md }}
      />
      {notice ? (
        <Text style={{ color: notice.tone === "error" ? colors.danger : colors.primaryBright, fontSize: 13, lineHeight: 19 }}>
          {notice.text}
        </Text>
      ) : null}
      <Button mode="contained" onPress={() => void handleSubmit()} loading={busy}
        disabled={busy || !configured} buttonColor={colors.primary} textColor="#052E16"
        contentStyle={{ height: 48 }} style={{ borderRadius: radius.md }}>
        Send reset link
      </Button>
      <Link href="/(auth)/login" style={styles.link}>
        Back to sign in
      </Link>
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  link: { color: colors.primaryBright, fontSize: 13, fontWeight: "600", textAlign: "center" },
})
