import { useCallback, useEffect, useState } from "react"
import { useLocalSearchParams } from "expo-router"
import { Alert, Share, StyleSheet, Text, View } from "react-native"
import { Button, TextInput } from "react-native-paper"
import * as Clipboard from "expo-clipboard"
import * as Constants from "expo-constants"
import { useAuth } from "../../../services/auth-provider"
import {
  fetchGroupMembers,
  fetchInvitations,
  inviteMember,
  removeGroupMember,
  createLinkInvitation,
  revokeInvitation,
  type GroupMember,
  type Invitation,
} from "../../../services/split-service"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Pill,
  Screen,
  SectionTitle,
} from "../../../components/ui"
import { colors, radius, spacing } from "../../../constants/theme"
import { errorText } from "../../../utils/errors"

function webUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_WEB_URL
  const fromConfig = Constants.default.expoConfig?.extra?.webUrl as string | undefined
  const base = fromEnv || fromConfig || "https://spendly.example.com"
  return base.replace(/\/+$/, "")
}

export default function GroupMembersScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>()
  const { user } = useAuth()
  const [members, setMembers] = useState<GroupMember[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!groupId) return
    setLoading(true)
    setError(null)
    try {
      const [m, inv] = await Promise.all([
        fetchGroupMembers(groupId),
        fetchInvitations(groupId),
      ])
      setMembers(m)
      setInvitations(inv)
    } catch (caught) {
      setError(errorText(caught, "Could not load members."))
    } finally {
      setLoading(false)
    }
  }, [groupId])

  useEffect(() => {
    void load()
  }, [load])

  async function handleInvite() {
    if (!groupId || !email.trim()) return
    setBusy("invite")
    try {
      await inviteMember(groupId, email)
      setEmail("")
      await load()
      Alert.alert("Invitation sent", "The person can accept it in Spendly after signing in.")
    } catch (caught) {
      Alert.alert("Could not invite", errorText(caught, "Try again."))
    } finally {
      setBusy(null)
    }
  }

  async function handleCreateLink() {
    if (!groupId || busy) return
    setBusy("link")
    try {
      await createLinkInvitation(groupId)
      await load()
    } catch (caught) {
      Alert.alert("Could not create link", errorText(caught, "Try again."))
    } finally {
      setBusy(null)
    }
  }

  async function handleShare(token: string) {
    const url = `${webUrl()}/join/${token}`
    try {
      await Share.share({
        message: `Join my Spendly group: ${url}\nIf you have the Spendly app, the link opens the group. Otherwise it opens in your browser.`,
        url,
        title: "Spendly group invitation",
      })
    } catch {
      // The share sheet can be cancelled.
    }
  }

  async function handleCopy(token: string) {
    try {
      await Clipboard.setStringAsync(`${webUrl()}/join/${token}`)
      Alert.alert("Link copied")
    } catch {
      Alert.alert("Could not copy the link")
    }
  }

  async function handleRevoke(id: string) {
    try {
      await revokeInvitation(id)
      await load()
    } catch (caught) {
      Alert.alert("Could not revoke invitation", errorText(caught, "Try again."))
    }
  }

  function handleRemove(member: GroupMember) {
    if (!groupId) return
    Alert.alert("Remove member?", `${member.fullName} will leave this group.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await removeGroupMember(groupId, member.userId)
            await load()
          } catch (caught) {
            Alert.alert("Could not remove member", errorText(caught, "Try again."))
          }
        },
      },
    ])
  }

  if (loading) {
    return (
      <Screen>
        <LoadingState label="Loading members…" />
      </Screen>
    )
  }
  if (error) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={() => void load()} />
      </Screen>
    )
  }

  const links = invitations.filter((inv) => inv.invitedEmail === null)

  return (
    <Screen>
      <SectionTitle title={`Members (${members.length})`} />
      <View style={styles.card}>
        {members.map((member, index) => (
          <View key={member.id}>
            {index > 0 ? <View style={styles.divider} /> : null}
            <View style={styles.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {member.fullName}{member.userId === user?.id ? " (you)" : ""}
                </Text>
                {member.email ? (
                  <Text style={styles.email} numberOfLines={1}>{member.email}</Text>
                ) : null}
              </View>
              <Pill label={member.role} tone={member.role === "owner" ? "green" : "default"} />
              {member.userId !== user?.id && member.role !== "owner" ? (
                <Button compact mode="text" textColor={colors.danger}
                  onPress={() => handleRemove(member)}>
                  Remove
                </Button>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      <SectionTitle title="Invite by email" />
      <View style={styles.card}>
        <TextInput
          label="Email address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          mode="outlined"
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          textColor={colors.text}
          style={{ backgroundColor: colors.surfaceElevated, borderRadius: radius.md }}
        />
        <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
          loading={busy === "invite"} disabled={busy !== null}
          style={{ borderRadius: radius.md }} onPress={() => void handleInvite()}>
          Send invitation
        </Button>
        <Text style={styles.hint}>
          The person must sign in with this email to accept the invitation.
        </Text>
      </View>

      <SectionTitle title="Invitation links" />
      <View style={styles.card}>
        <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
          loading={busy === "link"} disabled={busy !== null}
          style={{ borderRadius: radius.md }} onPress={() => void handleCreateLink()}>
          Generate link
        </Button>
        <Text style={styles.hint}>
          Share the link on WhatsApp or another app. If Spendly is installed, the link opens
          the app. Otherwise it opens the web invitation page.
        </Text>

        {links.length === 0 ? (
          <EmptyState
            icon="link-variant"
            title="No invitation links"
            description="Generate a link to invite people without an email address."
          />
        ) : (
          links.map((inv) => (
            <View key={inv.id} style={styles.linkCard}>
              <View style={styles.row}>
                <Text style={styles.linkStatus}>{inv.status}</Text>
                {inv.status === "pending" ? (
                  <Button compact mode="text" textColor={colors.textMuted}
                    onPress={() => void handleRevoke(inv.id)}>
                    Revoke
                  </Button>
                ) : null}
              </View>
              <Text style={styles.linkUrl} numberOfLines={2}>
                {webUrl()}/join/{inv.token}
              </Text>
              {inv.status === "pending" ? (
                <View style={styles.linkActions}>
                  <Button mode="outlined" textColor={colors.text} icon="share-variant"
                    style={[styles.linkButton, { borderColor: colors.border }]}
                    onPress={() => void handleShare(inv.token)}>
                    Share
                  </Button>
                  <Button mode="outlined" textColor={colors.text} icon="content-copy"
                    style={[styles.linkButton, { borderColor: colors.border }]}
                    onPress={() => void handleCopy(inv.token)}>
                    Copy
                  </Button>
                </View>
              ) : null}
            </View>
          ))
        )}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  name: { color: colors.text, fontSize: 14, fontWeight: "600" },
  email: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
  hint: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  linkCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
  },
  linkStatus: { color: colors.textMuted, fontSize: 12, textTransform: "capitalize", flex: 1 },
  linkUrl: { color: colors.text, fontSize: 11, lineHeight: 16 },
  linkActions: { flexDirection: "row", gap: spacing.sm },
  linkButton: { flex: 1, borderColor: colors.border, borderRadius: radius.sm },
})
