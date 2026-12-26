import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeftIcon, CheckIcon, XIcon, AlertTriangleIcon, CheckCircle2Icon } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/lib/auth/auth-context"
import { formatMoney } from "@/lib/money"
import {
  fetchGroup,
  fetchMyGroups,
  fetchGroupMembers,
  fetchGroupExpenses,
  fetchSettlements,
  markSettlementPaid,
  confirmSettlement,
  rejectSettlement,
  disputeSettlement,
  cancelSettlement,
  type GroupMember,
  type Settlement,
} from "@/lib/data/split-service"
import { generateGroupSettlementPdf } from "@/lib/pdf/settlement-report"
import { createNotification } from "@/lib/data/notification-service"
import {
  calculateSettlements,
  type Expense as EngineExpense,
  type Payment as EnginePayment,
} from "@/lib/split/settlement"

export function SplitSettlePage() {
  const { groupId } = useParams<{ groupId: string }>()
  const { user } = useAuth()
  const [members, setMembers] = useState<GroupMember[]>([])
  const [expenses, setExpenses] = useState<Awaited<ReturnType<typeof fetchGroupExpenses>>>([])
  const [settlements, setSettlements] = useState<Settlement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [groupName, setGroupName] = useState("Spendly Group")

  async function load() {
    if (!groupId) return
    setLoading(true)
    setError(null)
    try {
      const [m, e, s, g, myGroups] = await Promise.all([
        fetchGroupMembers(groupId),
        fetchGroupExpenses(groupId),
        fetchSettlements(groupId),
        fetchGroup(groupId).catch(() => null),
        user ? fetchMyGroups(user.id).catch(() => []) : Promise.resolve([]),
      ])
      const resolvedGroupName =
        g?.name?.trim() || myGroups.find((group) => group.id === groupId)?.name?.trim()
      if (resolvedGroupName) setGroupName(resolvedGroupName)
      setMembers(m)
      setExpenses(e)
      setSettlements(s)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [groupId])

  const currency = expenses[0]?.currency ?? "INR"

  // Engine inputs
  const engineExpenses: EngineExpense[] = useMemo(
    () =>
      expenses.map((e) => ({
        id: e.id,
        payers: [{ userId: e.paidBy, amount: e.amount }],
        shares: Object.fromEntries(e.participants.map((p) => [p.userId, p.amountOwed])),
      })),
    [expenses]
  )

  const enginePayments: EnginePayment[] = useMemo(
    () =>
      settlements
        .filter((s) => s.status === "completed")
        .map((s) => ({
          from: s.fromUser,
          to: s.toUser,
          amount: s.amount,
          status: "confirmed" as const,
        })),
    [settlements]
  )

  const {
    balances: rawBalances,
    transactions: instructions,
    error: calcError,
  } = useMemo(() => {
    try {
      const result = calculateSettlements(engineExpenses, enginePayments)
      return { ...result, error: null as string | null }
    } catch (caught) {
      return {
        balances: {} as Record<string, number>,
        transactions: [] as { from: string; to: string; amount: number }[],
        error:
          caught instanceof Error
            ? caught.message
            : "Could not calculate settlements.",
      }
    }
  }, [engineExpenses, enginePayments])

  const balanceRows = useMemo(
    () =>
      members.map((m) => ({
        member: m,
        balance: rawBalances[m.userId] ?? 0,
      })),
    [members, rawBalances]
  )

  const myBalance = user ? (rawBalances[user.id] ?? 0) : 0

  const memberName = (id: string) =>
    members.find((m) => m.userId === id)?.fullName ?? "Member"

  const pending = settlements.filter((s) => s.status === "pending")
  const completed = settlements
    .filter((s) => s.status === "completed")
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  // Payments I need to make, from the calculated instructions.
  const myPayments = user ? instructions.filter((tx) => tx.from === user.id) : []

  // Pending payments sent by me.
  const myPendingSent = pending.filter((s) => s.fromUser === user?.id)
  // Pending payments others sent to me. I must confirm or reject them.
  const pendingForMe = pending.filter((s) => s.toUser === user?.id)

  function pendingFor(tx: { to: string; amount: number }): Settlement | undefined {
    return myPendingSent.find((s) => s.toUser === tx.to && s.amount === tx.amount)
  }

  async function handleMarkPaid(tx: { from: string; to: string; amount: number }) {
    if (!groupId) return
    try {
      const sid = await markSettlementPaid({
        groupId,
        fromUser: tx.from,
        toUser: tx.to,
        amount: tx.amount,
        note: "Settlement per calculated instruction",
      })
      toast.success("Marked as paid. Awaiting confirmation.")
      try {
        await createNotification({
          userId: tx.to,
          type: "settlement_request",
          title: "Settlement request",
          body: `${memberName(tx.from)} marked a payment of ${formatMoney(tx.amount, currency as "INR")} as paid.`,
          data: { group_id: groupId, settlement_id: sid },
        })
      } catch (notifyError) {
        console.warn("[spendly] settlement notification failed", notifyError)
      }
      await load()
    } catch (caught) {
      toast.error("Could not mark as paid", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  async function handleConfirm(id: string) {
    if (!groupId) return
    try {
      const settled = settlements.find((x) => x.id === id)
      await confirmSettlement(id, groupId)
      toast.success("Payment confirmed")
      if (settled) {
        try {
          await createNotification({
            userId: settled.fromUser,
            type: "settlement_confirmed",
            title: "Payment confirmed",
            body: `${memberName(settled.toUser)} confirmed your payment of ${formatMoney(settled.amount, currency as "INR")}.`,
            data: { group_id: groupId, settlement_id: id },
          })
        } catch (notifyError) {
          console.warn("[spendly] settlement notification failed", notifyError)
        }
      }
      await load()
    } catch (caught) {
      toast.error("Could not confirm payment", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  async function handleReject(id: string) {
    if (!groupId) return
    try {
      await rejectSettlement(id, groupId, "Rejected by receiver")
      toast.success("Payment rejected")
      await load()
    } catch (caught) {
      toast.error("Could not reject payment", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  async function handleDispute(id: string) {
    if (!groupId) return
    try {
      await disputeSettlement(id, groupId, "Disputed by receiver")
      toast.success("Payment disputed")
      await load()
    } catch (caught) {
      toast.error("Could not dispute payment", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  async function handleCancel(id: string) {
    if (!groupId) return
    try {
      await cancelSettlement(id, groupId)
      toast.success("Cancelled")
      await load()
    } catch (caught) {
      toast.error("Could not cancel", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  function handleGeneratePdf() {
    if (calcError) {
      toast.error("Could not create the PDF", { description: calcError })
      return
    }
    const data = {
      groupName,
      groupId: groupId ?? "",
      members: members.map((m) => ({ userId: m.userId, fullName: m.fullName })),
      expenses: expenses.map((e) => ({
        id: e.id,
        title: e.title,
        amount: e.amount,
        paidBy: e.paidBy,
        paidByName: e.paidByName,
        description: e.description,
        category: e.category,
        expenseDate: e.expenseDate,
        participants: e.participants.map((p) => ({
          userId: p.userId,
          amountOwed: p.amountOwed,
        })),
      })),
      settlements: settlements.map((s) => ({ status: s.status, amount: s.amount })),
      balances: balanceRows.map((r) => ({
        userId: r.member.userId,
        name: r.member.fullName,
        balance: r.balance,
      })),
      instructions: instructions.map((tx) => ({ from: tx.from, to: tx.to, amount: tx.amount })),
      currency,
    }
    generateGroupSettlementPdf(data)
    toast.success("PDF generated")
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>
  if (error) return <p className="text-sm text-destructive">{error}</p>

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settle up"
        description={groupName}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleGeneratePdf}>Download PDF</Button>
            <Button variant="outline" asChild>
              <Link to={`/app/split/${groupId}`}>
                <ArrowLeftIcon />
                Back
              </Link>
            </Button>
          </div>
        }
      />

      {calcError ? (
        <Card>
          <CardContent className="py-4 text-sm text-destructive">
            Could not calculate settlements: {calcError}. Check the shared
            expense amounts, then reload the page.
          </CardContent>
        </Card>
      ) : null}

      {/* 1. Your balance */}
      <Card>
        <CardContent className="py-6">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Your balance</p>
          {myBalance === 0 ? (
            <p className="mt-2 flex items-center gap-2 text-2xl font-semibold sm:text-3xl">
              <CheckCircle2Icon className="size-7 text-emerald-400" />
              All settled
            </p>
          ) : myBalance < 0 ? (
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-semibold text-red-400 sm:text-3xl">You owe</span>
              <span className="text-3xl font-bold tabular-nums text-red-400 sm:text-4xl">
                {formatMoney(-myBalance, currency as "INR")}
              </span>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-semibold text-emerald-400 sm:text-3xl">
                You are owed
              </span>
              <span className="text-3xl font-bold tabular-nums text-emerald-400 sm:text-4xl">
                {formatMoney(myBalance, currency as "INR")}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Settle up */}
      <Card>
        <CardHeader>
          <CardTitle>Settle up</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {myPayments.length === 0 && myPendingSent.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {myBalance > 0 ? "You don't need to pay anyone." : "You're all settled!"}
            </p>
          ) : (
            <>
              {myPayments.map((tx, idx) => {
                const pendingTx = pendingFor(tx)
                return (
                  <div
                    key={`${tx.to}-${tx.amount}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/40 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        Pay {memberName(tx.to)}
                      </p>
                      <p className="text-lg font-semibold tabular-nums text-red-400">
                        {formatMoney(tx.amount, currency as "INR")}
                      </p>
                    </div>
                    {pendingTx ? (
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">Awaiting confirmation</Badge>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleCancel(pendingTx.id)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button size="sm" onClick={() => void handleMarkPaid(tx)}>
                        Mark as paid
                      </Button>
                    )}
                  </div>
                )
              })}
              {/* Pending payments I marked paid that are not in the current instructions. */}
              {myPendingSent
                .filter((s) => !myPayments.some((tx) => tx.to === s.toUser && tx.amount === s.amount))
                .map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/40 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">Pay {s.toName}</p>
                      <p className="text-lg font-semibold tabular-nums text-red-400">
                        {formatMoney(s.amount, currency as "INR")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">Awaiting confirmation</Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleCancel(s.id)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ))}
            </>
          )}

          {pendingForMe.length > 0 ? (
            <div className="space-y-3 border-t border-border/60 pt-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Waiting for your confirmation
              </p>
              {pendingForMe.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {s.fromName} paid you
                    </p>
                    <p className="text-lg font-semibold tabular-nums text-emerald-400">
                      {formatMoney(s.amount, currency as "INR")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button size="sm" onClick={() => void handleConfirm(s.id)}>
                      <CheckIcon className="size-4" /> Confirm
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleReject(s.id)}
                    >
                      <XIcon className="size-4" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDispute(s.id)}
                    >
                      <AlertTriangleIcon className="size-4" /> Dispute
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* 3. Payment history */}
      <Card>
        <CardHeader>
          <CardTitle>Payment history</CardTitle>
        </CardHeader>
        <CardContent>
          {completed.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/70 px-4 py-8 text-center">
              <p className="text-sm font-medium">No payments yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Completed payments will show here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/50">
              {completed.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 text-sm first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate">
                      <span className="font-medium">{s.fromName}</span>
                      <span className="mx-1.5 text-muted-foreground">paid</span>
                      <span className="font-medium">{s.toName}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(s.createdAt).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-emerald-400">
                    {formatMoney(s.amount, currency as "INR")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
