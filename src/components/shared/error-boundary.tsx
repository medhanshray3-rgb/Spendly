import { Component, type ErrorInfo, type ReactNode } from "react"
import { CircleAlertIcon, RefreshCwIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  error: Error | null
}

/**
 * Last line of defence for the whole app.
 * A render error in one screen shows a clear message and a reload button
 * instead of a blank page.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[spendly] unhandled UI error", error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div
        role="alert"
        className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center text-foreground"
      >
        <div className="flex size-12 items-center justify-center rounded-xl border border-destructive/40 bg-destructive/10 text-destructive">
          <CircleAlertIcon className="size-5" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-heading text-xl font-semibold">
          Something went wrong
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Spendly hit an unexpected error. Your data is safe. Reload the page
          to continue.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()}>
            <RefreshCwIcon />
            Reload page
          </Button>
          <Button variant="outline" asChild>
            <a href="/">Go to home</a>
          </Button>
        </div>
      </div>
    )
  }
}
