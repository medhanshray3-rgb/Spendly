export type DevicePlatform =
  | "windows"
  | "macos"
  | "linux"
  | "android"
  | "ios"
  | "other"

export type DeviceKind = "desktop" | "mobile" | "other"

export type NavigatorLike = {
  userAgent?: string
  platform?: string
  maxTouchPoints?: number
  userAgentData?: { platform?: string }
}

function currentNavigator(): NavigatorLike {
  if (typeof navigator === "undefined") return {}
  return navigator as NavigatorLike
}

/**
 * Find the operating system of the current device.
 * The order matters: Android user agents contain "Linux", and iPhone and
 * iPad user agents contain "Mac OS X".
 */
export function detectPlatform(nav: NavigatorLike = currentNavigator()): DevicePlatform {
  const userAgent = nav.userAgent ?? ""
  const hints = (nav.userAgentData?.platform ?? "").toLowerCase()
  const platform = (nav.platform ?? "").toLowerCase()

  // iPadOS can report a Mac desktop user agent. Touch support tells them apart.
  if (
    /iPad/i.test(userAgent) ||
    (platform === "macintel" && (nav.maxTouchPoints ?? 0) > 1)
  ) {
    return "ios"
  }

  // Browser platform hints are the most reliable source when present.
  if (hints === "ios") return "ios"
  if (hints === "android") return "android"
  if (hints === "windows") return "windows"
  if (hints === "macos") return "macos"
  if (hints === "linux") return "linux"

  if (/iPhone|iPod/i.test(userAgent)) return "ios"
  if (/Android/i.test(userAgent)) return "android"
  if (
    /Windows NT|Win64|Win32|WOW64/i.test(userAgent) ||
    platform === "win32" ||
    platform === "win64"
  ) {
    return "windows"
  }
  if (
    /Macintosh|Mac OS X/i.test(userAgent) ||
    platform === "macintel" ||
    platform === "macppc"
  ) {
    return "macos"
  }
  if (
    (/Linux/i.test(userAgent) && !/CrOS/i.test(userAgent)) ||
    platform.startsWith("linux")
  ) {
    return "linux"
  }
  return "other"
}

export function detectDeviceKind(platform: DevicePlatform): DeviceKind {
  if (platform === "windows" || platform === "macos" || platform === "linux") {
    return "desktop"
  }
  if (platform === "android" || platform === "ios") return "mobile"
  return "other"
}
