/**
 * True when the app runs inside the Tauri desktop shell.
 * The frontend is the same for the website and the desktop app. This check
 * lets the UI adapt when it runs as a desktop program.
 */
export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false
  const probe = window as Window & {
    __TAURI_INTERNALS__?: unknown
    __TAURI__?: unknown
  }
  return Boolean(probe.__TAURI_INTERNALS__ || probe.__TAURI__)
}
