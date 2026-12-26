import type { CurrencyCode } from "../utils/money"

export type Preferences = {
  currency: CurrencyCode
  notifyBudgetWarnings: boolean
  notifyGroupActivity: boolean
  notifyWeeklySummary: boolean
}

export const DEFAULT_PREFERENCES: Preferences = {
  currency: "INR",
  notifyBudgetWarnings: true,
  notifyGroupActivity: true,
  notifyWeeklySummary: true,
}

export const CURRENCY_OPTIONS: { value: CurrencyCode; label: string }[] = [
  { value: "INR", label: "Indian rupee (INR)" },
  { value: "USD", label: "US dollar (USD)" },
  { value: "EUR", label: "Euro (EUR)" },
  { value: "GBP", label: "British pound (GBP)" },
  { value: "AED", label: "UAE dirham (AED)" },
  { value: "SGD", label: "Singapore dollar (SGD)" },
  { value: "AUD", label: "Australian dollar (AUD)" },
  { value: "CAD", label: "Canadian dollar (CAD)" },
]
