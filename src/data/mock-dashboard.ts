import {
  CarIcon,
  LandmarkIcon,
  PlaneIcon,
  ShoppingBagIcon,
  UtensilsIcon,
  ZapIcon,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

/*
 * TEMPORARY MOCK DATA for the frontend development stage.
 *
 * Every number in this file is sample data for September 2026. All amounts are
 * stored in minor units (paise), the same way the database does it. Replace
 * these values with Supabase queries when personal finance is connected.
 */

export const mockUser = {
  name: "Aarav Sharma",
  email: "aarav@example.com",
  initials: "AS",
} as const

export const mockUnreadNotifications = 3

export const mockSummary = {
  totalBalance: 12_450_000,
  balanceChangePercent: 8.2,
  totalIncome: 8_500_000,
  incomeChangePercent: 3.7,
  totalExpenses: 5_235_000,
  expensesChangePercent: 2.2,
  monthlyBudget: 2_000_000,
  monthlySpent: 1_250_000,
  monthlyRemaining: 750_000,
  budgetUsedPercent: 63,
  dailyAverage: 59_500,
  daysLeft: 9,
} as const

export type MockMonthFlow = {
  month: string
  income: number
  expenses: number
}

export const mockMonthlyFlow: MockMonthFlow[] = [
  { month: "Apr", income: 7_800_000, expenses: 4_200_000 },
  { month: "May", income: 7_800_000, expenses: 5_100_000 },
  { month: "Jun", income: 8_200_000, expenses: 4_650_000 },
  { month: "Jul", income: 8_200_000, expenses: 5_400_000 },
  { month: "Aug", income: 8_200_000, expenses: 5_120_000 },
  { month: "Sep", income: 8_500_000, expenses: 5_235_000 },
]

export type MockDailySpend = {
  day: string
  amount: number
}

export const mockDailySpending: MockDailySpend[] = [
  { day: "8", amount: 185_000 },
  { day: "9", amount: 92_000 },
  { day: "10", amount: 240_000 },
  { day: "11", amount: 68_000 },
  { day: "12", amount: 156_000 },
  { day: "13", amount: 54_000 },
  { day: "14", amount: 324_000 },
  { day: "15", amount: 118_000 },
  { day: "16", amount: 76_000 },
  { day: "17", amount: 210_000 },
  { day: "18", amount: 145_000 },
  { day: "19", amount: 98_000 },
  { day: "20", amount: 176_000 },
  { day: "21", amount: 42_050 },
]

export type MockCategory = {
  name: string
  amount: number
  share: number
  color: string
}

export const mockCategories: MockCategory[] = [
  { name: "Food", amount: 1_675_200, share: 32, color: "#22C55E" },
  { name: "Shopping", amount: 1_099_350, share: 21, color: "#86EFAC" },
  { name: "Bills", amount: 942_300, share: 18, color: "#2DD4BF" },
  { name: "Travel", amount: 732_900, share: 14, color: "#F59E0B" },
  { name: "Other", amount: 785_250, share: 15, color: "#52525B" },
]

export type MockTransaction = {
  id: string
  title: string
  category: string
  method: string
  date: string
  /** Positive amounts are income. Negative amounts are expenses. */
  amount: number
  icon: LucideIcon
}

export const mockRecentTransactions: MockTransaction[] = [
  {
    id: "txn-1",
    title: "Swiggy",
    category: "Food",
    method: "UPI",
    date: "Sep 21, 8:12 PM",
    amount: -42_050,
    icon: UtensilsIcon,
  },
  {
    id: "txn-2",
    title: "Uber",
    category: "Transportation",
    method: "UPI",
    date: "Sep 20, 9:05 AM",
    amount: -28_600,
    icon: CarIcon,
  },
  {
    id: "txn-3",
    title: "Amazon",
    category: "Shopping",
    method: "Credit card",
    date: "Sep 18",
    amount: -124_900,
    icon: ShoppingBagIcon,
  },
  {
    id: "txn-4",
    title: "Electricity bill",
    category: "Bills",
    method: "Debit card",
    date: "Sep 16",
    amount: -186_000,
    icon: ZapIcon,
  },
  {
    id: "txn-5",
    title: "IndiGo flight",
    category: "Travel",
    method: "Credit card",
    date: "Sep 14",
    amount: -732_900,
    icon: PlaneIcon,
  },
  {
    id: "txn-6",
    title: "Salary",
    category: "Income",
    method: "Bank transfer",
    date: "Sep 1",
    amount: 8_500_000,
    icon: LandmarkIcon,
  },
]
