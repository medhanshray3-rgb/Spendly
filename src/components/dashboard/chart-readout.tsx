import { cn } from "@/lib/utils"

export interface ChartReadoutEntry {
  name: string
  value: string
  color?: string
}

export interface ChartHoverState {
  activeTooltipIndex?: number | string | null
}

/**
 * Recharts v3 reports activeTooltipIndex as a string (for example "3").
 * Convert it to a number so chart readouts can find the active data point.
 */
export function chartActiveIndex(state: ChartHoverState): number | null {
  const raw = state.activeTooltipIndex
  if (raw == null || raw === "") return null
  const index = typeof raw === "number" ? raw : Number(raw)
  if (!Number.isInteger(index) || index < 0) return null
  return index
}

export interface ChartReadoutProps {
  /** Title line, e.g. the active point's label. */
  label?: string | null
  /** Rows of name/value pairs to show. */
  entries?: ChartReadoutEntry[]
  /** Shown when there is no active point. */
  hint?: string
  className?: string
}

/**
 * Fixed strip rendered outside the plot area. Shows the active point's
 * label and values so nothing floats over the graph.
 */
export function ChartReadout({
  label,
  entries = [],
  hint,
  className,
}: ChartReadoutProps) {
  const hasContent = Boolean(label) || entries.length > 0
  return (
    <div
      aria-live="polite"
      className={cn(
        "min-h-[40px] rounded-md border border-border bg-surface/60 px-3 py-2 text-xs",
        className
      )}
    >
      {hasContent ? (
        <div className="space-y-0.5">
          {label ? (
            <p className="truncate font-semibold text-foreground">{label}</p>
          ) : null}
          {entries.length > 0 ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {entries.map((entry, index) => (
                <span
                  key={`${entry.name}-${index}`}
                  className="flex items-center gap-1.5"
                >
                  {entry.color ? (
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: entry.color }}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="text-muted-foreground">{entry.name}</span>
                  <span className="font-medium text-foreground">
                    {entry.value}
                  </span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-muted-foreground">
          {hint ?? "Hover or tap a point to see its details."}
        </p>
      )}
    </div>
  )
}
