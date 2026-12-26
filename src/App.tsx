import { Suspense } from "react"
import { RouterProvider } from "react-router-dom"
import { LoaderCircleIcon } from "lucide-react"
import { Logo } from "@/components/shared/logo"
import { ErrorBoundary } from "@/components/shared/error-boundary"
import { router } from "@/routes/router"

function PageLoader() {
  return (
    <div
      role="status"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background text-foreground"
    >
      <Logo />
      <LoaderCircleIcon
        className="size-5 animate-spin text-primary"
        aria-hidden="true"
      />
      <p className="text-sm text-muted-foreground">Loading Spendly…</p>
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <RouterProvider router={router} />
      </Suspense>
    </ErrorBoundary>
  )
}
