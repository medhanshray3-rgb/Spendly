import type { DevicePlatform } from "./platform.ts"
import { ANDROID_RELEASE } from "./android-release.ts"

export type DownloadId = "windows" | "macos" | "linux" | "android" | "ios"

export type DownloadGroup = "desktop" | "mobile"

export type NativeDownload = {
  id: DownloadId
  group: DownloadGroup
  name: string
  format: string
  description: string
  /**
   * Real installer URL. Keep this null until a native build is published.
   * A null value shows "Coming soon" and no link is rendered.
   */
  downloadUrl: string | null
}

/*
 * Native app downloads.
 * Only add a URL after the installer or store listing is live. The menu shows
 * "Coming soon" for every entry without a real https URL.
 */
export const NATIVE_DOWNLOADS: readonly NativeDownload[] = [
  {
    id: "windows",
    group: "desktop",
    name: "Windows",
    format: ".exe",
    description: "Install Spendly as a Windows program.",
    downloadUrl: null,
  },
  {
    id: "macos",
    group: "desktop",
    name: "macOS",
    format: ".dmg",
    description: "Install Spendly on your Mac.",
    downloadUrl: null,
  },
  {
    id: "linux",
    group: "desktop",
    name: "Linux",
    format: ".AppImage",
    description: "Run Spendly as a portable Linux app.",
    downloadUrl: null,
  },
  {
    id: "android",
    group: "mobile",
    name: "Android",
    format: ".apk",
    description: "Download the Spendly APK and install it directly on your phone.",
    downloadUrl: ANDROID_RELEASE.downloadPath,
  },
  {
    id: "ios",
    group: "mobile",
    name: "iOS",
    format: "App Store / TestFlight",
    description: "Get the iPhone and iPad app from the App Store or TestFlight.",
    downloadUrl: null,
  },
]

/**
 * True only when a real download URL is set: an https URL, or a same-site
 * file in /downloads/ (the signed Android APK).
 */
export function isDownloadAvailable(download: NativeDownload): boolean {
  return (
    typeof download.downloadUrl === "string" &&
    (download.downloadUrl.startsWith("https://") ||
      download.downloadUrl.startsWith("/downloads/"))
  )
}

export function downloadStatusLabel(download: NativeDownload): string {
  return isDownloadAvailable(download) ? "Download" : "Coming soon"
}

export function downloadsByGroup(group: DownloadGroup): NativeDownload[] {
  return NATIVE_DOWNLOADS.filter((download) => download.group === group)
}

export function isThisPlatform(
  platform: DevicePlatform,
  downloadId: DownloadId
): boolean {
  return platform === downloadId
}
