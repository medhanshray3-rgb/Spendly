import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

type StatCardProps = {
  label: string
  value: string
  hint?: string
  icon?: LucideIcon
  trend?: {
    value: string
    direction: "up" | "down" | "flat"
    /** For spending, "up" can be bad. Set this to color the trend by meaning. */
    tone?: "positive" | "negative" | "neutral"
  }
  /** Optional extra content, for example a progress bar. */
  children?: ReactNode
  className?: string
}

/** KPI card for dashboards. Values are strings so money formatting stays in one place. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  trend,
  children,
  className,
}: StatCardProps) {
  const tone = trend?.tone ?? "neutral"
  return (
    <Card className={cn("gap-3 py-5", className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-3 px-5">
        <CardDescription className="text-[0.8125rem] font-medium text-muted-foreground">
          {label}
        </CardDescription>
        {Icon && (
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </CardHeader>
      <CardContent className="space-y-1.5 px-5">
        <CardTitle className="num font-heading text-2xl font-semibold tracking-tight text-foreground">
          {value}
        </CardTitle>
        {(hint || trend) && (
          <div className="flex items-center gap-2 text-xs">
            {trend && (
              <span
                className={cn(
                  "num inline-flex items-center gap-0.5 font-medium",
                  tone === "positive" && "text-primary",
                  tone === "negative" && "text-destructive",
                  tone === "neutral" && "text-muted-foreground"
                )}
              >
                {trend.direction === "up" && (
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                )}
                {trend.direction === "down" && (
                  <ArrowDownRightIcon className="size-3.5" aria-hidden="true" />
                )}
                {trend.value}
              </span>
            )}
            {hint && <span className="text-muted-foreground">{hint}</span>}
          </div>
        )}
        {children}
      </CardContent>
    </Card>
  )
}
