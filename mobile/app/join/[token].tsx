import { useCallback, useEffect, useState } from "react"
import { useLocalSearchParams, useRouter } from "expo-router"
import { StyleSheet, Text, View } from "react-native"
import { Button } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { useAuth } from "../../services/auth-provider"
import {
  fetchInvitationDetails,
  acceptInvitation,
  fetchGroupMembers,
  type InvitationDetails,
} from "../../services/split-service"
import { notifyGroupMembers } from "../../services/notification-service"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Pill,
  Screen,
} from "../../components/ui"
import { colors, radius, spacing } from "../../constants/theme"
import { errorText } from "../../utils/errors"

/**
 * Public invitation landing page, also opened by Android App Links and iOS
 * Universal Links at https://YOUR_DOMAIN/join/<token>.
 */
export default function JoinScreen() {
  const router = useRouter()
  const { token } = useLocalSearchParams<{ token: string }>()
  const { loading: authLoading, session, configured } = useAuth()
  const [details, setDetails] = useState<InvitationDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await fetchInvitationDetails(token)
      setDetails(result)
    } catch (caught) {
      setError(errorText(caught, "Could not load the invitation."))
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  const redirectParam = token ? `/join/${token}` : "/"

  async function handleJoin() {
    if (!token || !session) return
    setJoining(true)
    setJoinError(null)
    try {
      const groupId = await acceptInvitation(token)
      try {
        const members = await fetchGroupMembers(groupId)
        await notifyGroupMembers({
          groupId,
          type: "group_member_joined",
          title: "New group member",
          body: "A new member joined the group.",
          data: { group_id: groupId },
          fallbackMemberIds: members
            .filter((m) => m.userId !== session.user.id)
            .map((m) => m.userId),
        })
      } catch (notifyError) {
        console.warn("[spendly] join notification failed", notifyError)
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace(`/split/${groupId}` as never)
    } catch (caught) {
      setJoinError(errorText(caught, "Could not join the group."))
    } finally {
      setJoining(false)
    }
  }

  if (!configured) {
    return (
      <Screen>
        <ErrorState message="Spendly is not connected to Supabase in this build. Ask the group owner for help." />
      </Screen>
    )
  }

  if (loading || authLoading) {
    return (
      <Screen>
        <LoadingState label="Loading invitation…" />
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

  if (!details?.found) {
    return (
      <Screen>
        <EmptyState
          icon="link-variant-off"
          title="Invitation not found"
          description="This invitation link is invalid or has been removed."
          action={
            <Button mode="contained" buttonColor={colors.primary} textColor="#052E16"
              onPress={() => router.replace("/")}>
              Go home
            </Button>
          }
        />
      </Screen>
    )
  }

  const expired = details.expired || details.status !== "pending"

  return (
    <Screen>
      <View style={styles.card}>
        <Pill label="Group invitation" tone="green" />
        <Text style={styles.groupName}>{details.groupName ?? "Group invitation"}</Text>
        {details.groupDescription ? (
          <Text style={styles.description}>{details.groupDescription}</Text>
        ) : null}
        <View style={styles.metaBlock}>
          {details.groupPurpose ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Purpose</Text>
              <Text style={styles.metaValue}>{details.groupPurpose}</Text>
            </View>
          ) : null}
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Members</Text>
            <Text style={styles.metaValue}>{details.memberCount ?? 0}</Text>
          </View>
          {details.invitedByName ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Invited by</Text>
              <Text style={styles.metaValue}>{details.invitedByName}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {details.expired ? (
        <Text style={styles.warning}>This invitation has expired.</Text>
      ) : null}

      {!session ? (
        <View style={styles.card}>
          <Text style={styles.prompt}>Sign in or create an account to join this group.</Text>
          <Button
            mode="contained"
            buttonColor={colors.primary}
            textColor="#052E16"
            contentStyle={{ height: 48 }}
            style={{ borderRadius: radius.md }}
            onPress={() =>
              router.push({
                pathname: "/(auth)/login",
                params: { redirect: redirectParam },
              } as never)
            }
          >
            Sign in to join
          </Button>
          <Button
            mode="outlined"
            textColor={colors.text}
            style={{ borderRadius: radius.md, borderColor: colors.border }}
            onPress={() =>
              router.push({
                pathname: "/(auth)/register",
                params: { redirect: redirectParam },
              } as never)
            }
          >
            Create account
          </Button>
        </View>
      ) : expired ? (
        <Text style={styles.warning}>This invitation can no longer be accepted.</Text>
      ) : (
        <>
          {joinError ? <Text style={styles.warning}>{joinError}</Text> : null}
          <Button
            mode="contained"
            buttonColor={colors.primary}
            textColor="#052E16"
            contentStyle={{ height: 48 }}
            style={{ borderRadius: radius.md, marginTop: spacing.md }}
            loading={joining}
            disabled={joining}
            onPress={() => void handleJoin()}
          >
            Join group
          </Button>
          <Text style={styles.help}>
            You will join as a member. Settlement limits and private data follow the group rules.
          </Text>
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  groupName: { color: colors.text, fontSize: 24, fontWeight: "800" },
  description: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  metaBlock: { gap: spacing.sm, marginTop: spacing.xs },
  metaRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  metaLabel: { color: colors.textMuted, fontSize: 12 },
  metaValue: { color: colors.text, fontSize: 12, fontWeight: "600", flexShrink: 1, textAlign: "right" },
  prompt: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  warning: { color: colors.danger, fontSize: 13, lineHeight: 19, marginTop: spacing.sm },
  help: { color: colors.textFaint, fontSize: 11, lineHeight: 16, marginTop: spacing.md },
})
