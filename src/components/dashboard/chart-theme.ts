import type { CSSProperties } from "react"

/** Shared chart colors for the dashboard. Matches the Spendly palette. */
export const CHART_COLORS = {
  primary: "#22C55E",
  darkGrey: "#52525B",
  track: "#2E2E2E",
  reference: "#71717A",
} as const

export const chartTooltipStyle: CSSProperties = {
  backgroundColor: "#1E1E1E",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: "0.75rem",
  fontSize: "12px",
  color: "#F5F5F5",
  boxShadow: "0 10px 30px rgb(0 0 0 / 0.5)",
  padding: "8px 12px",
  pointerEvents: "none",
}

export const chartAxisTick = { fill: "#A1A1AA", fontSize: 11 }

/** Round an average in minor units to whole rupees for clean labels. */
export function roundAverage(total: number, count: number): number {
  if (count === 0) return 0
  return Math.round(total / count / 100) * 100
}