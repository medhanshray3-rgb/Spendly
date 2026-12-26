import "react-native-url-polyfill/auto"
import { createClient, type SupportedStorage } from "@supabase/supabase-js"
import * as SecureStore from "expo-secure-store"
import type { Database } from "../types/database.types"

/*
 * One Supabase client for the mobile app.
 * It uses the same project, anon key and Row Level Security as the web app.
 * The session is kept in Expo SecureStore, split into small chunks because
 * Android limits one SecureStore value to about 2 KB.
 *
 * Never put a service_role key in the app. Expo bakes EXPO_PUBLIC_ values
 * into the bundle.
 */

const CHUNK_SIZE = 1800

const secureStorage: SupportedStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const countRaw = await SecureStore.getItemAsync(`${key}.chunks`)
      if (!countRaw) return SecureStore.getItemAsync(key)
      const count = Number(countRaw)
      const parts: string[] = []
      for (let i = 0; i < count; i += 1) {
        const part = await SecureStore.getItemAsync(`${key}.${i}`)
        if (part === null) return null
        parts.push(part)
      }
      return parts.join("")
    } catch {
      return null
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      if (value.length <= CHUNK_SIZE) {
        await SecureStore.setItemAsync(key, value)
        return
      }
      const parts: string[] = []
      for (let i = 0; i < value.length; i += CHUNK_SIZE) {
        parts.push(value.slice(i, i + CHUNK_SIZE))
      }
      for (let i = 0; i < parts.length; i += 1) {
        await SecureStore.setItemAsync(`${key}.${i}`, parts[i])
      }
      await SecureStore.setItemAsync(`${key}.chunks`, String(parts.length))
    } catch (error) {
      console.warn("[spendly] secure storage write failed", error)
    }
  },
  async removeItem(key: string): Promise<void> {
    try {
      const countRaw = await SecureStore.getItemAsync(`${key}.chunks`)
      if (countRaw) {
        const count = Number(countRaw)
        for (let i = 0; i < count; i += 1) {
          await SecureStore.deleteItemAsync(`${key}.${i}`)
        }
      }
      await SecureStore.deleteItemAsync(`${key}.chunks`)
      await SecureStore.deleteItemAsync(key)
    } catch {
      // Removing a missing key is fine.
    }
  },
}

function keyRole(key: string): string | null {
  if (!key.startsWith("eyJ")) return null
  try {
    const parts = key.split(".")
    if (parts.length !== 3) return null
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4)
    const payload = JSON.parse(globalThis.atob(padded)) as { role?: unknown }
    return typeof payload.role === "string" ? payload.role : null
  } catch {
    return null
  }
}

const rawUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "")
const rawKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "").trim()

function validUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:"
  } catch {
    return false
  }
}

export const supabaseProblem: string | null = !rawUrl || !rawKey
  ? "Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env.local (or the EAS build env), then rebuild."
  : keyRole(rawKey) === "service_role" ||
      rawKey.startsWith("sb_secret_")
    ? "The app is using a secret Supabase key. Remove it at once. Mobile must use the anon (publishable) key only."
    : !validUrl(rawUrl)
      ? "EXPO_PUBLIC_SUPABASE_URL is not a valid URL."
      : null

export const isSupabaseConfigured = supabaseProblem === null

export const supabase = createClient<Database>(
  rawUrl || "https://placeholder.supabase.co",
  rawKey || "placeholder-anon-key",
  {
    auth: {
      storage: secureStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  }
)
