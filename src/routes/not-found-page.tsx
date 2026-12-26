import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/shared/logo"
import { H1, Lead } from "@/components/shared/typography"

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center">
      <Link to="/" aria-label="Spendly home" className="rounded-lg">
        <Logo />
      </Link>
      <p className="mt-8 text-xs font-medium uppercase tracking-[0.16em] text-primary">
        404
      </p>
      <H1 className="mt-2">Page not found</H1>
      <Lead className="mt-3 max-w-md">
        The page you are looking for does not exist or has moved.
      </Lead>
      <Button className="mt-6" asChild>
        <Link to="/">Back to home</Link>
      </Button>
    </div>
  )
}
