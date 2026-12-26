import { useEffect, useState } from "react"
import { useRouter } from "expo-router"
import { StyleSheet, Text } from "react-native"
import * as Linking from "expo-linking"
import { Button, TextInput } from "react-native-paper"
import { AuthShell } from "../../components/auth-shell"
import { completeAuthFromUrl, useAuth } from "../../services/auth-provider"
import { colors, radius } from "../../constants/theme"

export default function ResetPasswordScreen() {
  const router = useRouter()
  const { updatePassword, session, signOut } = useAuth()
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(true)
  const [notice, setNotice] = useState<{ text: string; tone: "error" | "info" } | null>(null)

  // Recovery links can carry tokens in the URL. Read them once on open.
  useEffect(() => {
    let active = true
    async function checkLink() {
      try {
        const url = await Linking.getInitialURL()
        if (url && (url.includes("code=") || url.includes("access_token="))) {
          await completeAuthFromUrl(url)
        }
      } catch {
        // no link tokens
      }
      if (active) setChecking(false)
    }
    void checkLink()
    return () => {
      active = false
    }
  }, [])

  async function handleUpdate() {
    setNotice(null)
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setNotice({ text: "Use at least 8 characters with one letter and one number.", tone: "error" })
      return
    }
    if (password !== confirm) {
      setNotice({ text: "The passwords do not match.", tone: "error" })
      return
    }
    setBusy(true)
    try {
      await updatePassword(password)
      setNotice({ text: "Password updated. You are signed in with the new password.", tone: "info" })
      setPassword("")
      setConfirm("")
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "Could not update the password.",
        tone: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleContinue() {
    if (session) router.replace("/(tabs)")
    else {
      await signOut()
      router.replace("/(auth)/login")
    }
  }

  return (
    <AuthShell
      title="Set a new password"
      description="Choose a new password for your Spendly account."
    >
      {checking ? (
        <Text style={styles.muted}>Checking the reset link…</Text>
      ) : !session ? (
        <Text style={styles.muted}>
          Open this page from the reset email link. The link opens Spendly on this
          phone. You can also request a new link.
        </Text>
      ) : (
        <>
          <TextInput label="New password" value={password} onChangeText={setPassword}
            secureTextEntry mode="outlined" outlineColor={colors.border}
            activeOutlineColor={colors.primary} textColor={colors.text}
            style={{ backgroundColor: colors.card, borderRadius: radius.md }} />
          <TextInput label="Confirm new password" value={confirm} onChangeText={setConfirm}
            secureTextEntry mode="outlined" outlineColor={colors.border}
            activeOutlineColor={colors.primary} textColor={colors.text}
            style={{ backgroundColor: colors.card, borderRadius: radius.md }} />
          {notice ? (
            <Text style={{ color: notice.tone === "error" ? colors.danger : colors.primaryBright, fontSize: 13, lineHeight: 19 }}>
              {notice.text}
            </Text>
          ) : null}
          <Button mode="contained" onPress={() => void handleUpdate()} loading={busy}
            disabled={busy} buttonColor={colors.primary} textColor="#052E16"
            contentStyle={{ height: 48 }} style={{ borderRadius: radius.md }}>
            Update password
          </Button>
        </>
      )}

      {notice && !session ? (
        <Text style={{ color: colors.danger, fontSize: 13 }}>{notice.text}</Text>
      ) : null}

      {!checking ? (
        <Button mode="outlined" onPress={() => void handleContinue()} textColor={colors.text}
          style={{ borderRadius: radius.md, borderColor: colors.border }}>
          {session ? "Continue to Spendly" : "Back to sign in"}
        </Button>
      ) : null}
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  muted: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
})
