import { Link } from "react-router-dom"
import { MailIcon } from "lucide-react"
import { Logo } from "@/components/shared/logo"

const currentYear = new Date().getFullYear()

const productLinks = [
  { label: "Expense tracking", href: "#expenses" },
  { label: "Budgets", href: "#budgets" },
  { label: "Smart Split", href: "#smart-split" },
  { label: "Analytics", href: "#analytics" },
]

const exploreLinks = [
  { label: "Features", href: "#features" },
  { label: "Android app", href: "#android" },
  { label: "Back to top", href: "#top" },
]

function FooterLink({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <a
        href={href}
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        {label}
      </a>
    </li>
  )
}

export function LandingFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div className="max-w-xs">
            <a
              href="#top"
              aria-label="Spendly home"
              className="inline-block rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              <Logo />
            </a>
            <p className="mt-4 text-sm font-medium text-foreground">
              Your Money. Your Rules.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Personal expense tracking, budgets, analytics and shared expenses
              in one minimalist app.
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Product
            </p>
            <ul className="mt-4 space-y-2.5">
              {productLinks.map((link) => (
                <FooterLink key={link.href} {...link} />
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Explore
            </p>
            <ul className="mt-4 space-y-2.5">
              {exploreLinks.map((link) => (
                <FooterLink key={link.href} {...link} />
              ))}
              <li>
                <Link
                  to="/login"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Sign in
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Contact
            </p>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href="mailto:medhanshray566@gmail.com"
                  className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <MailIcon className="size-4" aria-hidden="true" />
                  medhanshray566@gmail.com
                </a>
              </li>
              <li>
                <Link
                  to="/register"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Create an account
                </Link>
              </li>
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              For bugs, questions or feedback, email medhanshray566@gmail.com.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row">
          <span>© {currentYear} Spendly. All rights reserved.</span>
          <span>Your Money. Your Rules.</span>
        </div>
      </div>
    </footer>
  )
}
