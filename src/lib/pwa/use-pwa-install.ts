import { useSyncExternalStore } from "react"
import {
  getInstallSnapshot,
  subscribeInstall,
  type InstallState,
} from "@/lib/pwa/install"

const serverSnapshot: InstallState = { installed: false, canPrompt: false }

/** Current PWA install state: installed now, or prompt available. */
export function usePwaInstall(): InstallState {
  return useSyncExternalStore(
    subscribeInstall,
    getInstallSnapshot,
    () => serverSnapshot
  )
}
