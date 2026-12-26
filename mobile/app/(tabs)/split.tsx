import { useCallback, useState } from "react"
import { useFocusEffect, useRouter } from "expo-router"
import { Alert, Pressable, StyleSheet, Text, View } from "react-native"
import { Button } from "react-native-paper"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { useAuth } from "../../services/auth-provider"
import {
  fetchMyGroups,
  fetchPendingInvitationsForEmail,
  acceptInvitation,
  deleteGroup,
  type GroupSummary,
  type Invitation,
} from "../../services/split-service"
import { loadCache, removeCache, saveCache } from "../../services/cache"
import { useOnline } from "../../hooks/use-network"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  Pill,
  Screen,
  SectionTitle,
} from "../../components/ui"
import { colors, radius, spacing } from "../../constants/theme"
import { errorText } from "../../utils/errors"

type CacheData = { groups: GroupSummary[]; invitations: Invitation[] }

export default function SplitScreen() {
  const router = useRouter()
  const { user } = useAuth()
  const online = useOnline()
  const userId = user?.id ?? null
  const email = user?.email ?? null

  const [groups, setGroups] = useState<GroupSummary[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fromCache, setFromCache] = useState(false)
  const [cacheAt, setCacheAt] = useState<string | null>(null)
  const [joiningId, setJoiningId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!userId) return
      if (!options?.silent) setLoading(true)
      setError(null)
      try {
        const [g, inv] = await Promise.all([
          fetchMyGroups(userId),
          email ? fetchPendingInvitationsForEmail(email) : Promise.resolve([]),
        ])
        setGroups(g)
        setInvitations(inv)
        setFromCache(false)
        setCacheAt(new Date().toISOString())
        void saveCache<CacheData>(`groups:${userId}`, { groups: g, invitations: inv })
      } catch (caught) {
        const cached = await loadCache<CacheData>(`groups:${userId}`)
        if (cached) {
          setGroups(cached.data.groups)
          setInvitations(cached.data.invitations)
          setFromCache(true)
          setCacheAt(cached.savedAt)
          setError(null)
        } else {
          setError(errorText(caught, "Could not load your groups."))
        }
      } finally {
        setLoading(false)
      }
    },
    [userId, email]
  )

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load])
  )

  async function handleAccept(inv: Invitation) {
    setJoiningId(inv.id)
    try {
      await acceptInvitation(inv.token)
      router.push(`/split/${inv.groupId}`)
      await load({ silent: true })
    } catch (caught) {
      setError(errorText(caught, "Could not join the group."))
    } finally {
      setJoiningId(null)
    }
  }

  function handleDeleteGroup(group: GroupSummary) {
    Alert.alert(
      "Delete group?",
      `"${group.name}" and all its expenses and settlements will be removed for everyone. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingId(group.id)
            try {
              await deleteGroup(group.id)
              setGroups((current) => current.filter((g) => g.id !== group.id))
              await removeCache(`group:${group.id}`)
              if (userId) await removeCache(`groups:${userId}`)
            } catch (caught) {
              Alert.alert("Could not delete group", errorText(caught, "Try again."))
            } finally {
              setDeletingId(null)
            }
          },
        },
      ]
    )
  }

  async function onRefresh() {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  if (loading && groups.length === 0 && invitations.length === 0) {
    return (
      <Screen>
        <LoadingState label="Loading your groups…" />
      </Screen>
    )
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {!online || fromCache ? <OfflineBanner fromCache={fromCache} cachedAt={cacheAt} /> : null}

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Smart Split</Text>
          <Text style={styles.subtitle}>Groups, shared bills and settlements.</Text>
        </View>
        <Button
          mode="contained"
          buttonColor={colors.primary}
          textColor="#052E16"
          style={{ borderRadius: radius.md }}
          onPress={() => router.push("/split/new")}
        >
          New group
        </Button>
      </View>

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {invitations.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Pending invitations</Text>
          {invitations.map((inv) => (
            <View key={inv.id} style={styles.inviteRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inviteTitle}>Group invitation</Text>
                <Text style={styles.inviteSub}>You were invited to join a group.</Text>
              </View>
              <Button
                compact
                mode="contained"
                buttonColor={colors.primary}
                textColor="#052E16"
                loading={joiningId === inv.id}
                onPress={() => void handleAccept(inv)}
              >
                Accept
              </Button>
            </View>
          ))}
        </View>
      ) : null}

      <SectionTitle title="Your groups" />
      {groups.length === 0 ? (
        <EmptyState
          icon="account-group-outline"
          title="No groups yet"
          description="Create a group to split bills with friends, or join with an invitation link."
          action={
            <Button
              mode="contained"
              buttonColor={colors.primary}
              textColor="#052E16"
              onPress={() => router.push("/split/new")}
            >
              Create group
            </Button>
          }
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {groups.map((group) => (
            <View
              key={group.id}
              style={styles.groupCard}
            >
              <View style={styles.groupHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupName}>{group.name}</Text>
                  {group.description ? (
                    <Text style={styles.groupDesc} numberOfLines={2}>{group.description}</Text>
                  ) : group.purpose ? (
                    <Text style={styles.groupDesc} numberOfLines={2}>{group.purpose}</Text>
                  ) : null}
                </View>
                <Pill label={group.role} tone={group.role === "owner" ? "green" : "default"} />
              </View>
              <View style={styles.groupMetaRow}>
                <Text style={styles.groupMeta}>{group.memberCount} member{group.memberCount === 1 ? "" : "s"}</Text>
                <View style={styles.groupActions}>
                  <Button
                    compact
                    mode="text"
                    textColor={colors.primaryBright}
                    onPress={() => router.push(`/split/${group.id}`)}
                  >
                    Open
                  </Button>
                  {group.role === "owner" ? (
                    <Pressable
                      onPress={() => handleDeleteGroup(group)}
                      disabled={deletingId === group.id}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${group.name}`}
                      style={[styles.deleteButton, deletingId === group.id ? { opacity: 0.4 } : null]}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={19} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.lg },
  title: { color: colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: "700" },
  inviteRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  inviteTitle: { color: colors.text, fontSize: 13, fontWeight: "600" },
  inviteSub: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  groupCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  groupHead: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  groupName: { color: colors.text, fontSize: 16, fontWeight: "700" },
  groupDesc: { color: colors.textMuted, fontSize: 12, marginTop: 3, lineHeight: 17 },
  groupMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  groupMeta: { color: colors.textFaint, fontSize: 11 },
  groupActions: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  deleteButton: { padding: 6 },
})
