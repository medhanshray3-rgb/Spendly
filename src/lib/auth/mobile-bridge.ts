/**
 * Hand-back helper for Android Google sign-in.
 *
 * The app asks Supabase to return to com.spendly.app://login-callback. If
 * Supabase does not allow that URL, it falls back to the website Site URL
 * (the root page) with the PKCE code in the query string. This helper turns
 * that root-page result into the app deep link.
 *
 * The website uses the implicit flow, so its results arrive in the URL hash
 * on /app, /login or /join paths. Those are left alone.
 */
export const MOBILE_APP_CALLBACK_URL = "com.spendly.app://login-callback"

export type MobileAuthBridge = {
  target: string
  errorMessage: string | null
}

type LocationLike = Pick<Location, "pathname" | "search" | "hash">

function hasWebsitePkceFlow(): boolean {
  if (typeof window === "undefined") return false
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key && key.endsWith("-code-verifier")) return true
    }
  } catch {
    // Blocked storage cannot hold a website PKCE flow.
  }
  return false
}

export function getMobileAuthBridge(
  location: LocationLike = window.location
): MobileAuthBridge | null {
  if (location.pathname !== "/" && location.pathname !== "/index.html") return null

  const search = location.search.startsWith("?") ? location.search : ""
  const hash = location.hash.startsWith("#") ? location.hash : ""
  const params = new URLSearchParams(search)

  const code = params.get("code")
  const error = params.get("error")
  const errorCode = params.get("error_code")
  const description = (params.get("error_description") ?? "").toLowerCase()

  // Only forward a real PKCE result or a real OAuth error.
  if (!code && !errorCode && !(error && description)) return null
  if (hasWebsitePkceFlow()) return null

  const cancelled =
    error === "access_denied" ||
    errorCode === "access_denied" ||
    description.includes("cancel") ||
    description.includes("denied")

  return {
    target: MOBILE_APP_CALLBACK_URL + search + hash,
    errorMessage: code
      ? null
      : cancelled
        ? "Google sign-in was cancelled."
        : "Google sign-in could not finish. Try again.",
  }
}
