/*
 * Supabase environment settings for the browser.
 *
 * Vite exposes only variables whose name starts with VITE_ to frontend code.
 * The anon (publishable) key is safe in the browser because Row Level Security
 * protects every table. The service role (secret) key must never be placed in
 * a VITE_ variable: it bypasses RLS. Keep it on a server only.
 */

export type SupabaseEnv = {
  url: string
  anonKey: string
  /** True when both values exist and look safe to use in the browser. */
  configured: boolean
  /** What to fix when configured is false. */
  problem: string | null
}

export const SUPABASE_ENV_PROBLEM = {
  missing:
    "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local for local use, or to your host's environment variables (Vercel), then rebuild.",
  serviceRole:
    "VITE_SUPABASE_ANON_KEY holds a service role key. Remove it at once. The browser must use the anon (publishable) key only.",
  badUrl: "VITE_SUPABASE_URL is not a valid URL.",
} as const

/** Read the "role" claim from a Supabase JWT key, or null for non-JWT keys. */
export function getSupabaseKeyRole(key: string): string | null {
  const parts = key.split(".")
  if (parts.length !== 3) return null

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4)
    const payload: unknown = JSON.parse(atob(padded))
    if (typeof payload !== "object" || payload === null) return null
    const role = (payload as Record<string, unknown>).role
    return typeof role === "string" ? role : null
  } catch {
    return null
  }
}

export function readSupabaseEnv(): SupabaseEnv {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, "")
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim()

  if (!url || !anonKey) {
    return {
      url,
      anonKey: "",
      configured: false,
      problem: SUPABASE_ENV_PROBLEM.missing,
    }
  }

  if (getSupabaseKeyRole(anonKey) === "service_role") {
    return {
      url,
      anonKey: "",
      configured: false,
      problem: SUPABASE_ENV_PROBLEM.serviceRole,
    }
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("bad protocol")
    }
  } catch {
    return {
      url,
      anonKey,
      configured: false,
      problem: SUPABASE_ENV_PROBLEM.badUrl,
    }
  }

  return { url, anonKey, configured: true, problem: null }
}
