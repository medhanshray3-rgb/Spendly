import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { Session } from "@supabase/supabase-js"
import {
  AuthContext,
  type AuthContextValue,
  type Profile,
} from "@/lib/auth/auth-context"
import { isSupabaseConfigured, supabase } from "@/lib/supabase/client"
import { clearOfflineData } from "@/lib/offline/idb"

type UserMetadata = {
  full_name?: string
  name?: string
  avatar_url?: string
  picture?: string
  photo?: string
}

type ProfileState = {
  userId: string
  profile: Profile | null
}

/**
 * Holds the Supabase session and the user's profile row for the whole app.
 * When Supabase is not configured the app stays in sample-data mode.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profileState, setProfileState] = useState<ProfileState | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [profileLoading, setProfileLoading] = useState(false)

  // Load the stored session once and listen for sign-in, sign-out and refresh.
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
      .catch((caught) => {
        // A network error must not leave the app on the loading screen.
        console.error("[spendly/auth] session check failed", caught)
        if (!active) return
        setSession(null)
        setLoading(false)
      })

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) setProfileLoading(false)
      // Remove OAuth tokens from the address bar after a successful redirect,
      // so they are not left in the URL or browser history.
      if (
        event === "SIGNED_IN" &&
        typeof window !== "undefined" &&
        window.location.hash.includes("access_token")
      ) {
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname + window.location.search
        )
      }
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  // Load the profile row when the user changes. The on_auth_user_created
  // trigger creates it on sign-up. The upsert below is a safe fallback for
  // accounts created before the trigger existed.
  useEffect(() => {
    if (!isSupabaseConfigured || !session?.user) return

    let active = true
    const currentUser = session.user

    async function loadProfile() {
      setProfileLoading(true)

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .maybeSingle()

      if (!active) return

      const meta = currentUser.user_metadata as UserMetadata
      const metaName = (meta.full_name ?? meta.name ?? "").trim().slice(0, 80)
      const metaAvatar = meta.avatar_url ?? meta.picture ?? meta.photo ?? null

      if (!error && data) {
        // Fill in name or avatar from the provider when the stored row is
        // missing them (for example after a Google sign-in).
        const updates: { full_name?: string; avatar_url?: string } = {}
        if (!data.full_name?.trim() && metaName) updates.full_name = metaName
        if (!data.avatar_url && metaAvatar) updates.avatar_url = metaAvatar
        if (Object.keys(updates).length > 0) {
          const { data: updated } = await supabase
            .from("profiles")
            .update(updates)
            .eq("id", currentUser.id)
            .select("*")
            .maybeSingle()
          if (active) {
            setProfileState({
              userId: currentUser.id,
              profile: updated ?? { ...data, ...updates },
            })
            setProfileLoading(false)
          }
          return
        }
        if (active) {
          setProfileState({ userId: currentUser.id, profile: data })
          setProfileLoading(false)
        }
        return
      }

      const { data: created } = await supabase
        .from("profiles")
        .upsert({
          id: currentUser.id,
          full_name: metaName,
          email: currentUser.email ?? null,
          avatar_url: metaAvatar,
        })
        .select("*")
        .maybeSingle()

      if (!active) return
      setProfileState({ userId: currentUser.id, profile: created ?? null })
      setProfileLoading(false)
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [session])

  const userId = session?.user.id ?? null
  // A profile from a previous user is ignored at once, without an extra render.
  const profile =
    profileState && profileState.userId === userId ? profileState.profile : null

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured) return

    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser()

    if (!currentUser) {
      setProfileState(null)
      return
    }

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle()

    setProfileState({ userId: currentUser.id, profile: data ?? null })
  }, [])

  const signOut = useCallback(async () => {
    // Remove the local financial snapshot, pending changes and cached groups
    // before the session ends, so the next user of this device sees none.
    try {
      await clearOfflineData()
    } catch (caught) {
      console.warn("[spendly/auth] could not clear local data", caught)
    }
    if (isSupabaseConfigured) {
      await supabase.auth.signOut()
    }
    setProfileState(null)
    setProfileLoading(false)
    setSession(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      loading,
      session,
      user: session?.user ?? null,
      profile,
      profileLoading,
      refreshProfile,
      signOut,
    }),
    [loading, session, profile, profileLoading, refreshProfile, signOut]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
