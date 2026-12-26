import { BUDGET_TIER_META, type BudgetTier } from "@/lib/budget"
import { cn } from "@/lib/utils"

type BudgetProgressProps = {
  /** Used percentage. Values above 100 fill the bar. */
  percent: number
  tier: BudgetTier
  /** Accessible name for the progress bar. */
  label: string
  /** Show thin marks at the 70% and 90% warning points. */
  markers?: boolean
  className?: string
  barClassName?: string
}

/** Budget progress bar. The colour follows the warning tier. */
export function BudgetProgress({
  percent,
  tier,
  label,
  markers = true,
  className,
  barClassName,
}: BudgetProgressProps) {
  const clamped = Math.max(0, Math.min(100, percent))

  return (
    <div className={cn("relative", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        className={cn(
          "h-2 w-full overflow-hidden rounded-full bg-muted",
          barClassName
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500",
            BUDGET_TIER_META[tier].bar
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {markers && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-[70%] h-2 w-px bg-foreground/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-[90%] h-2 w-px bg-foreground/40"
          />
        </>
      )}
    </div>
  )
}
