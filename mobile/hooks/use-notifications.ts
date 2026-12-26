import { useCallback, useEffect, useState } from "react"
import { AppState } from "react-native"
import { useAuth } from "../services/auth-provider"
import { supabase, isSupabaseConfigured } from "../services/supabase"
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  type AppNotification,
} from "../services/notification-service"
import { loadCache, saveCache } from "../services/cache"
import { errorText } from "../utils/errors"

let channelSeq = 0

export function useNotifications() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [fromCache, setFromCache] = useState(false)

  const load = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!userId) {
        setNotifications([])
        setError(null)
        setLoading(false)
        return
      }
      if (!isSupabaseConfigured) {
        setNotifications([])
        setError(null)
        setLoading(false)
        return
      }
      if (!options?.silent) setLoading(true)
      try {
        const list = await fetchNotifications(userId)
        setNotifications(list)
        setError(null)
        setFromCache(false)
        void saveCache(`notifications:${userId}`, list)
      } catch (caught) {
        const cached = await loadCache<AppNotification[]>(`notifications:${userId}`)
        if (cached) {
          setNotifications(cached.data)
          setFromCache(true)
          setError(null)
        } else if (!options?.silent) {
          setError(errorText(caught, "Could not load notifications."))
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

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return
    let channel: ReturnType<typeof supabase.channel> | null = null
    try {
      channelSeq += 1
      channel = supabase
        .channel(`mobile-notifications:${userId}:${channelSeq}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          () => void load({ silent: true })
        )
        .subscribe()
    } catch {
      channel = null
    }

    const timer = setInterval(() => {
      if (AppState.currentState === "active") void load({ silent: true })
    }, 30_000)

    return () => {
      clearInterval(timer)
      if (channel) void supabase.removeChannel(channel)
    }
  }, [userId, load])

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

  const unreadCount = notifications.filter((n) => !n.readAt).length

  return {
    notifications,
    loading,
    error,
    fromCache,
    unreadCount,
    markRead,
    markAllRead,
    remove,
    reload: () => load(),
  }
}
