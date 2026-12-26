import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { AndroidIcon } from "@/components/shared/android-icon"
import type { MobileAuthBridge } from "@/lib/auth/mobile-bridge"

/**
 * Shown when Android Google sign-in falls back to the website Site URL.
 * It hands the OAuth result to the installed Spendly app through its deep link.
 */
export function MobileAuthBridgeScreen({ bridge }: { bridge: MobileAuthBridge }) {
  useEffect(() => {
    window.location.replace(bridge.target)
  }, [bridge.target])

  const failed = bridge.errorMessage !== null

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-10 text-foreground">
      <section className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-lg">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <AndroidIcon className="size-6" />
        </div>
        <h1 className="mt-4 font-heading text-xl font-semibold tracking-tight">
          {failed ? "Sign-in did not finish" : "Returning to Spendly"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {bridge.errorMessage ??
            "Google sign-in is complete. Open the Spendly app to continue."}
        </p>
        <Button asChild size="lg" className="mt-6 w-full rounded-full">
          <a href={bridge.target}>Open Spendly app</a>
        </Button>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          If the app does not open, make sure Spendly is installed on this phone.
        </p>
      </section>
    </main>
  )
}
