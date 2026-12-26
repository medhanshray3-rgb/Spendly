import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/supabase/database.types"
import { readSupabaseEnv } from "@/lib/supabase/env"

/*
 * One shared Supabase client for the browser.
 * Uses the anon (publishable) key only. Row Level Security decides what each
 * signed-in user can read and write.
 *
 * When the environment values are missing the app keeps working with its
 * sample data, and auth actions return a clear "not configured" message.
 */

export const supabaseEnv = readSupabaseEnv()
export const isSupabaseConfigured = supabaseEnv.configured

export const supabase = createClient<Database>(
  supabaseEnv.url || "https://placeholder.supabase.co",
  supabaseEnv.anonKey || "placeholder-anon-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
)
