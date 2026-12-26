import type { CSSProperties } from "react"
import { chartTooltipStyle } from "@/components/dashboard/chart-theme"

export interface ChartTooltipEntry {
  name?: string | number
  value?: number | string
  color?: string
  fill?: string
  payload?: Record<string, unknown>
}

export interface ChartTooltipProps {
  active?: boolean
  payload?: ChartTooltipEntry[]
  label?: string | number
  valueFormatter?: (value: unknown, name: unknown, entry: ChartTooltipEntry) => string
  labelFormatter?: (label: unknown, payload?: ChartTooltipEntry[]) => string
}

export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
  labelFormatter,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  const formatValue =
    valueFormatter ?? ((value: unknown) => (value == null ? "" : String(value)))

  return (
    <div
      className="min-w-[132px] max-w-[240px] space-y-1.5"
      style={chartTooltipStyle as CSSProperties}
    >
      {label != null && label !== "" ? (
        <p className="text-xs font-semibold text-foreground">
          {labelFormatter ? labelFormatter(label, payload) : String(label)}
        </p>
      ) : null}
      <div className="space-y-1">
        {payload.map((entry, index) => (
          <div
            key={`${String(entry.name ?? "value")}-${index}`}
            className="flex items-center justify-between gap-3 text-xs"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: entry.color ?? entry.fill ?? "var(--primary)" }}
                aria-hidden="true"
              />
              <span className="truncate text-muted-foreground">
                {entry.name == null ? "Value" : String(entry.name)}
              </span>
            </span>
            <span className="shrink-0 font-medium text-foreground">
              {formatValue(entry.value, entry.name, entry)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// Shared tooltip positioning and behaviour for every Recharts chart in Spendly.
export const chartTooltipProps = {
  allowEscapeViewBox: { x: true, y: true },
  offset: 12,
  animationDuration: 0,
  wrapperStyle: { pointerEvents: "none" as const, zIndex: 9999 },
  cursor: { fill: "rgb(255 255 255 / 0.04)" },
}