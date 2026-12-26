import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { PlusIcon, UsersIcon } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/lib/auth/auth-context"
import { toast } from "sonner"
import {
  fetchMyGroups,
  fetchPendingInvitationsForEmail,
  acceptInvitation,
  type GroupSummary,
  type Invitation,
} from "@/lib/data/split-service"
import {
  loadSplitOverview,
  saveSplitOverview,
} from "@/lib/offline/split-cache"

export function SplitOverviewPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [groups, setGroups] = useState<GroupSummary[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const [g, inv] = await Promise.all([
        fetchMyGroups(user.id),
        user.email
          ? fetchPendingInvitationsForEmail(user.email)
          : Promise.resolve([]),
      ])
      setGroups(g)
      setInvitations(inv)
      await saveSplitOverview(user.id, { groups: g, invitations: inv })
    } catch (caught) {
      const cached = await loadSplitOverview(user.id)
      if (cached) {
        setGroups(cached.groups)
        setInvitations(cached.invitations)
      } else {
        setError(
          caught instanceof Error ? caught.message : "Could not load groups."
        )
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleAccept(inv: Invitation) {
    if (!user) return
    try {
      await acceptInvitation(inv.token)
      toast.success("Joined group")
      await load()
    } catch (caught) {
      toast.error("Could not join group", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  useEffect(() => {
    void load()
  }, [user?.id])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Smart Split"
        description="Create groups, invite people, split shared expenses and settle up."
        actions={
          <Button onClick={() => navigate("/app/split/new")}>
            <PlusIcon />
            New group
          </Button>
        }
      />

      {invitations.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Pending invitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between text-sm"
              >
                <span>Group invitation</span>
                <Button size="sm" onClick={() => void handleAccept(inv)}>
                  Accept
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading groups…</p>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title="No groups yet"
          description="Create a group to start splitting expenses with friends."
          action={
            <Button onClick={() => navigate("/app/split/new")}>
              <PlusIcon />
              Create group
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <Link key={group.id} to={`/app/split/${group.id}`}>
              <Card className="h-full transition-colors hover:bg-muted/40">
                <CardHeader>
                  <CardTitle className="text-base">{group.name}</CardTitle>
                  {group.description ? (
                    <p className="text-xs text-muted-foreground">
                      {group.description}
                    </p>
                  ) : null}
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Members</span>
                    <span className="font-medium">{group.memberCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Your role</span>
                    <span className="font-medium capitalize">{group.role}</span>
                  </div>
                  {group.purpose ? (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Purpose</span>
                      <span className="font-medium">{group.purpose}</span>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
