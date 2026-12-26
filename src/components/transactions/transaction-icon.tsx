import {
  CATEGORY_ICONS,
  type TransactionCategory,
  type TransactionType,
} from "@/lib/transactions"
import { cn } from "@/lib/utils"

/** Category icon tile. Income rows get a green tint. */
export function TransactionIcon({
  category,
  type,
  className,
}: {
  category: TransactionCategory
  type: TransactionType
  className?: string
}) {
  const Icon = CATEGORY_ICONS[category]
  const income = type === "income"

  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg border",
        income
          ? "border-primary/25 bg-primary/10 text-primary"
          : "border-border bg-surface text-muted-foreground",
        className
      )}
      aria-hidden="true"
    >
      <Icon className="size-4" />
    </span>
  )
}
