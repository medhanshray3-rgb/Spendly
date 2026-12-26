import { StrictMode } from "react"
import type { Root } from "react-dom/client"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { AuthProvider } from "@/components/auth/auth-provider"
import { initPwaInstall } from "@/lib/pwa/install"
import { isTauriRuntime } from "@/lib/pwa/runtime"
import App from "./App.tsx"

/** Mount the website app. Loaded only when this is not an app sign-in hand-back. */
export function startApp(root: Root) {
  // The desktop app already runs as a local program. It does not need the
  // browser install prompt or a service worker: its files are on disk.
  const isDesktopApp = isTauriRuntime()

  // Listen for the browser install prompt before the first render, so the
  // Download App menu can offer "Install on this device" right away.
  if (!isDesktopApp) initPwaInstall()

  /**
   * Theme note: dark is the default and is set on <html> in index.html.
   * The light theme will be toggled from Settings in the auth step.
   */
  root.render(
    <StrictMode>
      <TooltipProvider delayDuration={200}>
        <AuthProvider>
          <App />
        </AuthProvider>
        <Toaster theme="dark" position="top-right" closeButton />
      </TooltipProvider>
    </StrictMode>
  )

  // Register the service worker in production web builds so the installed PWA
  // can open without a network connection. It caches only the app shell.
  // The Tauri desktop app loads its files directly from disk, so it skips this.
  if (!isDesktopApp && "serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.warn("[spendly] service worker registration failed", error)
      })
    })
  }
}
