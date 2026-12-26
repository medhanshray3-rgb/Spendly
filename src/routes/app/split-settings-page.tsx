import { useEffect, useState } from "react"
import { Link, useParams, useNavigate } from "react-router-dom"
import { ArrowLeftIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  fetchGroup,
  updateGroup,
  deleteGroup,
} from "@/lib/data/split-service"

export function SplitSettingsPage() {
  const { groupId } = useParams<{ groupId: string }>()
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [purpose, setPurpose] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!groupId) return
    setLoading(true)
    fetchGroup(groupId)
      .then((g) => {
        setName(g.name)
        setDescription(g.description)
        setPurpose(g.purpose ?? "")
        setImageUrl(g.image_url ?? "")
      })
      .catch((caught) => {
        setError(caught instanceof Error ? caught.message : "Could not load.")
      })
      .finally(() => setLoading(false))
  }, [groupId])

  async function handleSave(event: React.FormEvent) {
    event.preventDefault()
    if (!groupId) return
    setSaving(true)
    try {
      await updateGroup(groupId, {
        name: name.trim(),
        description: description.trim(),
        purpose: purpose.trim(),
        imageUrl: imageUrl.trim() || null,
      })
      toast.success("Settings saved")
    } catch (caught) {
      toast.error("Could not save settings", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!groupId) return
    if (!window.confirm("Delete this group and all its expenses?")) return
    try {
      await deleteGroup(groupId)
      toast.success("Group deleted")
      navigate("/app/split")
    } catch (caught) {
      toast.error("Could not delete group", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>
  if (error) return <p className="text-sm text-destructive">{error}</p>

  return (
    <div className="space-y-5">
      <PageHeader
        title="Group settings"
        description="Update group details or delete the group."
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
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label htmlFor="name">Group name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purpose">Purpose</Label>
              <Input
                id="purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="image">Image URL (optional)</Label>
              <Input
                id="image"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-destructive">Danger zone</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">
            Deleting a group removes its expenses and settlements.
          </p>
          <Button variant="destructive" onClick={() => void handleDelete()}>
            <Trash2Icon className="size-4" />
            Delete group
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
