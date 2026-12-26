import {
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  type PaymentMethod,
  type TransactionCategory,
} from "../types/transactions"
import { parseAmountToMinor } from "./money"

export type TransactionDraft = {
  title: string
  amount: string
  category: string
  method: string
  date: string
  description: string
}

/** Return a short error message, or null when the draft is valid. */
export function validateTransactionDraft(draft: TransactionDraft): string | null {
  const title = draft.title.trim()
  if (title.length < 2) return "Use at least 2 characters for the title."
  if (title.length > 80) return "Use 80 characters or fewer for the title."
  if (parseAmountToMinor(draft.amount) === null) {
    return "Enter a valid amount, like 250 or 250.50."
  }
  if (!(TRANSACTION_CATEGORIES as readonly string[]).includes(draft.category)) {
    return "Choose a category."
  }
  if (!(PAYMENT_METHODS as readonly string[]).includes(draft.method)) {
    return "Choose a payment method."
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
    return "Enter the date as YYYY-MM-DD."
  }
  if (draft.description.trim().length > 240) {
    return "Use 240 characters or fewer for the description."
  }
  return null
}

export function isTransactionCategory(value: string): value is TransactionCategory {
  return (TRANSACTION_CATEGORIES as readonly string[]).includes(value)
}

export function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value)
}
