import type { ReactNode } from "react"
import { CircleAlertIcon, LoaderCircleIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useFinance } from "@/lib/finance/finance-context"

/**
 * Shows a loading note or an error with a retry button while the user's
 * records load from Supabase. Shows the page as soon as the data is ready.
 */
export function FinanceGate({ children }: { children: ReactNode }) {
  const { loading, error, reload } = useFinance()

  if (loading) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-3 rounded-xl border border-border bg-card px-4 py-14 text-sm text-muted-foreground"
      >
        <LoaderCircleIcon
          className="size-4 animate-spin text-primary"
          aria-hidden="true"
        />
        Loading your financial data…
      </div>
    )
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 rounded-xl border border-destructive/40 bg-card px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <CircleAlertIcon
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              Could not load your data
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {error}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={reload}>
          Try again
        </Button>
      </div>
    )
  }

  return <>{children}</>
}
