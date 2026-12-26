import { Badge } from "@/components/ui/badge"
import { useFinance } from "@/lib/finance/finance-context"
import { cn } from "@/lib/utils"

/**
 * Shows "Sample data" only when Supabase is not configured.
 * Nothing is shown for the user's own saved data.
 */
export function DataModeBadge() {
  const { isSample } = useFinance()

  if (!isSample) return null

  return (
    <Badge
      variant="outline"
      className="h-7 gap-1.5 px-2.5 text-xs text-muted-foreground"
      title="Supabase is not configured. Changes are saved in this browser only."
    >
      <span className={cn("size-1.5 rounded-full bg-primary")} aria-hidden="true" />
      Sample data
    </Badge>
  )
}
