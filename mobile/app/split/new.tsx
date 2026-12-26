import { useState } from "react"
import { useRouter } from "expo-router"
import { StyleSheet, Text } from "react-native"
import { Button, TextInput } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { createGroup } from "../../services/split-service"
import { Screen } from "../../components/ui"
import { colors, radius, spacing } from "../../constants/theme"
import { errorText } from "../../utils/errors"

export default function NewGroupScreen() {
  const router = useRouter()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [purpose, setPurpose] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCreate() {
    setError(null)
    if (name.trim().length < 1 || name.trim().length > 80) {
      setError("Group name must be 1 to 80 characters.")
      return
    }
    if (description.trim().length > 240) {
      setError("Description must be 240 characters or fewer.")
      return
    }
    if (purpose.trim().length > 120) {
      setError("Purpose must be 120 characters or fewer.")
      return
    }
    setBusy(true)
    try {
      const groupId = await createGroup({
        name: name.trim(),
        description: description.trim(),
        purpose: purpose.trim(),
      })
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace(`/split/${groupId}` as never)
    } catch (caught) {
      setError(errorText(caught, "Could not create the group."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <Text style={styles.label}>Create a group</Text>
      <Text style={styles.hint}>
        You become the owner. Invite people with an email or a shareable link.
      </Text>

      <TextInput label="Group name" value={name} onChangeText={setName} mode="outlined"
        outlineColor={colors.border} activeOutlineColor={colors.primary}
        textColor={colors.text} style={styles.input} maxLength={80} />
      <TextInput label="Description (optional)" value={description} onChangeText={setDescription}
        mode="outlined" multiline outlineColor={colors.border}
        activeOutlineColor={colors.primary} textColor={colors.text} style={styles.input} maxLength={240} />
      <TextInput label="Purpose (optional)" value={purpose} onChangeText={setPurpose}
        mode="outlined" outlineColor={colors.border}
        activeOutlineColor={colors.primary} textColor={colors.text} style={styles.input}
        placeholder="Trip, flat rent, dinner…" placeholderTextColor={colors.textFaint} maxLength={120} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
        loading={busy} disabled={busy} contentStyle={{ height: 48 }}
        style={{ borderRadius: radius.md }} onPress={() => void handleCreate()}>
        Create group
      </Button>
    </Screen>
  )
}

const styles = StyleSheet.create({
  label: { color: colors.text, fontSize: 20, fontWeight: "800" },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: spacing.xs, marginBottom: spacing.lg },
  input: { backgroundColor: colors.card, borderRadius: radius.md, marginBottom: spacing.md },
  error: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
})
