import type { ReactNode } from "react"
import { CheckIcon } from "lucide-react"
import { Reveal } from "@/components/landing/reveal"
import { cn } from "@/lib/utils"

type ShowcaseProps = {
  id: string
  eyebrow: string
  title: ReactNode
  description: string
  bullets: string[]
  visual: ReactNode
  /** Put the visual on the left at desktop width. */
  reverse?: boolean
}

/** Two-column feature block: copy on one side, product preview on the other. */
export function Showcase({
  id,
  eyebrow,
  title,
  description,
  bullets,
  visual,
  reverse = false,
}: ShowcaseProps) {
  return (
    <section
      id={id}
      className="scroll-mt-20 border-t border-border/70 py-16 sm:py-20"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <Reveal className={cn(reverse && "lg:order-2")}>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-3 font-heading text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
            {title}
          </h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
          <ul className="mt-6 space-y-3">
            {bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-start gap-3 text-sm leading-relaxed text-foreground/90"
              >
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <CheckIcon className="size-3" aria-hidden="true" />
                </span>
                {bullet}
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={120} className={cn(reverse && "lg:order-1")}>
          {visual}
        </Reveal>
      </div>
    </section>
  )
}

/** Small honest caption for showcase visuals that use sample numbers. */
export function PreviewNote() {
  return (
    <p className="mt-3 text-center text-xs text-muted-foreground">
      Illustrative preview with sample data
    </p>
  )
}
