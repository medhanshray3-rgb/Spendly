import { StarIcon } from "lucide-react"
import { Reveal } from "@/components/landing/reveal"

/*
 * Placeholder testimonials.
 * These are sample words for layout only. Replace them with real user quotes
 * (with permission) before launch.
 */
const testimonials = [
  {
    quote:
      "I finally know where my salary goes each month. The daily limit keeps me honest on weekdays.",
    name: "Sample user",
    context: "Placeholder testimonial · Personal finance",
    initials: "SU",
  },
  {
    quote:
      "Our trip group stopped arguing about money. Everyone adds expenses, and Spendly shows the two payments that settle it.",
    name: "Sample user",
    context: "Placeholder testimonial · Trip group",
    initials: "SU",
  },
  {
    quote:
      "The settlement PDF is the best part. We share one clean page and everyone pays the right person.",
    name: "Sample user",
    context: "Placeholder testimonial · Flatmates",
    initials: "SU",
  },
]

export function Testimonials() {
  return (
    <section
      id="testimonials"
      className="scroll-mt-20 border-t border-border/70 py-16 sm:py-20"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
            Reviews
          </p>
          <h2 className="mt-3 font-heading text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
            Built for people who share bills.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Spendly is new. The quotes below are placeholder content that shows
            how real reviews will appear here.
          </p>
          <span className="mt-3 inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-[11px] text-muted-foreground">
            Placeholder content — not real reviews
          </span>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {testimonials.map((testimonial, index) => (
            <Reveal key={testimonial.quote} delay={index * 90}>
              <figure className="flex h-full flex-col rounded-2xl border border-border bg-card p-6">
                <div className="flex items-center gap-0.5 text-primary" aria-hidden="true">
                  {Array.from({ length: 5 }).map((_, star) => (
                    <StarIcon key={star} className="size-3.5 fill-current" />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-foreground/90">
                  “{testimonial.quote}”
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-full border border-border bg-surface text-xs font-medium text-muted-foreground">
                    {testimonial.initials}
                  </span>
                  <span>
                    <span className="block text-sm font-medium">
                      {testimonial.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {testimonial.context}
                    </span>
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
