import { z } from "zod"
import { TRANSACTION_CATEGORIES } from "@/lib/transactions"

const amountPattern = /^\d+(\.\d{1,2})?$/

const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount.")
  .regex(amountPattern, "Enter a valid amount, like 250 or 250.50.")
  .refine((value) => Number(value) > 0, "Amount must be more than zero.")
  .refine(
    (value) => Number(value) <= 10_000_000,
    "Amount must be ₹1,00,00,000 or less."
  )

/** Form for a single budget limit (daily limit or monthly budget). */
export const budgetAmountSchema = z.object({
  amount: amountField,
})

export type BudgetAmountFormValues = z.infer<typeof budgetAmountSchema>

/** Form for a category budget: one category and one monthly limit. */
export const categoryBudgetSchema = z.object({
  category: z.enum(TRANSACTION_CATEGORIES),
  amount: amountField,
})

export type CategoryBudgetFormValues = z.infer<typeof categoryBudgetSchema>

/** Convert a rupee text value into paise. */
export function toMinorUnits(value: string): number {
  return Math.round(Number(value) * 100)
}

/** Show an amount in paise as text for a form field. */
export function toAmountString(minor: number): string {
  return (minor / 100).toFixed(2)
}
