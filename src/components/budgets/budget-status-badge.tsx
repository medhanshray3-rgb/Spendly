import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react"
import { BUDGET_TIER_META, type BudgetTier } from "@/lib/budget"
import { cn } from "@/lib/utils"

type BudgetStatusBadgeProps = {
  tier: BudgetTier
  label?: string
  className?: string
}

/** Small pill that shows the budget warning tier. */
export function BudgetStatusBadge({
  tier,
  label,
  className,
}: BudgetStatusBadgeProps) {
  const meta = BUDGET_TIER_META[tier]
  const Icon = tier === "safe" ? CircleCheckIcon : TriangleAlertIcon

  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-medium whitespace-nowrap",
        meta.badge,
        className
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {label ?? meta.label}
    </span>
  )
}
