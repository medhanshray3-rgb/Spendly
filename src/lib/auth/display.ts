import type { User } from "@supabase/supabase-js"
import type { Profile } from "@/lib/auth/auth-context"

/*
 * Small helpers that pick what to show for the signed-in user.
 * When Supabase is not configured (sample-data mode), the mock user is used.
 */

export function getDisplayName(
  profile: Profile | null,
  user: User | null,
  fallbackName: string
): string {
  const profileName = profile?.full_name?.trim()
  if (profileName) return profileName

  const meta = user?.user_metadata as
    | { full_name?: string; name?: string }
    | undefined
  const metaName = (meta?.full_name ?? meta?.name ?? "").trim()
  if (metaName) return metaName

  if (user?.email) return user.email.split("@")[0]
  return fallbackName
}

export function getDisplayEmail(
  profile: Profile | null,
  user: User | null,
  fallbackEmail: string
): string {
  return profile?.email?.trim() || user?.email || fallbackEmail
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}
