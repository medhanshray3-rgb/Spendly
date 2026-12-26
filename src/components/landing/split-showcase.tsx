import {
  ArrowRightIcon,
  PlaneIcon,
  ReceiptTextIcon,
  ShieldCheckIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PreviewNote, Showcase } from "@/components/landing/showcase"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const members = [
  { initials: "A", name: "Aarav" },
  { initials: "R", name: "Riya" },
  { initials: "K", name: "Kabir" },
  { initials: "S", name: "Sara" },
]

const expenses = [
  {
    title: "Hotel Booking",
    meta: "Paid by Aarav · Equal split · 3 people",
    amount: 600000,
  },
  {
    title: "Beach Dinner",
    meta: "Paid by Riya · Custom split · 4 people",
    amount: 320000,
  },
  {
    title: "Cab to Airport",
    meta: "Paid by Kabir · Shares · 4 people",
    amount: 180000,
  },
]

const settlements = [
  {
    from: "Riya",
    to: "Aarav",
    amount: 200000,
    status: "Pending confirmation",
  },
  { from: "Kabir", to: "Aarav", amount: 200000, status: "Confirmed" },
]

function SplitVisual() {
  return (
    <div>
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        {/* Group header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-primary">
              <PlaneIcon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold">
                Goa Trip
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  Trip
                </Badge>
              </p>
              <p className="text-xs text-muted-foreground">4 members · 6 expenses</p>
            </div>
          </div>
          <div className="flex -space-x-1.5" aria-label="Group members">
            {members.map((member) => (
              <span
                key={member.initials}
                title={member.name}
                className="flex size-6 items-center justify-center rounded-full border border-card bg-[#262626] text-[10px] font-medium text-foreground"
              >
                {member.initials}
              </span>
            ))}
          </div>
        </div>

        {/* Group totals */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[
            { label: "Total spent", value: 2460000 },
            { label: "Your share", value: 615000 },
            { label: "You paid", value: 800000 },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-border bg-surface p-3"
            >
              <p className="text-[11px] text-muted-foreground">{item.label}</p>
              <p className="num mt-1 text-sm font-semibold tracking-tight sm:text-base">
                {formatMoney(item.value)}
              </p>
            </div>
          ))}
        </div>

        {/* Expenses */}
        <ul className="mt-5 space-y-3">
          {expenses.map((expense) => (
            <li key={expense.title} className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground">
                <ReceiptTextIcon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {expense.title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {expense.meta}
                </span>
              </span>
              <span className="num shrink-0 text-sm font-medium">
                {formatMoney(expense.amount)}
              </span>
            </li>
          ))}
        </ul>

        {/* Settlements */}
        <div className="mt-5 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">Settle up</p>
            <Badge variant="outline" className="text-[10px] text-warning">
              1 pending
            </Badge>
          </div>
          <ul className="mt-3 space-y-2.5">
            {settlements.map((settlement) => {
              const done = settlement.status === "Confirmed"
              return (
                <li
                  key={`${settlement.from}-${settlement.to}`}
                  className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
                    <span className="font-medium">{settlement.from}</span>
                    <ArrowRightIcon
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="font-medium">{settlement.to}</span>
                  </span>
                  <span className="num text-sm font-medium">
                    {formatMoney(settlement.amount)}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                      done
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-warning/30 bg-warning/10 text-warning"
                    )}
                  >
                    {settlement.status}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
            <ShieldCheckIcon
              className="mt-0.5 size-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            A payment counts as settled only after the receiver confirms it.
          </p>
        </div>
      </div>
      <PreviewNote />
    </div>
  )
}

export function SplitShowcase() {
  return (
    <Showcase
      id="smart-split"
      eyebrow="Smart Split"
      title="Split bills without the awkward maths."
      description="Create a group, share one link and add expenses as they happen. Spendly works out who owes what and the fewest payments that close every balance."
      bullets={[
        "Invite people with a link, a WhatsApp message or a QR code",
        "Split equally, by exact amounts, by percentage or by shares",
        "Balances always add up to zero, down to the last paisa",
        "Both sides confirm each payment, with a full history",
        "Download a final settlement PDF for the whole group",
      ]}
      visual={<SplitVisual />}
    />
  )
}
