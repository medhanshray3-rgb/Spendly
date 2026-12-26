import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowLeftIcon, PieChartIcon, UsersIcon, WalletIcon } from "lucide-react"
import { Logo } from "@/components/shared/logo"

const highlights = [
  {
    icon: WalletIcon,
    title: "Expense tracking",
    text: "Log daily spending in seconds and see where your money goes.",
  },
  {
    icon: UsersIcon,
    title: "Smart Split",
    text: "Share bills with friends and settle up with the fewest transfers.",
  },
  {
    icon: PieChartIcon,
    title: "Clear analytics",
    text: "Budgets and reports that show the full picture.",
  },
]

const currentYear = new Date().getFullYear()

type AuthShellProps = {
  title: string
  description: string
  children: ReactNode
}

/**
 * Split layout for every auth page.
 * Left: brand panel (desktop only). Right: the form.
 */
export function AuthShell({ title, description, children }: AuthShellProps) {
  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:self-start lg:p-12 xl:p-16">
        <div
          className="bg-dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_75%_60%_at_25%_15%,black,transparent)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-24 bottom-0 size-[420px] rounded-full bg-primary/10 blur-[120px]"
          aria-hidden="true"
        />

        <Link
          to="/"
          aria-label="Spendly home"
          className="relative w-fit rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <Logo />
        </Link>

        <div className="relative max-w-md">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
            Personal finance and shared expenses
          </p>
          <p className="mt-4 font-heading text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-balance xl:text-5xl">
            Your Money. Your Rules<span className="text-primary">.</span>
          </p>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Track expenses, manage budgets, split bills, and take control of
            your financial life — all in one place.
          </p>

          <ul className="mt-10 space-y-5">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary">
                  <item.icon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    {item.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-muted-foreground">
          © {currentYear} Spendly. All rights reserved.
        </p>
      </aside>

      <main className="relative flex min-h-dvh flex-col px-4 py-6 sm:px-6 lg:px-12 lg:py-8">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="Spendly home"
            className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40 lg:invisible"
          >
            <Logo />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-10 sm:py-12">
          <div className="w-full max-w-[400px]">
            <div className="mb-8">
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                {title}
                <span className="text-primary">.</span>
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
            {children}
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground lg:hidden">
          © {currentYear} Spendly. Your Money. Your Rules.
        </p>
      </main>
    </div>
  )
}
