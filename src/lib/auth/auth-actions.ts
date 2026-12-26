import { AUTH_MESSAGES, mapAuthError } from "@/lib/auth/messages"
import {
  isSupabaseConfigured,
  supabase,
  supabaseEnv,
} from "@/lib/supabase/client"

/**
 * Auth actions backed by Supabase Auth.
 *
 * Only the anon (publishable) key is used here. Sessions stay in the browser
 * and are refreshed by supabase-js. When the environment values are missing,
 * each action returns a clear message and sends nothing.
 */
export type AuthActionResult =
  | { ok: true; message?: string }
  | { ok: false; message: string }

function notConfigured(): AuthActionResult {
  return {
    ok: false,
    message: supabaseEnv.problem ?? AUTH_MESSAGES.notConfigured,
  }
}

function appUrl(path: string): string {
  return `${window.location.origin}${path}`
}

export async function signInWithEmail(input: {
  email: string
  password: string
  remember: boolean
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) return notConfigured()

  const { error } = await supabase.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  })

  if (error) {
    return { ok: false, message: mapAuthError(error.message, AUTH_MESSAGES.generic) }
  }
  return { ok: true }
}

export async function signUpWithEmail(input: {
  name: string
  email: string
  password: string
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) return notConfigured()

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      // The handle_new_user trigger copies full_name into public.profiles.
      data: { full_name: input.name.trim() },
      emailRedirectTo: appUrl("/login"),
    },
  })

  if (error) {
    return { ok: false, message: mapAuthError(error.message, AUTH_MESSAGES.generic) }
  }

  // No session means the project asks users to confirm their email first.
  if (!data.session) {
    return { ok: true, message: AUTH_MESSAGES.checkEmail }
  }
  return { ok: true }
}

export async function sendPasswordResetEmail(input: {
  email: string
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) return notConfigured()

  const { error } = await supabase.auth.resetPasswordForEmail(input.email.trim(), {
    redirectTo: appUrl("/reset-password"),
  })

  if (error) {
    return { ok: false, message: mapAuthError(error.message, AUTH_MESSAGES.generic) }
  }
  return { ok: true, message: AUTH_MESSAGES.resetSent }
}

export async function updatePassword(input: {
  password: string
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) return notConfigured()

  // The reset email link opens /reset-password with a recovery session.
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { ok: false, message: AUTH_MESSAGES.resetLinkInvalid }
  }

  const { error } = await supabase.auth.updateUser({ password: input.password })

  if (error) {
    return { ok: false, message: mapAuthError(error.message, AUTH_MESSAGES.generic) }
  }
  return { ok: true, message: AUTH_MESSAGES.passwordUpdated }
}

/** Start Google OAuth. Supabase redirects the browser back to /app. */
export async function signInWithGoogle(
  redirectTo?: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) return notConfigured()

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: appUrl(redirectTo || "/app") },
  })

  if (error) {
    return { ok: false, message: mapAuthError(error.message, AUTH_MESSAGES.googleFailed) }
  }
  return { ok: true }
}

export async function signOut(): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) return { ok: true }

  const { error } = await supabase.auth.signOut()

  if (error) {
    return { ok: false, message: mapAuthError(error.message, AUTH_MESSAGES.signOutFailed) }
  }
  return { ok: true }
}
