import type { ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { LoaderCircleIcon } from "lucide-react"
import { useAuth } from "@/lib/auth/auth-context"
import { Logo } from "@/components/shared/logo"

function readOAuthError(): string | null {
  if (typeof window === "undefined") return null
  const rawHash = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash
  const rawSearch = window.location.search.startsWith("?")
    ? window.location.search.slice(1)
    : window.location.search
  const params = new URLSearchParams(rawHash || rawSearch)
  const error = params.get("error") ?? params.get("error_code")
  const description = params.get("error_description")
  if (!error && !description) return null
  if (error === "access_denied") {
    return "Google sign-in was cancelled."
  }
  if (description) {
    return description.replace(/\+/g, " ")
  }
  return "Google sign-in could not finish. Try again."
}

/**
 * Guard for signed-in pages.
 * When Supabase is configured, a visitor without a session is sent to /login.
 * When Supabase is not configured, the app keeps its sample-data mode open.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { configured, loading, session } = useAuth()
  const location = useLocation()

  if (!configured) return <>{children}</>

  if (loading) {
    return (
      <div
        role="status"
        className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background text-foreground"
      >
        <Logo />
        <LoaderCircleIcon
          className="size-5 animate-spin text-primary"
          aria-hidden="true"
        />
        <p className="text-sm text-muted-foreground">Checking your session…</p>
      </div>
    )
  }

  if (!session) {
    const oauthError = readOAuthError()
    if (oauthError) {
      try {
        sessionStorage.setItem("spendly.auth_error", oauthError)
      } catch {
        // ignore storage errors
      }
      if (typeof window !== "undefined") {
        window.history.replaceState({}, document.title, "/login")
      }
      return <Navigate to="/login" replace />
    }
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}
