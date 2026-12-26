import { supabase } from "@/lib/supabase/client"
import type { Database } from "@/lib/supabase/database.types"

type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"]
export type NotificationType = Database["public"]["Enums"]["notification_type"]

export type AppNotification = {
  id: string
  userId: string
  type: string
  title: string
  body: string
  data: Record<string, unknown>
  readAt: string | null
  createdAt: string
}

function fail(error: unknown, fallback: string): never {
  const message = error instanceof Error ? error.message : fallback
  throw new Error(message || fallback)
}

function mapRow(r: NotificationRow): AppNotification {
  return {
    id: r.id,
    userId: r.user_id,
    type: r.type,
    title: r.title,
    body: r.body,
    data: (r.data ?? {}) as Record<string, unknown>,
    readAt: r.read_at,
    createdAt: r.created_at,
  }
}

export async function fetchNotifications(userId: string): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50)
  if (error) fail(error, "Could not load notifications.")
  return ((data ?? []) as NotificationRow[]).map(mapRow)
}

/**
 * True when the user already has a notification of this type since the given
 * time. Used to stop repeated budget warnings in the same day or month.
 */
export async function hasNotificationSince(input: {
  userId: string
  type: NotificationType
  sinceISO: string
  data?: Record<string, string>
}): Promise<boolean> {
  let query = supabase
    .from("notifications")
    .select("id")
    .eq("user_id", input.userId)
    .eq("type", input.type)
    .gte("created_at", input.sinceISO)
    .limit(1)
  if (input.data) query = query.contains("data", input.data)
  const { data, error } = await query
  if (error) return false
  return (data ?? []).length > 0
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
  if (error) fail(error, "Could not mark as read.")
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null)
  if (error) fail(error, "Could not mark all as read.")
}

export async function deleteNotification(id: string): Promise<void> {
  const { error } = await supabase.from("notifications").delete().eq("id", id)
  if (error) fail(error, "Could not delete notification.")
}

export async function createNotification(input: {
  userId: string
  type: NotificationType
  title: string
  body?: string
  data?: Record<string, unknown>
}): Promise<string> {
  const { data, error } = await supabase.rpc("create_notification", {
    p_user_id: input.userId,
    p_type: input.type,
    p_title: input.title,
    p_body: input.body ?? "",
    p_data: input.data ?? {},
  })
  if (error) fail(error, "Could not create notification.")
  return data as string
}

/**
 * Send one notification to every other member of a group.
 *
 * The database function checks each member's "Shared activity" switch, so a
 * user who turned it off gets no alert. If migration 14 is not applied yet,
 * the function is missing and the browser falls back to one call per member.
 */
export async function notifyGroupMembers(input: {
  groupId: string
  type: NotificationType
  title: string
  body?: string
  data?: Record<string, unknown>
  /** Member ids used only when the database function is not available. */
  fallbackMemberIds?: string[]
}): Promise<void> {
  const { error } = await supabase.rpc("notify_group_members", {
    p_group_id: input.groupId,
    p_type: input.type,
    p_title: input.title,
    p_body: input.body ?? "",
    p_data: input.data ?? {},
  })
  if (!error) return

  const fallbackIds = input.fallbackMemberIds ?? []
  if (fallbackIds.length === 0) fail(error, "Could not send notifications.")
  for (const userId of fallbackIds) {
    await createNotification({
      userId,
      type: input.type,
      title: input.title,
      body: input.body,
      data: input.data,
    })
  }
}
