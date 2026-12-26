import { BellIcon, CheckIcon, LoaderCircleIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { formatDistanceToNow } from "date-fns"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useNotifications } from "@/components/notifications/use-notifications"

export function NotificationsPage() {
  const {
    notifications,
    loading,
    error,
    unreadCount,
    markRead,
    markAllRead,
    remove,
    reload,
    browserPermission,
    enableBrowserNotifications,
  } = useNotifications()

  async function runAction(action: () => Promise<void>, failure: string) {
    try {
      await action()
    } catch (caught) {
      toast.error(failure, {
        description:
          caught instanceof Error && caught.message
            ? caught.message
            : "Please try again.",
      })
    }
  }

  async function handleEnableBrowserAlerts() {
    const result = await enableBrowserNotifications()
    if (result === "granted") {
      toast.success("Browser alerts are on", {
        description: "New alerts also show on this device while Spendly is open.",
      })
    } else if (result === "denied") {
      toast.error("Browser alerts are blocked", {
        description: "Allow notifications for this site in your browser settings.",
      })
    } else if (result === "unsupported") {
      toast.error("This browser cannot show alerts")
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Budget alerts, group activity and settlement updates."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {browserPermission === "default" ? (
              <Button
                variant="outline"
                onClick={() => void handleEnableBrowserAlerts()}
              >
                <BellIcon />
                Enable browser alerts
              </Button>
            ) : null}
            {browserPermission === "granted" ? (
              <span className="text-xs text-muted-foreground">
                Browser alerts are on
              </span>
            ) : null}
            {browserPermission === "denied" ? (
              <span className="text-xs text-muted-foreground">
                Browser alerts are blocked in this browser.
              </span>
            ) : null}
            {unreadCount > 0 ? (
              <Button
                variant="outline"
                onClick={() =>
                  void runAction(markAllRead, "Could not mark all as read")
                }
              >
                Mark all as read
              </Button>
            ) : null}
          </div>
        }
      />
      {loading ? (
        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-xl border border-border bg-card px-4 py-14 text-sm text-muted-foreground"
        >
          <LoaderCircleIcon
            className="size-4 animate-spin text-primary"
            aria-hidden="true"
          />
          Loading notifications…
        </div>
      ) : error ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center text-sm">
            <p className="text-destructive">{error}</p>
            <Button variant="outline" onClick={() => void reload()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={BellIcon}
          title="No notifications yet"
          description="Budget alerts, group activity and settlement updates show here."
        />
      ) : (
        <Card>
          <CardContent className="space-y-2 pt-4">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-3 rounded-md border p-3 text-sm ${
                  n.readAt ? "opacity-70" : "bg-muted/30"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium">{n.title}</p>
                  {n.body ? (
                    <p className="text-xs text-muted-foreground">{n.body}</p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(n.createdAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
                <div className="flex gap-1">
                  {!n.readAt ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Mark as read"
                      title="Mark as read"
                      onClick={() =>
                        void runAction(
                          () => markRead(n.id),
                          "Could not mark as read"
                        )
                      }
                    >
                      <CheckIcon className="size-4" />
                    </Button>
                  ) : null}
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete notification"
                    title="Delete notification"
                    onClick={() =>
                      void runAction(
                        () => remove(n.id),
                        "Could not delete notification"
                      )
                    }
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
