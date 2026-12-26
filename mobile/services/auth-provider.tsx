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

/** Read a session from a deep link (OAuth code or recovery tokens). */
export async function completeAuthFromUrl(url: string): Promise<boolean> {
  try {
    const code = new URL(url).searchParams.get("code")
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      return !error
    }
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

    // Handle session tokens that open the app from a deep link.
    const urlSub = Linking.addEventListener("url", ({ url }) => {
      if (url.includes("code=") || url.includes("access_token=")) {
        void completeAuthFromUrl(url)
      }
    })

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
    // Use a page on the already-allowlisted web domain (not a custom scheme)
    // so Supabase never falls back to the Site URL and the user is not sent
    // to the web app's login page. The page is static HTML, so the web client
    // does not race to consume the code before the mobile client does.
    const base = webUrl()
    const redirectTo = `${base}/auth-callback.html`
    // The in-app browser watches for the app's custom scheme, which the
    // callback page redirects to. Watching the HTTPS URL does not close the
    // tab reliably on Android.
    const appRedirect = Linking.createURL("/auth-callback")
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    })
    if (error || !data?.url) throw new Error("Google sign-in could not start. Try again.")
    const result = await WebBrowser.openAuthSessionAsync(data.url, appRedirect)
    if (result.type !== "success" || !result.url) {
      throw new Error(
        "Google sign-in could not finish. Open Supabase → Authentication → URL Configuration and add " +
          base +
          "/** and " +
          base +
          "/auth-callback.html to Redirect URLs, then try again."
      )
    }
    const ok = await completeAuthFromUrl(result.url)
    if (!ok) throw new Error("Google sign-in could not finish. Try again.")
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
