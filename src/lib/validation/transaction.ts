import { z } from "zod"
import {
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  todayISO,
  type Transaction,
  type TransactionInput,
  type TransactionType,
} from "@/lib/transactions"

const amountPattern = /^\d+(\.\d{1,2})?$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/

export const transactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  title: z
    .string()
    .trim()
    .min(1, "Enter a title.")
    .min(2, "Use at least 2 characters.")
    .max(80, "Use 80 characters or fewer."),
  amount: z
    .string()
    .trim()
    .min(1, "Enter an amount.")
    .regex(amountPattern, "Enter a valid amount, like 250 or 250.50.")
    .refine((value) => Number(value) > 0, "Amount must be more than zero.")
    .refine(
      (value) => Number(value) <= 10_000_000,
      "Amount must be ₹1,00,00,000 or less."
    ),
  category: z.enum(TRANSACTION_CATEGORIES),
  date: z
    .string()
    .min(1, "Choose a date.")
    .regex(datePattern, "Enter a valid date.")
    .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date."),
  method: z.enum(PAYMENT_METHODS),
  description: z.string().trim().max(240, "Use 240 characters or fewer."),
})

export type TransactionFormValues = z.infer<typeof transactionSchema>

/** Convert form values (rupees as text) into a transaction input (paise). */
export function toTransactionInput(
  values: TransactionFormValues
): TransactionInput {
  return {
    type: values.type,
    title: values.title,
    amount: Math.round(Number(values.amount) * 100),
    category: values.category,
    date: values.date,
    method: values.method,
    description: values.description,
  }
}

/** Fill the form with an existing transaction, or with empty defaults. */
export function toFormValues(
  transaction?: Transaction,
  defaultType: TransactionType = "expense"
): TransactionFormValues {
  if (transaction) {
    return {
      type: transaction.type,
      title: transaction.title,
      amount: (transaction.amount / 100).toFixed(2),
      category: transaction.category,
      date: transaction.date,
      method: transaction.method,
      description: transaction.description,
    }
  }

  return {
    type: defaultType,
    title: "",
    amount: "",
    category: "Food",
    date: todayISO(),
    method: "UPI",
    description: "",
  }
}
