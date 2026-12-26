import { Link } from "react-router-dom"
import { ArrowRightIcon, CheckIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/landing/reveal"
import { DashboardPreview } from "@/components/landing/dashboard-preview"

const highlights = [
  "Daily and monthly budgets",
  "Smart Split for groups",
  "CSV and PDF reports",
]

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-16">
      {/* Soft backdrop: dot grid and a faint green glow. No heavy gradients. */}
      <div
        className="bg-dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 top-36 h-[380px] w-[680px] max-w-[90vw] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Personal finance and shared expenses
            </span>
          </Reveal>

          <Reveal delay={80} className="mt-6">
            <h1 className="font-heading text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-balance sm:text-6xl lg:text-7xl">
              Your Money. Your Rules<span className="text-primary">.</span>
            </h1>
          </Reveal>

          <Reveal delay={160} className="mt-5">
            <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Track expenses, manage budgets, split bills, and take control of
              your financial life — all in one place.
            </p>
          </Reveal>

          <Reveal delay={240} className="mt-8">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/register">
                  Get Started
                  <ArrowRightIcon />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="#features">Explore Features</a>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={320} className="mt-8">
            <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground sm:text-sm">
              {highlights.map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <CheckIcon className="size-3.5 text-primary" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal delay={200} className="mt-14 sm:mt-16">
          <DashboardPreview />
        </Reveal>
      </div>
    </section>
  )
}
