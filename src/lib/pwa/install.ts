/*
 * PWA install prompt store.
 *
 * Chrome, Edge and other Chromium browsers fire "beforeinstallprompt" when
 * the app can be installed. The event is kept here until the user clicks
 * "Install on this device". The listener is added early in main.tsx so the
 * event is not missed.
 */

export type InstallState = {
  installed: boolean
  canPrompt: boolean
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{
    outcome: "accepted" | "dismissed"
    platform: string
  }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let initialized = false
let snapshot: InstallState = { installed: false, canPrompt: false }
const listeners = new Set<() => void>()

export function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false
  try {
    const media = window.matchMedia("(display-mode: standalone)")
    if (media.matches) return true
  } catch {
    // Some test environments do not provide matchMedia.
  }
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true
}

function refreshSnapshot(emit: boolean): void {
  const installed = isStandaloneDisplay()
  const next: InstallState = {
    installed,
    canPrompt: deferredPrompt !== null && !installed,
  }
  if (
    next.installed === snapshot.installed &&
    next.canPrompt === snapshot.canPrompt
  ) {
    return
  }
  snapshot = next
  if (!emit) return
  for (const listener of [...listeners]) listener()
}

export function initPwaInstall(): void {
  if (typeof window === "undefined" || initialized) return
  initialized = true
  refreshSnapshot(false)

  window.addEventListener("beforeinstallprompt", (event) => {
    // Stop the browser's own mini prompt. The app asks the user through the
    // Download App menu instead.
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    refreshSnapshot(true)
  })

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null
    refreshSnapshot(true)
  })

  try {
    const media = window.matchMedia("(display-mode: standalone)")
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", () => refreshSnapshot(true))
    }
  } catch {
    // Ignore browsers without matchMedia events.
  }
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getInstallSnapshot(): InstallState {
  refreshSnapshot(false)
  return snapshot
}

/** Open the browser install prompt. Returns the user's choice. */
export async function promptPwaInstall(): Promise<
  "accepted" | "dismissed" | "unavailable"
> {
  if (!deferredPrompt) return "unavailable"
  const event = deferredPrompt
  deferredPrompt = null
  refreshSnapshot(true)
  try {
    await event.prompt()
    const choice = await event.userChoice
    return choice.outcome
  } catch {
    return "unavailable"
  }
}
