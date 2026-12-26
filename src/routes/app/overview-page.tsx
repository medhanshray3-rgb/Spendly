import { useState } from "react"
import { format } from "date-fns"
import { PageHeader } from "@/components/shared/page-header"
import { FinanceGate } from "@/components/shared/finance-gate"
import { DataModeBadge } from "@/components/shared/data-mode-badge"
import { OverviewCards } from "@/components/dashboard/overview-cards"
import { IncomeExpenseChart } from "@/components/dashboard/income-expense-chart"
import { CategoryBreakdown } from "@/components/dashboard/category-breakdown"
import { DailySpendingChart } from "@/components/dashboard/daily-spending-chart"
import { MonthlySpendingCard } from "@/components/dashboard/monthly-spending-card"
import { SpendingTrendsChart } from "@/components/dashboard/spending-trends-chart"
import { RecentTransactions } from "@/components/dashboard/recent-transactions"
import { mockUser } from "@/data/mock-dashboard"
import { useAuth } from "@/lib/auth/auth-context"
import { getDisplayName } from "@/lib/auth/display"

/**
 * Dashboard overview.
 * Every number is calculated from the signed-in user's transactions and
 * budgets, so the page updates at once after any change.
 */
export function OverviewPage() {
  const { profile, user } = useAuth()
  const [now] = useState(() => new Date())
  const firstName = getDisplayName(profile, user, mockUser.name).split(" ")[0]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview"
        description={`Welcome back, ${firstName}. Here is your money at a glance for ${format(now, "MMMM yyyy")}.`}
        actions={<DataModeBadge />}
      />

      <FinanceGate>
        <div className="space-y-5">
          <OverviewCards />

          <div className="grid gap-4 lg:grid-cols-3">
            <IncomeExpenseChart className="lg:col-span-2" />
            <CategoryBreakdown />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <DailySpendingChart className="lg:col-span-2" />
            <MonthlySpendingCard />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SpendingTrendsChart className="lg:col-span-2" />
            <RecentTransactions />
          </div>
        </div>
      </FinanceGate>
    </div>
  )
}
