import type { AppNotification } from "@/lib/data/notification-service"

/*
 * Browser alerts for Spendly.
 *
 * While the app is open in a browser tab, new notifications also show as
 * system alerts on desktop and on Android. This needs the user's permission
 * and a small service worker (public/sw.js), because mobile browsers do not
 * allow `new Notification()` from a page.
 */

export type BrowserNotificationPermission =
  | "unsupported"
  | "default"
  | "granted"
  | "denied"

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported"
  }
  return Notification.permission
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration("/")
    if (existing) return existing
    return await navigator.serviceWorker.register("/sw.js")
  } catch {
    return null
  }
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported"
  }
  try {
    const result = await Notification.requestPermission()
    if (result === "granted") await getRegistration()
    return result
  } catch {
    return getBrowserNotificationPermission()
  }
}

export async function showBrowserNotification(
  notification: AppNotification
): Promise<void> {
  if (getBrowserNotificationPermission() !== "granted") return
  const options: NotificationOptions = {
    body: notification.body,
    tag: notification.id,
    icon: "/favicon.svg",
    data: { url: "/app/notifications" },
  }
  try {
    const registration = await getRegistration()
    if (registration) {
      await registration.showNotification(notification.title, options)
      return
    }
    new Notification(notification.title, options)
  } catch {
    // Browser alerts are an extra. Never break the app when they fail.
  }
}
