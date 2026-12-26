import { LandingNav } from "@/components/landing/landing-nav"
import { Hero } from "@/components/landing/hero"
import { ExpenseShowcase } from "@/components/landing/expense-showcase"
import { BudgetShowcase } from "@/components/landing/budget-showcase"
import { SplitShowcase } from "@/components/landing/split-showcase"
import { AnalyticsShowcase } from "@/components/landing/analytics-showcase"
import { AndroidDownloadSection } from "@/components/landing/android-download-section"
import { LandingCta } from "@/components/landing/landing-cta"
import { LandingFooter } from "@/components/landing/landing-footer"
import { Reveal } from "@/components/landing/reveal"

export function LandingPage() {
  return (
    <div id="top" className="min-h-dvh scroll-smooth bg-background text-foreground">
      <LandingNav />

      <main>
        <Hero />

        <section id="features" className="scroll-mt-20 border-t border-border/70">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <Reveal className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
                Features
              </p>
              <h2 className="mt-3 font-heading text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
                Everything you need to run your money.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                From your morning coffee to a trip with friends, Spendly keeps
                the numbers clear.
              </p>
            </Reveal>
          </div>
        </section>

        <ExpenseShowcase />
        <BudgetShowcase />
        <SplitShowcase />
        <AnalyticsShowcase />
        <AndroidDownloadSection />
        <LandingCta />
      </main>

      <LandingFooter />
    </div>
  )
}
