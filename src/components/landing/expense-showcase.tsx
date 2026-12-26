import {
  CarIcon,
  LandmarkIcon,
  ShoppingBagIcon,
  UtensilsIcon,
  ZapIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PreviewNote, Showcase } from "@/components/landing/showcase"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const rows = [
  {
    icon: UtensilsIcon,
    name: "Swiggy",
    meta: "Food · Today, 8:12 PM",
    amount: -42050,
  },
  {
    icon: LandmarkIcon,
    name: "Salary",
    meta: "Income · Sep 1",
    amount: 8500000,
  },
  {
    icon: CarIcon,
    name: "Uber",
    meta: "Transportation · Yesterday",
    amount: -28600,
  },
  {
    icon: ShoppingBagIcon,
    name: "Amazon",
    meta: "Shopping · Sep 18",
    amount: -124900,
  },
  {
    icon: ZapIcon,
    name: "Electricity bill",
    meta: "Bills · Sep 16",
    amount: -186000,
  },
]

function ExpenseVisual() {
  return (
    <div>
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Recent transactions</p>
            <p className="text-xs text-muted-foreground">September 2026</p>
          </div>
          <Badge variant="outline" className="text-[11px] text-muted-foreground">
            All transactions
          </Badge>
        </div>

        <ul className="mt-4 divide-y divide-border/70">
          {rows.map((row) => {
            const Icon = row.icon
            const income = row.amount > 0
            return (
              <li key={row.name} className="flex items-center gap-3 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {row.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {row.meta}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span
                    className={cn(
                      "num block text-sm font-medium",
                      income ? "text-primary" : "text-foreground"
                    )}
                  >
                    {income ? "+" : "−"}
                    {formatMoney(Math.abs(row.amount))}
                  </span>
                  <span
                    className={cn(
                      "block text-[11px]",
                      income ? "text-primary/80" : "text-muted-foreground"
                    )}
                  >
                    {income ? "Income" : "Expense"}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      </div>
      <PreviewNote />
    </div>
  )
}

export function ExpenseShowcase() {
  return (
    <Showcase
      id="expenses"
      eyebrow="Expense tracking"
      title="Every expense, in its place."
      description="Record income and expenses in seconds. Search, filter and sort your full history, with a category icon and a clear sign on every row."
      bullets={[
        "Ten ready-made categories, plus your own custom ones",
        "Cash, UPI, debit card, credit card, bank transfer and more",
        "Search by title and filter by type, category or date",
        "A duplicate check stops the same expense twice",
      ]}
      visual={<ExpenseVisual />}
    />
  )
}
