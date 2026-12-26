import { Badge } from "@/components/ui/badge"
import { PreviewNote, Showcase } from "@/components/landing/showcase"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const categories = [
  { name: "Food", spent: 300000, limit: 500000, width: 60, tone: "primary" },
  { name: "Shopping", spent: 200000, limit: 300000, width: 67, tone: "primary" },
  { name: "Transportation", spent: 190000, limit: 200000, width: 95, tone: "warning" },
] as const

function Bar({
  width,
  tone = "primary",
}: {
  width: number
  tone?: "primary" | "warning"
}) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn(
          "h-full rounded-full",
          tone === "primary" ? "bg-primary" : "bg-warning"
        )}
        style={{ width: `${width}%` }}
      />
    </div>
  )
}

function BudgetVisual() {
  return (
    <div>
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        {/* Daily budget */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">Daily budget</p>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            On track
          </span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-4">
          <div>
            <p className="num text-2xl font-semibold tracking-tight">
              {formatMoney(35000)}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                left today
              </span>
            </p>
            <p className="num mt-1 text-xs text-muted-foreground">
              {formatMoney(65000)} of {formatMoney(100000)} spent
            </p>
          </div>
          <p className="num text-sm font-medium text-primary">65%</p>
        </div>
        <div className="mt-3">
          <Bar width={65} />
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
          Warnings at 70%, 90% and 100%. You choose the thresholds.
        </p>

        <div className="my-5 h-px bg-border" />

        {/* Monthly budget */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">Monthly budget</p>
          <p className="num text-xs text-muted-foreground">
            {formatMoney(1250000)} / {formatMoney(2000000)}
          </p>
        </div>
        <div className="mt-3">
          <Bar width={63} />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>63% used</span>
          <span className="num text-foreground">
            {formatMoney(750000)} remaining
          </span>
        </div>

        <div className="my-5 h-px bg-border" />

        {/* Category budgets */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">Category budgets</p>
          <Badge variant="outline" className="text-[10px] text-muted-foreground">
            This month
          </Badge>
        </div>
        <div className="mt-4 space-y-4">
          {categories.map((category) => (
            <div key={category.name} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm text-foreground">
                  {category.name}
                  {category.tone === "warning" && (
                    <span className="rounded-full border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium text-warning">
                      Near limit
                    </span>
                  )}
                </span>
                <span className="num text-xs text-muted-foreground">
                  {formatMoney(category.spent)}{" "}
                  <span className="text-muted-foreground/70">
                    / {formatMoney(category.limit)}
                  </span>
                </span>
              </div>
              <Bar width={category.width} tone={category.tone} />
            </div>
          ))}
        </div>
      </div>
      <PreviewNote />
    </div>
  )
}

export function BudgetShowcase() {
  return (
    <Showcase
      id="budgets"
      eyebrow="Budget management"
      title="Budgets that keep you on track."
      description="Set a daily limit and a monthly plan. Spendly updates every bar as you add or delete a transaction and warns you before you overspend."
      reverse
      bullets={[
        "Daily limit with live progress and remaining balance",
        "Monthly budget with category limits and carry-forward",
        "Warnings at the thresholds you pick",
        "Overspending categories stand out at a glance",
      ]}
      visual={<BudgetVisual />}
    />
  )
}
