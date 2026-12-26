import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AuthShell } from "@/components/auth/auth-shell"
import { GoogleAuthButton } from "@/components/auth/google-auth-button"
import { useAuth } from "@/lib/auth/auth-context"
import {
  fetchInvitationDetails,
  acceptInvitation,
  fetchGroupMembers,
  type InvitationDetails,
} from "@/lib/data/split-service"
import { notifyGroupMembers } from "@/lib/data/notification-service"

export function JoinPage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { loading: authLoading, session } = useAuth()
  const [details, setDetails] = useState<InvitationDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    if (!token) return
    setLoading(true)
    fetchInvitationDetails(token)
      .then(setDetails)
      .catch((caught) => {
        setError(caught instanceof Error ? caught.message : "Could not load invitation.")
      })
      .finally(() => setLoading(false))
  }, [token])

  async function handleJoin() {
    if (!token) return
    setJoining(true)
    try {
      const groupId = await acceptInvitation(token)
      const members = await fetchGroupMembers(groupId)
      const { user } = session ? { user: session.user } : { user: null }
      toast.success("You joined the group")
      try {
        await notifyGroupMembers({
          groupId,
          type: "group_member_joined",
          title: "New group member",
          body: "A new member joined the group.",
          data: { group_id: groupId },
          fallbackMemberIds: members
            .filter((m) => !user || m.userId !== user.id)
            .map((m) => m.userId),
        })
      } catch (notifyError) {
        console.warn("[spendly] join notification failed", notifyError)
      }
      navigate(`/app/split/${groupId}`, { replace: true })
    } catch (caught) {
      toast.error("Could not join the group", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    } finally {
      setJoining(false)
    }
  }

  const redirectTarget = token ? `/join/${token}` : "/"

  if (loading || authLoading) {
    return <p className="p-8 text-sm text-muted-foreground">Loading…</p>
  }

  if (error) {
    return <p className="p-8 text-sm text-destructive">{error}</p>
  }

  if (!details?.found) {
    return (
      <AuthShell
        title="Invitation not found"
        description="This invitation link is invalid or has been removed."
      >
        <Button asChild className="w-full">
          <Link to="/">Go home</Link>
        </Button>
      </AuthShell>
    )
  }

  const expired = details.expired || details.status !== "pending"

  return (
    <AuthShell
      title={details.groupName ?? "Group invitation"}
      description={
        details.groupDescription ||
        "You have been invited to join this group."
      }
    >
      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>{details.groupName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {details.groupPurpose ? (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Purpose</span>
                <span className="font-medium">{details.groupPurpose}</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Members</span>
              <span className="font-medium">{details.memberCount}</span>
            </div>
            {details.invitedByName ? (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Invited by</span>
                <span className="font-medium">{details.invitedByName}</span>
              </div>
            ) : null}
            {details.expired ? (
              <p className="text-destructive">This invitation has expired.</p>
            ) : null}
            {details.status && details.status !== "pending" ? (
              <p className="text-muted-foreground">
                Status: {details.status}
              </p>
            ) : null}
          </CardContent>
        </Card>

        {!session ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Sign in or create an account to join this group.
            </p>
            <GoogleAuthButton label="Continue with Google" redirectTo={redirectTarget} />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" asChild>
                <Link to={`/login?redirect=${encodeURIComponent(redirectTarget)}`}>
                  Sign in
                </Link>
              </Button>
              <Button className="flex-1" asChild>
                <Link to={`/register?redirect=${encodeURIComponent(redirectTarget)}`}>
                  Create account
                </Link>
              </Button>
            </div>
          </div>
        ) : expired ? (
          <p className="text-sm text-muted-foreground">
            This invitation can no longer be accepted.
          </p>
        ) : (
          <Button className="w-full" onClick={() => void handleJoin()} loading={joining}>
            Join group
          </Button>
        )}
      </div>
    </AuthShell>
  )
}
