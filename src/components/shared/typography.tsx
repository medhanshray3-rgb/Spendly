import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

/**
 * Spendly typography set.
 * Use these components instead of one-off heading classes so text stays
 * consistent across pages.
 */

export function H1({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "text-3xl font-semibold leading-tight tracking-tight sm:text-4xl",
        className
      )}
      {...props}
    />
  )
}

export function H2({ className, ...props }: ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "text-2xl font-semibold leading-tight tracking-tight sm:text-3xl",
        className
      )}
      {...props}
    />
  )
}

export function H3({ className, ...props }: ComponentProps<"h3">) {
  return (
    <h3
      className={cn("text-lg font-semibold leading-snug", className)}
      {...props}
    />
  )
}

export function H4({ className, ...props }: ComponentProps<"h4">) {
  return (
    <h4
      className={cn("text-base font-semibold leading-snug", className)}
      {...props}
    />
  )
}

export function Lead({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "text-base leading-relaxed text-muted-foreground sm:text-lg",
        className
      )}
      {...props}
    />
  )
}

export function Muted({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn("text-sm leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  )
}

export function Overline({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}
