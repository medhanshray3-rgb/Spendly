// Money helpers shared by web and mobile.
// Amounts are always stored in minor units (paise / cents).

export type CurrencyCode =
  | "INR"
  | "USD"
  | "EUR"
  | "GBP"
  | "AED"
  | "SGD"
  | "AUD"
  | "CAD"

export const CURRENCY_CODES: CurrencyCode[] = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SGD",
  "AUD",
  "CAD",
]

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return (
    typeof value === "string" &&
    (CURRENCY_CODES as string[]).includes(value)
  )
}

let activeCurrency: CurrencyCode = "INR"

export function setActiveCurrency(currency: CurrencyCode): void {
  activeCurrency = currency
}

export function getActiveCurrency(): CurrencyCode {
  return activeCurrency
}

const LOCALE_BY_CURRENCY: Record<CurrencyCode, string> = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  AED: "en-AE",
  SGD: "en-SG",
  AUD: "en-AU",
  CAD: "en-CA",
}

export function formatMoney(
  minor: number | bigint,
  currency: CurrencyCode = activeCurrency
): string {
  const amount = typeof minor === "bigint" ? Number(minor) : minor
  const hasFraction = Math.abs(amount % 100) !== 0
  const digits = hasFraction ? 2 : 0

  return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency], {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount / 100)
}

const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AED: "AED ",
  SGD: "S$",
  AUD: "A$",
  CAD: "C$",
}

export function formatCompactMoney(
  minor: number | bigint,
  currency: CurrencyCode = activeCurrency
): string {
  const rupees = (typeof minor === "bigint" ? Number(minor) : minor) / 100
  const symbol = CURRENCY_SYMBOL[currency]
  const abs = Math.abs(rupees)
  const short = (value: number) =>
    value.toFixed(Number.isInteger(value) ? 0 : 1)

  if (currency === "INR") {
    if (abs >= 10_000_000) return `${symbol}${short(rupees / 10_000_000)}Cr`
    if (abs >= 100_000) return `${symbol}${short(rupees / 100_000)}L`
  }
  if (abs >= 1_000_000) return `${symbol}${short(rupees / 1_000_000)}M`
  if (abs >= 1_000) return `${symbol}${short(rupees / 1_000)}k`
  return `${symbol}${short(rupees)}`
}

export function getCurrencySymbol(
  currency: CurrencyCode = activeCurrency
): string {
  return CURRENCY_SYMBOL[currency].trim()
}

/** Parse text like "250" or "250.50" into minor units. Null when invalid. */
export function parseAmountToMinor(value: string): number | null {
  const text = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  const amount = Number(text)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return null
  }
  return Math.round(amount * 100)
}

/** Minor units as a plain text value for an amount input. */
export function minorToInput(minor: number): string {
  return (minor / 100).toFixed(2)
}
