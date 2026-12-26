import { createContext, useContext } from "react"
import type { Session, User } from "@supabase/supabase-js"
import type { Database } from "@/lib/supabase/database.types"

export type Profile = Database["public"]["Tables"]["profiles"]["Row"]

export type AuthContextValue = {
  /** False when the Supabase env values are missing or unsafe. */
  configured: boolean
  /** True while the first session check is still running. */
  loading: boolean
  session: Session | null
  user: User | null
  profile: Profile | null
  profileLoading: boolean
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

/** Read the session and profile of the signed-in user. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider")
  }
  return context
}
