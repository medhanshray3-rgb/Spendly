import assert from "node:assert/strict"
import test from "node:test"
import {
  detectDeviceKind,
  detectPlatform,
  type NavigatorLike,
} from "./platform.ts"
import {
  NATIVE_DOWNLOADS,
  downloadStatusLabel,
  downloadsByGroup,
  isDownloadAvailable,
  isThisPlatform,
  type NativeDownload,
} from "./downloads.ts"

const WINDOWS_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const MAC_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"
const LINUX_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"

function nav(overrides: NavigatorLike): NavigatorLike {
  return { userAgent: "", platform: "", maxTouchPoints: 0, ...overrides }
}

test("detects desktop operating systems", () => {
  assert.equal(detectPlatform(nav({ userAgent: WINDOWS_UA })), "windows")
  assert.equal(detectPlatform(nav({ userAgent: MAC_UA })), "macos")
  assert.equal(detectPlatform(nav({ userAgent: LINUX_UA })), "linux")

  assert.equal(
    detectPlatform(nav({ userAgent: WINDOWS_UA, userAgentData: { platform: "Windows" } })),
    "windows"
  )
  assert.equal(
    detectPlatform(nav({ userAgent: "", platform: "MacIntel", maxTouchPoints: 0 })),
    "macos"
  )
})

test("detects phones and tablets", () => {
  assert.equal(detectPlatform(nav({ userAgent: ANDROID_UA })), "android")
  assert.equal(detectPlatform(nav({ userAgent: IPHONE_UA })), "ios")
  assert.equal(
    detectPlatform(
      nav({
        userAgent:
          "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      })
    ),
    "ios"
  )
  // iPadOS in desktop mode reports a Mac user agent but has touch points.
  assert.equal(
    detectPlatform(
      nav({ userAgent: MAC_UA, platform: "MacIntel", maxTouchPoints: 5 })
    ),
    "ios"
  )
  assert.equal(
    detectPlatform(
      nav({ userAgent: ANDROID_UA, userAgentData: { platform: "Android" } })
    ),
    "android"
  )
})

test("uses user agent hints and falls back to other", () => {
  assert.equal(
    detectPlatform(nav({ userAgent: WINDOWS_UA, userAgentData: { platform: "macOS" } })),
    "macos"
  )
  assert.equal(
    detectPlatform(nav({ userAgent: MAC_UA, userAgentData: { platform: "iOS" } })),
    "ios"
  )
  assert.equal(
    detectPlatform(
      nav({ userAgent: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36" })
    ),
    "other"
  )
  assert.equal(detectPlatform(nav({})), "other")
})

test("maps platforms to desktop and mobile groups", () => {
  assert.equal(detectDeviceKind("windows"), "desktop")
  assert.equal(detectDeviceKind("macos"), "desktop")
  assert.equal(detectDeviceKind("linux"), "desktop")
  assert.equal(detectDeviceKind("android"), "mobile")
  assert.equal(detectDeviceKind("ios"), "mobile")
  assert.equal(detectDeviceKind("other"), "other")
})

test("download list covers every platform with clear labels", () => {
  assert.deepEqual(
    NATIVE_DOWNLOADS.map((item) => item.id),
    ["windows", "macos", "linux", "android", "ios"]
  )
  const formats = Object.fromEntries(
    NATIVE_DOWNLOADS.map((item) => [item.id, item.format])
  )
  assert.equal(formats.windows, ".exe")
  assert.equal(formats.macos, ".dmg")
  assert.equal(formats.linux, ".AppImage")
  assert.equal(formats.android, ".apk")
  assert.equal(formats.ios, "App Store / TestFlight")

  assert.deepEqual(
    downloadsByGroup("desktop").map((item) => item.id),
    ["windows", "macos", "linux"]
  )
  assert.deepEqual(
    downloadsByGroup("mobile").map((item) => item.id),
    ["android", "ios"]
  )

  for (const item of NATIVE_DOWNLOADS) {
    assert.ok(item.description.length > 10, `${item.id} needs a description`)
    // No placeholder links: either no URL yet, a real https URL, or the
    // same-site APK in /downloads/.
    assert.ok(
      item.downloadUrl === null ||
        item.downloadUrl.startsWith("https://") ||
        item.downloadUrl.startsWith("/downloads/"),
      `${item.id} must not use a fake or placeholder URL`
    )
  }
  const android = NATIVE_DOWNLOADS.find((item) => item.id === "android")
  assert.ok(
    android?.downloadUrl?.startsWith("/downloads/") ||
      android?.downloadUrl?.startsWith("https://")
  )
  assert.equal(android?.downloadUrl?.endsWith(".apk"), true)
})

test("missing native builds show Coming soon instead of a link", () => {
  for (const item of NATIVE_DOWNLOADS) {
    if (item.downloadUrl === null) {
      assert.equal(isDownloadAvailable(item), false)
      assert.equal(downloadStatusLabel(item), "Coming soon")
    }
  }

  const ready: NativeDownload = {
    ...NATIVE_DOWNLOADS[0],
    downloadUrl: "https://downloads.spendly.app/Spendly-Setup.exe",
  }
  assert.equal(isDownloadAvailable(ready), true)
  assert.equal(downloadStatusLabel(ready), "Download")

  const bad: NativeDownload = {
    ...NATIVE_DOWNLOADS[0],
    downloadUrl: "/not-a-download/does-not-exist.exe",
  }
  assert.equal(isDownloadAvailable(bad), false)
  assert.equal(downloadStatusLabel(bad), "Coming soon")
})

test("highlights only the current device platform", () => {
  assert.equal(isThisPlatform("windows", "windows"), true)
  assert.equal(isThisPlatform("windows", "macos"), false)
  assert.equal(isThisPlatform("android", "android"), true)
  assert.equal(isThisPlatform("ios", "ios"), true)
  assert.equal(isThisPlatform("other", "linux"), false)
})
