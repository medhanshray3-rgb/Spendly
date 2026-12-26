import { useCallback, useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { isSupabaseConfigured, supabase } from "@/lib/supabase/client"
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  type AppNotification,
} from "@/lib/data/notification-service"
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showBrowserNotification,
  type BrowserNotificationPermission,
} from "@/lib/notifications/browser"

const POLL_MS = 30_000

// Shared between the bell in the top bar and the Notifications page, so one
// new alert shows one browser notification and no alert is shown twice.
let seenForUser: string | null = null
let seenInitialized = false
const seenIds = new Set<string>()

// Each hook copy needs its own realtime channel. Supabase returns the same
// channel for the same name, and adding a callback after subscribe() throws.
let channelSeq = 0

function errorText(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Could not load notifications."
}

export function useNotifications() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [browserPermission, setBrowserPermission] =
    useState<BrowserNotificationPermission>(() =>
      getBrowserNotificationPermission()
    )

  const load = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!userId) {
        seenForUser = null
        seenInitialized = false
        seenIds.clear()
        setNotifications([])
        setError(null)
        setLoading(false)
        return
      }

      if (!options?.silent) setLoading(true)
      try {
        if (!isSupabaseConfigured) {
          setNotifications([])
          setError(null)
          return
        }
        const list = await fetchNotifications(userId)
        setNotifications(list)
        setError(null)

        if (seenForUser !== userId || !seenInitialized) {
          seenForUser = userId
          seenInitialized = true
          seenIds.clear()
          for (const item of list) seenIds.add(item.id)
        } else {
          const fresh = list.filter(
            (item) => !item.readAt && !seenIds.has(item.id)
          )
          if (
            fresh.length > 0 &&
            getBrowserNotificationPermission() === "granted"
          ) {
            for (const item of fresh.slice(0, 3)) {
              void showBrowserNotification(item)
            }
          }
          for (const item of list) seenIds.add(item.id)
        }
      } catch (caught) {
        if (!options?.silent) {
          setError(errorText(caught))
          setNotifications([])
        }
      } finally {
        setLoading(false)
      }
    },
    [userId]
  )

  useEffect(() => {
    void load()
  }, [load])

  // Live delivery: listen for database changes, then fall back to polling.
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return

    let channel: ReturnType<typeof supabase.channel> | null = null
    try {
      channelSeq += 1
      channel = supabase
        .channel(`notifications:${userId}:${channelSeq}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          () => {
            void load({ silent: true })
          }
        )
        .subscribe()
    } catch {
      // Realtime is an extra. Polling below still refreshes the list.
      channel = null
    }

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void load({ silent: true })
    }
    const timer = window.setInterval(refreshIfVisible, POLL_MS)
    document.addEventListener("visibilitychange", refreshIfVisible)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refreshIfVisible)
      if (channel) void supabase.removeChannel(channel)
    }
  }, [userId, load])

  const unreadCount = notifications.filter((n) => !n.readAt).length

  async function markRead(id: string) {
    await markNotificationRead(id)
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, readAt: new Date().toISOString() } : n
      )
    )
  }

  async function markAllRead() {
    if (!userId) return
    await markAllNotificationsRead(userId)
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))
    )
  }

  async function remove(id: string) {
    await deleteNotification(id)
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }

  const enableBrowserNotifications = useCallback(async () => {
    const result = await requestBrowserNotificationPermission()
    setBrowserPermission(result)
    return result
  }, [])

  return {
    notifications,
    loading,
    error,
    unreadCount,
    markRead,
    markAllRead,
    remove,
    reload: load,
    browserPermission,
    enableBrowserNotifications,
  }
}
