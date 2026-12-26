import { cn } from "@/lib/utils"

/** Spendly mark: green rounded square with an "S" curve. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label="Spendly"
      className={cn("size-8 shrink-0", className)}
    >
      <rect width="40" height="40" rx="11" fill="#22C55E" />
      <path
        d="M27.5 13.5C26 11.6 23.6 10.6 20.8 10.6C16.5 10.6 13.4 12.9 13.4 16.2C13.4 19.2 15.5 20.8 19.6 21.7C23.1 22.5 24.5 23.3 24.5 24.9C24.5 26.7 22.7 27.9 19.9 27.9C17.1 27.9 14.8 26.9 13.1 25"
        fill="none"
        stroke="#090909"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Logo({
  className,
  markClassName,
  showText = true,
}: {
  className?: string
  markClassName?: string
  showText?: boolean
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 text-foreground",
        className
      )}
    >
      <LogoMark className={markClassName} />
      {showText && (
        <span className="font-heading text-lg font-semibold tracking-tight">
          Spendly
        </span>
      )}
    </span>
  )
}
