/** Friendly messages for the auth actions. */
export const AUTH_MESSAGES = {
  notConfigured:
    "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart the dev server.",
  serviceRoleKey:
    "The Supabase key in this app is a service role key. Remove it. Use the anon (publishable) key only.",
  generic: "Something went wrong. Try again.",
  invalidCredentials: "Email or password is not correct.",
  emailNotConfirmed:
    "Check your email and confirm your account before you sign in.",
  emailTaken: "An account with this email already exists. Sign in instead.",
  weakPassword:
    "Use a stronger password. Add more characters, letters and numbers.",
  rateLimited: "Too many attempts. Wait a minute and try again.",
  checkEmail:
    "Check your email to confirm your account, then sign in. The link brings you back to Spendly.",
  resetSent:
    "If an account exists for this email, a reset link is on the way. Check your inbox.",
  resetLinkInvalid:
    "This reset link is invalid or has expired. Request a new link.",
  passwordUpdated: "Password updated. You can now sign in with your new password.",
  googleFailed: "Google sign-in could not start. Try again.",
  signOutFailed: "Sign out failed. Try again.",
} as const

/** Turn a Supabase auth error message into a short, clear sentence. */
export function mapAuthError(
  message: string | undefined,
  fallback: string
): string {
  const text = (message ?? "").toLowerCase()

  if (text.includes("invalid login credentials")) {
    return AUTH_MESSAGES.invalidCredentials
  }
  if (text.includes("email not confirmed")) {
    return AUTH_MESSAGES.emailNotConfirmed
  }
  if (
    text.includes("already registered") ||
    text.includes("already been registered") ||
    text.includes("user already exists")
  ) {
    return AUTH_MESSAGES.emailTaken
  }
  if (text.includes("rate limit") || text.includes("too many")) {
    return AUTH_MESSAGES.rateLimited
  }
  if (text.includes("weak password") || text.includes("password should be")) {
    return AUTH_MESSAGES.weakPassword
  }
  if (text.includes("session missing") || text.includes("session not found")) {
    return AUTH_MESSAGES.resetLinkInvalid
  }
  if (text.includes("invalid api key") || text.includes("no api key")) {
    return "The Supabase anon key is not valid. Check VITE_SUPABASE_ANON_KEY in .env.local."
  }
  if (text.includes("failed to fetch") || text.includes("networkerror")) {
    return "Could not reach Supabase. Check your internet connection and VITE_SUPABASE_URL."
  }

  return fallback
}
