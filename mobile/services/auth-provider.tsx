import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { Session, User } from "@supabase/supabase-js"
import { Platform } from "react-native"
import * as Constants from "expo-constants"
import * as Linking from "expo-linking"
import * as WebBrowser from "expo-web-browser"
import { supabase, isSupabaseConfigured, supabaseProblem } from "./supabase"
import type { Database } from "../types/database.types"
import { errorText } from "../utils/errors"
import { clearAllCaches } from "./cache"
import { clearAllLocalData } from "./offline/db"

export type Profile = Database["public"]["Tables"]["profiles"]["Row"]

type SignUpResult = { needsEmailConfirm: boolean; message?: string }

type AuthContextValue = {
  configured: boolean
  problem: string | null
  loading: boolean
  session: Session | null
  user: User | null
  profile: Profile | null
  profileLoading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<SignUpResult>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used inside AuthProvider")
  return context
}

/** Map Supabase auth errors to short sentences. */
export function mapAuthError(message?: string): string {
  const text = (message ?? "").toLowerCase()
  if (text.includes("invalid login credentials")) {
    return "Email or password is not correct."
  }
  if (text.includes("email not confirmed")) {
    return "Check your email and confirm your account before you sign in."
  }
  if (text.includes("already registered") || text.includes("user already exists")) {
    return "An account with this email already exists. Sign in instead."
  }
  if (text.includes("rate limit") || text.includes("too many")) {
    return "Too many attempts. Wait a minute and try again."
  }
  if (text.includes("weak password") || text.includes("password should be")) {
    return "Use a stronger password. Add more characters, letters and numbers."
  }
  if (text.includes("failed to fetch") || text.includes("network request failed")) {
    return "Could not reach Supabase. Check your internet connection."
  }
  return "Something went wrong. Try again."
}

/** Custom URL that opens Spendly after Google sign-in on the app. */
export const APP_AUTH_SCHEME = "com.spendly.app"
export const APP_AUTH_CALLBACK_URL = `${APP_AUTH_SCHEME}://login-callback`

export type AuthCallbackOutcome = {
  ok: boolean
  cancelled?: boolean
  error?: string
}

/** True only for this app's OAuth callback links. */
export function isAuthCallbackUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (
      parsed.protocol === `${APP_AUTH_SCHEME}:` &&
      (parsed.hostname === "login-callback" || parsed.pathname === "/login-callback")
    ) {
      return true
    }
    // Older builds used this link. The website hand-back page still sends it,
    // so accept it and keep existing installs working after an update.
    return (
      parsed.protocol === "spendly:" &&
      (parsed.hostname === "auth-callback" || parsed.pathname === "/auth-callback")
    )
  } catch {
    return false
  }
}

const exchangeCache = new Map<string, Promise<boolean>>()

/** Exchange a PKCE code once, even if Android delivers the URL twice. */
function exchangeCodeOnce(code: string): Promise<boolean> {
  const cached = exchangeCache.get(code)
  if (cached) return cached
  const run = supabase.auth
    .exchangeCodeForSession(code)
    .then(({ error }) => !error)
    .catch(() => false)
  exchangeCache.set(code, run)
  if (exchangeCache.size > 10) {
    const oldest = exchangeCache.keys().next().value
    if (typeof oldest === "string") exchangeCache.delete(oldest)
  }
  return run
}

/** Read a session from a deep link (OAuth code or recovery tokens). */
export async function completeAuthFromUrl(url: string): Promise<boolean> {
  try {
    const code = new URL(url).searchParams.get("code")
    if (code) return await exchangeCodeOnce(code)
    const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : ""
    if (hash) {
      const params = new URLSearchParams(hash)
      const access = params.get("access_token")
      const refresh = params.get("refresh_token")
      if (access && refresh) {
        const { error } = await supabase.auth.setSession({
          access_token: access,
          refresh_token: refresh,
        })
        return !error
      }
    }
  } catch {
    // Invalid link: treat as no session.
  }
  return false
}

function callbackError(url: string): AuthCallbackOutcome | null {
  const parsed = new URL(url)
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ""))
  const read = (key: string) => parsed.searchParams.get(key) ?? hash.get(key)
  const error = read("error") ?? read("error_code")
  if (!error) return null
  const description = (read("error_description") ?? "").toLowerCase()
  if (
    error === "access_denied" ||
    description.includes("cancel") ||
    description.includes("denied")
  ) {
    return { ok: false, cancelled: true, error: "Google sign-in was cancelled." }
  }
  return { ok: false, error: "Google sign-in could not finish. Try again." }
}

let pendingCallback: ((outcome: AuthCallbackOutcome) => void) | null = null

function finishPendingCallback(outcome: AuthCallbackOutcome) {
  const resolve = pendingCallback
  pendingCallback = null
  resolve?.(outcome)
}

const callbackCache = new Map<string, Promise<AuthCallbackOutcome>>()

/**
 * Validate this app's OAuth callback URL, exchange the code for a session,
 * and tell a waiting signInWithGoogle call when it finishes. Repeat
 * deliveries of the same link reuse the first result.
 */
export async function handleAuthCallbackUrl(url: string): Promise<AuthCallbackOutcome> {
  if (!isAuthCallbackUrl(url)) {
    return { ok: false, error: "Google sign-in could not finish. Try again." }
  }

  try {
    const failed = callbackError(url)
    if (failed) {
      finishPendingCallback(failed)
      return failed
    }
  } catch {
    // An unreadable URL fails at the exchange step below.
  }

  let code = ""
  try {
    code = new URL(url).searchParams.get("code") ?? ""
  } catch {
    // An unreadable URL fails at the exchange step below.
  }

  const key = code || url
  let run = callbackCache.get(key)
  if (!run) {
    run = (async (): Promise<AuthCallbackOutcome> => {
      const ok = await completeAuthFromUrl(url)
      return ok
        ? { ok: true }
        : { ok: false, error: "Google sign-in could not finish. Try again." }
    })()
    callbackCache.set(key, run)
    if (callbackCache.size > 10) {
      const oldest = callbackCache.keys().next().value
      if (typeof oldest === "string") callbackCache.delete(oldest)
    }
  }
  const outcome = await run
  finishPendingCallback(outcome)
  return outcome
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms)
    void promise.then((value) => {
      clearTimeout(timer)
      resolve(value)
    })
  })
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [profileLoading, setProfileLoading] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return
        setSession(error ? null : data.session)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setSession(null)
        setLoading(false)
      })

    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (!next) {
        setProfile(null)
        setProfileLoading(false)
      }
    })

    // Handle the Google sign-in callback on cold start and while running.
    // Other app links (email confirm, password reset) keep the old path.
    const processUrl = (url: string | null) => {
      if (!url) return
      if (isAuthCallbackUrl(url)) {
        void handleAuthCallbackUrl(url)
      } else if (url.includes("code=") || url.includes("access_token=")) {
        void completeAuthFromUrl(url)
      }
    }
    const urlSub = Linking.addEventListener("url", ({ url }) => processUrl(url))
    void Linking.getInitialURL()
      .then(processUrl)
      .catch(() => {})

    return () => {
      active = false
      data.subscription.unsubscribe()
      urlSub.remove()
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !session?.user) return

    let active = true
    const currentUser = session.user
    setProfileLoading(true)

    async function loadProfile() {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .maybeSingle()

      if (!active) return
      if (!error && data) {
        setProfile(data)
        setProfileLoading(false)
        return
      }

      const meta = currentUser.user_metadata as Record<string, unknown>
      const metaName =
        typeof meta.full_name === "string"
          ? meta.full_name
          : typeof meta.name === "string"
            ? meta.name
            : ""
      const metaAvatar =
        typeof meta.avatar_url === "string"
          ? meta.avatar_url
          : typeof meta.picture === "string"
            ? meta.picture
            : null

      const { data: created } = await supabase
        .from("profiles")
        .upsert({
          id: currentUser.id,
          full_name: metaName.trim().slice(0, 80),
          email: currentUser.email ?? null,
          avatar_url: metaAvatar,
        })
        .select("*")
        .maybeSingle()

      if (!active) return
      setProfile(created ?? null)
      setProfileLoading(false)
    }

    void loadProfile()
    return () => {
      active = false
    }
  }, [session])

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured) return
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser()
    if (!currentUser) {
      setProfile(null)
      return
    }
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle()
    setProfile(data ?? null)
  }, [])

  async function signIn(email: string, password: string) {
    if (!isSupabaseConfigured) throw new Error(supabaseProblem ?? "Supabase is not configured.")
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw new Error(mapAuthError(error.message))
  }

  async function signUp(name: string, email: string, password: string): Promise<SignUpResult> {
    if (!isSupabaseConfigured) throw new Error(supabaseProblem ?? "Supabase is not configured.")
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: Linking.createURL("/login"),
      },
    })
    if (error) throw new Error(mapAuthError(error.message))
    if (!data.session) {
      return {
        needsEmailConfirm: true,
        message:
          "Check your email to confirm your account, then sign in. The link brings you back to Spendly.",
      }
    }
    return { needsEmailConfirm: false }
  }

  async function signOut() {
    // End the Supabase session first, then remove the local SQLite copy and
    // cached group data, so a shared phone never keeps the old finance records.
    // Sign out still works offline: the local session is cleared either way.
    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut()
      } catch (error) {
        console.warn("[spendly] server sign out failed, clearing local session", error)
      }
    }
    try {
      await clearAllLocalData()
    } catch (error) {
      console.warn("[spendly] could not clear local data", error)
    }
    await clearAllCaches()
    setProfile(null)
    setProfileLoading(false)
    setSession(null)
  }

  async function resetPassword(email: string) {
    if (!isSupabaseConfigured) throw new Error(supabaseProblem ?? "Supabase is not configured.")
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL("/reset-password"),
    })
    if (error) throw new Error(mapAuthError(error.message))
  }

  async function updatePassword(password: string) {
    if (!isSupabaseConfigured) throw new Error(supabaseProblem ?? "Supabase is not configured.")
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(mapAuthError(error.message))
  }

  function webUrl(): string {
    const fromEnv = process.env.EXPO_PUBLIC_WEB_URL
    const fromConfig = Constants.default.expoConfig?.extra?.webUrl as string | undefined
    const base = (fromEnv || fromConfig || "https://spendly-liart-beta.vercel.app").trim()
    return base.replace(/\/+$/, "")
  }

  async function signInWithGoogle() {
    if (!isSupabaseConfigured) throw new Error(supabaseProblem ?? "Supabase is not configured.")

    // The Android and iOS app returns through its own deep link, so Google
    // sign-in reopens Spendly and not a web page. The web build keeps the
    // existing website callback page.
    const nativeApp = Platform.OS !== "web"
    const base = webUrl()
    const redirectTo = nativeApp ? APP_AUTH_CALLBACK_URL : `${base}/auth-callback.html`

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    })
    if (error || !data?.url) {
      throw new Error("Google sign-in could not start. Check your internet connection and try again.")
    }

    if (!nativeApp) {
      window.location.assign(data.url)
      return
    }

    let settle: ((outcome: AuthCallbackOutcome) => void) | null = null
    const callback = new Promise<AuthCallbackOutcome>((resolve) => {
      settle = resolve
      pendingCallback = resolve
    })

    try {
      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        APP_AUTH_CALLBACK_URL
      ).catch(() => null)

      if (!result) {
        throw new Error("Google sign-in could not open the browser. Try again.")
      }
      if (result.type === "success" && result.url) {
        await handleAuthCallbackUrl(result.url)
      }
      if (result.type === "cancel") {
        throw new Error("Google sign-in was cancelled.")
      }

      // Android can report the browser as dismissed when the deep link brings
      // the app back, before the URL event arrives. Wait briefly for it.
      const outcome = await withTimeout(callback, 2500)
      if (outcome) {
        if (!outcome.ok) {
          throw new Error(outcome.error ?? "Google sign-in could not finish. Try again.")
        }
        return
      }

      throw new Error(
        "Google sign-in did not finish. If a browser tab is open, tap Open Spendly. " +
          "Otherwise add " +
          APP_AUTH_CALLBACK_URL +
          " to Supabase → Authentication → Redirect URLs and try again."
      )
    } finally {
      if (settle && pendingCallback === settle) pendingCallback = null
    }
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      problem: supabaseProblem,
      loading,
      session,
      user: session?.user ?? null,
      profile,
      profileLoading,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updatePassword,
      signInWithGoogle,
      refreshProfile,
    }),
    [loading, session, profile, profileLoading, refreshProfile] // eslint-disable-line react-hooks/exhaustive-deps
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { errorText }
