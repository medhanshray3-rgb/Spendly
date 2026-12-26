import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeftIcon, CopyIcon, MailIcon, MessageCircleIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/lib/auth/auth-context"
import {
  fetchGroupMembers,
  removeGroupMember,
  inviteMember,
  fetchInvitations,
  createLinkInvitation,
  revokeInvitation,
  type GroupMember,
  type Invitation,
} from "@/lib/data/split-service"

export function SplitMembersPage() {
  const { groupId } = useParams<{ groupId: string }>()
  const { user } = useAuth()
  const [members, setMembers] = useState<GroupMember[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [email, setEmail] = useState("")
  const [creatingLink, setCreatingLink] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)

  async function load() {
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
      setError(caught instanceof Error ? caught.message : "Could not load members.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [groupId])

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault()
    if (!groupId || !email.trim()) return
    setInviting(true)
    try {
      await inviteMember(groupId, email)
      toast.success("Invitation sent")
      setEmail("")
      await load()
    } catch (caught) {
      toast.error("Could not invite", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    } finally {
      setInviting(false)
    }
  }

  async function handleRemove(userId: string) {
    if (!groupId) return
    try {
      await removeGroupMember(groupId, userId)
      toast.success("Member removed")
      await load()
    } catch (caught) {
      toast.error("Could not remove member", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  async function handleCreateLink() {
    if (!groupId) return
    setCreatingLink(true)
    try {
      await createLinkInvitation(groupId)
      toast.success("Invitation link created")
      await load()
    } catch (caught) {
      toast.error("Could not create link", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    } finally {
      setCreatingLink(false)
    }
  }

  async function handleRevoke(id: string) {
    try {
      await revokeInvitation(id)
      toast.success("Invitation revoked")
      await load()
    } catch (caught) {
      toast.error("Could not revoke invitation", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  function inviteUrl(token: string) {
    return `${window.location.origin}/join/${token}`
  }

  async function handleCopy(token: string) {
    try {
      await navigator.clipboard.writeText(inviteUrl(token))
      toast.success("Link copied")
    } catch {
      toast.error("Could not copy link")
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>
  if (error) return <p className="text-sm text-destructive">{error}</p>

  return (
    <div className="space-y-5">
      <PageHeader
        title="Members"
        description="People in this group."
        actions={
          <Button variant="outline" asChild>
            <Link to={`/app/split/${groupId}`}>
              <ArrowLeftIcon />
              Back
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Invite by email</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleInvite} className="flex gap-2 max-w-xl">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@example.com"
              required
            />
            <Button type="submit" disabled={inviting}>
              <MailIcon className="size-4" />
              {inviting ? "Sending…" : "Invite"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between text-sm"
            >
              <div>
                <p className="font-medium">{m.fullName}</p>
                {m.email ? (
                  <p className="text-xs text-muted-foreground">{m.email}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs capitalize text-muted-foreground">
                  {m.role}
                </span>
                {m.userId !== user?.id && m.role !== "owner" ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleRemove(m.userId)}
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invitation links</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={() => void handleCreateLink()} disabled={creatingLink}>
            Generate link
          </Button>
          {invitations
            .filter((inv) => inv.invitedEmail === null)
            .map((inv) => {
              const url = inviteUrl(inv.token)
              const qr = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(url)}`
              return (
                <div key={inv.id} className="space-y-2 rounded-md border p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground capitalize">
                      {inv.status}
                    </span>
                    {inv.status === "pending" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleRevoke(inv.id)}
                      >
                        Revoke
                      </Button>
                    ) : null}
                  </div>
                  {inv.status === "pending" ? (
                    <>
                      <div className="flex gap-2">
                        <Input value={url} readOnly />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => void handleCopy(inv.token)}
                        >
                          <CopyIcon className="size-4" />
                        </Button>
                        <Button variant="outline" size="icon" asChild>
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(url)}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <MessageCircleIcon className="size-4" />
                          </a>
                        </Button>
                      </div>
                      <img
                        src={qr}
                        alt="QR code"
                        className="size-40"
                      />
                    </>
                  ) : null}
                </div>
              )
            })}
        </CardContent>
      </Card>

      {invitations.filter((inv) => inv.invitedEmail !== null).length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Email invitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invitations
              .filter((inv) => inv.invitedEmail !== null)
              .map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span>{inv.invitedEmail}</span>
                  <span className="text-xs text-muted-foreground capitalize">
                    {inv.status}
                  </span>
                </div>
              ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
