import { format, subDays } from "date-fns"
import type {
  PaymentMethod,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "@/lib/transactions"

/*
 * TEMPORARY SEED DATA for the transaction interface.
 *
 * Dates are relative to today so the date filters always have useful data.
 * Replace this file with database records when Supabase is connected.
 */

type SeedRow = {
  title: string
  amount: number
  type: TransactionType
  category: TransactionCategory
  method: PaymentMethod
  daysAgo: number
  description?: string
}

const SEED_ROWS: SeedRow[] = [
  {
    title: "Swiggy",
    amount: 42_050,
    type: "expense",
    category: "Food",
    method: "UPI",
    daysAgo: 0,
    description: "Dinner order with friends",
  },
  {
    title: "Metro card recharge",
    amount: 20_000,
    type: "expense",
    category: "Transportation",
    method: "UPI",
    daysAgo: 0,
  },
  {
    title: "Uber",
    amount: 28_600,
    type: "expense",
    category: "Transportation",
    method: "UPI",
    daysAgo: 1,
    description: "Airport drop",
  },
  {
    title: "Amazon",
    amount: 124_900,
    type: "expense",
    category: "Shopping",
    method: "Credit Card",
    daysAgo: 2,
    description: "Desk lamp and cables",
  },
  {
    title: "Starbucks",
    amount: 48_000,
    type: "expense",
    category: "Food",
    method: "Debit Card",
    daysAgo: 3,
  },
  {
    title: "Electricity bill",
    amount: 186_000,
    type: "expense",
    category: "Bills",
    method: "Debit Card",
    daysAgo: 4,
    description: "Monthly bill payment",
  },
  {
    title: "Netflix",
    amount: 64_900,
    type: "expense",
    category: "Entertainment",
    method: "Credit Card",
    daysAgo: 5,
    description: "Monthly subscription",
  },
  {
    title: "Apollo Pharmacy",
    amount: 54_500,
    type: "expense",
    category: "Healthcare",
    method: "UPI",
    daysAgo: 7,
    description: "Vitamins and first aid",
  },
  {
    title: "BigBasket",
    amount: 234_800,
    type: "expense",
    category: "Groceries",
    method: "UPI",
    daysAgo: 9,
    description: "Weekly groceries",
  },
  {
    title: "Coursera",
    amount: 399_900,
    type: "expense",
    category: "Education",
    method: "Credit Card",
    daysAgo: 11,
    description: "Data analysis course",
  },
  {
    title: "PVR Cinemas",
    amount: 90_000,
    type: "expense",
    category: "Entertainment",
    method: "Debit Card",
    daysAgo: 13,
    description: "Movie night",
  },
  {
    title: "IndiGo flight",
    amount: 732_900,
    type: "expense",
    category: "Travel",
    method: "Credit Card",
    daysAgo: 15,
    description: "Flight to Bengaluru",
  },
  {
    title: "Salary",
    amount: 8_500_000,
    type: "income",
    category: "Other",
    method: "Bank Transfer",
    daysAgo: 16,
    description: "Monthly salary credit",
  },
  {
    title: "Ola",
    amount: 21_500,
    type: "expense",
    category: "Transportation",
    method: "UPI",
    daysAgo: 18,
  },
  {
    title: "Myntra",
    amount: 179_900,
    type: "expense",
    category: "Shopping",
    method: "Credit Card",
    daysAgo: 20,
    description: "Running shoes",
  },
  {
    title: "Water bill",
    amount: 62_000,
    type: "expense",
    category: "Bills",
    method: "UPI",
    daysAgo: 22,
  },
  {
    title: "Freelance project",
    amount: 1_800_000,
    type: "income",
    category: "Other",
    method: "Bank Transfer",
    daysAgo: 24,
    description: "Landing page design",
  },
  {
    title: "DMart",
    amount: 312_500,
    type: "expense",
    category: "Groceries",
    method: "Debit Card",
    daysAgo: 27,
    description: "Monthly stock up",
  },
  {
    title: "Doctor consultation",
    amount: 80_000,
    type: "expense",
    category: "Healthcare",
    method: "Cash",
    daysAgo: 30,
    description: "Dental check up",
  },
  {
    title: "House rent",
    amount: 2_200_000,
    type: "expense",
    category: "Bills",
    method: "Bank Transfer",
    daysAgo: 34,
    description: "Monthly rent",
  },
  {
    title: "Salary",
    amount: 8_500_000,
    type: "income",
    category: "Other",
    method: "Bank Transfer",
    daysAgo: 38,
    description: "Monthly salary credit",
  },
  {
    title: "Zomato",
    amount: 38_500,
    type: "expense",
    category: "Food",
    method: "UPI",
    daysAgo: 42,
    description: "Lunch at work",
  },
  {
    title: "Hotstar",
    amount: 29_900,
    type: "expense",
    category: "Entertainment",
    method: "Wallet",
    daysAgo: 48,
  },
  {
    title: "Udemy",
    amount: 129_900,
    type: "expense",
    category: "Education",
    method: "Wallet",
    daysAgo: 55,
    description: "TypeScript course",
  },
  {
    title: "Goa trip hotel",
    amount: 1_480_000,
    type: "expense",
    category: "Travel",
    method: "Credit Card",
    daysAgo: 62,
    description: "Three nights stay",
  },
  {
    title: "Salary",
    amount: 8_200_000,
    type: "income",
    category: "Other",
    method: "Bank Transfer",
    daysAgo: 70,
    description: "Monthly salary credit",
  },
  {
    title: "Cashback reward",
    amount: 50_000,
    type: "income",
    category: "Other",
    method: "Wallet",
    daysAgo: 80,
    description: "Card cashback",
  },
]

/** Build a fresh list of sample transactions dated from today backwards. */
export function createSeedTransactions(): Transaction[] {
  const today = new Date()

  return SEED_ROWS.map((row, index) => {
    const date = subDays(today, row.daysAgo)
    return {
      id: `seed-${index + 1}`,
      title: row.title,
      amount: row.amount,
      type: row.type,
      category: row.category,
      date: format(date, "yyyy-MM-dd"),
      method: row.method,
      description: row.description ?? "",
      createdAt: date.toISOString(),
    }
  })
}
