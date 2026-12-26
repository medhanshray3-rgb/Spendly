import { cn } from "@/lib/utils"

type BudgetStatProps = {
  label: string
  value: string
  valueClassName?: string
  className?: string
}

/** One small amount tile inside a budget card. */
export function BudgetStat({
  label,
  value,
  valueClassName,
  className,
}: BudgetStatProps) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-xl border border-border bg-surface px-3 py-3",
        className
      )}
    >
      <dt className="truncate text-[11px] text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "num mt-1 truncate font-heading text-base font-semibold tracking-tight text-foreground",
          valueClassName
        )}
      >
        {value}
      </dd>
    </div>
  )
}
