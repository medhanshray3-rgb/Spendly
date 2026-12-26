import { format, subMonths } from "date-fns"
import type { BudgetState } from "@/lib/budget"

/*
 * SAMPLE DATA used only when Supabase is not configured.
 *
 * Budget amounts are sample values in paise. Spending totals always come from
 * the transactions of each month. When Supabase is configured, budgets come
 * from the daily_budgets, monthly_budgets and category_budgets tables instead.
 */

export function createSeedBudgetState(): BudgetState {
  const today = new Date()
  const key = (monthsAgo: number) =>
    format(subMonths(today, monthsAgo), "yyyy-MM")

  return {
    dailyLimit: 70_000, // ₹700 per day
    monthlyBudget: 3_000_000, // ₹30,000 this month
    categoryBudgets: {
      Food: 250_000,
      Shopping: 300_000,
      Travel: 800_000,
      Transportation: 100_000,
      Education: 500_000,
      Entertainment: 200_000,
      Bills: 300_000,
      Groceries: 250_000,
    },
    history: [
      { month: key(0), budget: 3_000_000 },
      { month: key(1), budget: 3_200_000 },
      { month: key(2), budget: 3_000_000 },
      { month: key(3), budget: 2_800_000 },
      { month: key(4), budget: 2_800_000 },
      { month: key(5), budget: 2_800_000 },
    ],
  }
}
