import { Link } from "react-router-dom"
import { ArrowRightIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/landing/reveal"

/** Final call to action before the footer. */
export function LandingCta() {
  return (
    <section className="border-t border-border/70 py-16 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="bg-dot-grid relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-12 text-center sm:px-12 sm:py-16">
            <div
              className="pointer-events-none absolute left-1/2 top-0 h-40 w-[420px] max-w-[80vw] -translate-x-1/2 rounded-full bg-primary/10 blur-[90px]"
              aria-hidden="true"
            />
            <div className="relative">
              <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
                Take control of your money today.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
                Track spending, set budgets and settle group expenses in one
                clean place. It takes a minute to start.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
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
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
