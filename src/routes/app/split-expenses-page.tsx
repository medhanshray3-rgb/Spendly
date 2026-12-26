import { useEffect, useState } from "react"
import { useParams } from "react-router-dom"
import { PlusIcon, Trash2Icon, ChevronDownIcon, ChevronUpIcon } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/lib/auth/auth-context"
import { formatMoney, getActiveCurrency, isCurrencyCode } from "@/lib/money"
import { TRANSACTION_CATEGORIES, todayISO } from "@/lib/transactions"
import { BUILT_IN_CATEGORY_IDS } from "@/lib/data/mappers"
import { notifyGroupMembers } from "@/lib/data/notification-service"
import {
  fetchGroupMembers,
  fetchGroupExpenses,
  addGroupExpense,
  deleteGroupExpense,
  type GroupExpense,
  type GroupMember,
} from "@/lib/data/split-service"
import {
  enqueueSharedExpense,
  makeSharedExpenseParticipants,
} from "@/lib/offline/queue"
import { idbQueueStore } from "@/lib/offline/idb-queue-store"
import {
  loadSplitGroup,
  saveSplitGroupPart,
} from "@/lib/offline/split-cache"

type SplitType = "equal" | "exact" | "percentage" | "shares"

function createClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  const random = Math.random().toString(16).slice(2, 10).padEnd(8, "0")
  return `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, "0").slice(-12)}${random}`.slice(
    0,
    36
  )
}

export function SplitExpensesPage() {
  const { groupId } = useParams<{ groupId: string }>()
  const { user } = useAuth()
  const [members, setMembers] = useState<GroupMember[]>([])
  const [expenses, setExpenses] = useState<GroupExpense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [paidBy, setPaidBy] = useState("")
  const [expenseDate, setExpenseDate] = useState(() => todayISO())
  const [splitType, setSplitType] = useState<SplitType>("equal")
  const [category, setCategory] = useState<string>("Other")
  const [splitAmong, setSplitAmong] = useState<string[]>([])
  const [exact, setExact] = useState<Record<string, string>>({})
  const [percent, setPercent] = useState<Record<string, string>>({})
  const [shares, setShares] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  // One currency per group: reuse the existing expenses' currency so amounts stay consistent.
  const groupCurrency = expenses[0]?.currency ?? getActiveCurrency()
  const expenseCurrency = isCurrencyCode(groupCurrency) ? groupCurrency : "INR"

  async function load() {
    if (!groupId) return
    setLoading(true)
    setError(null)
    try {
      const [m, e] = await Promise.all([
        fetchGroupMembers(groupId),
        fetchGroupExpenses(groupId),
      ])
      setMembers(m)
      setExpenses(e)
      if (paidBy === "" && m.length > 0 && user) {
        setPaidBy(user.id)
      }
      if (splitAmong.length === 0) {
        setSplitAmong(m.map((x) => x.userId))
      }
      if (user) {
        await saveSplitGroupPart(user.id, groupId, { members: m, expenses: e })
      }
    } catch (caught) {
      const cached = user ? await loadSplitGroup(user.id, groupId) : null
      if (cached) {
        setMembers(cached.members)
        setExpenses(cached.expenses)
        if (paidBy === "" && cached.members.length > 0 && user) {
          setPaidBy(user.id)
        }
        if (splitAmong.length === 0) {
          setSplitAmong(cached.members.map((x) => x.userId))
        }
      } else {
        setError(
          caught instanceof Error ? caught.message : "Could not load expenses."
        )
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [groupId])

  function toggleParticipant(uid: string, checked: boolean) {
    setSplitAmong((prev) =>
      checked ? [...prev, uid] : prev.filter((id) => id !== uid)
    )
  }

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault()
    if (!groupId || !user) return
    const value = Number(amount)
    if (!value || value <= 0) {
      toast.error("Enter a valid amount.")
      return
    }
    if (!title.trim()) {
      toast.error("Title is required.")
      return
    }
    if (title.trim().length > 120) {
      toast.error("Title is too long. Use 120 characters or fewer.")
      return
    }
    if (description.trim().length > 240) {
      toast.error("Description is too long. Use 240 characters or fewer.")
      return
    }
    if (splitAmong.length === 0) {
      toast.error("Select at least one person to split with.")
      return
    }
    const minor = Math.round(value * 100)
    const selected = members.filter((m) => splitAmong.includes(m.userId))

    let participants: { userId: string; amountOwed: number; shareUnits: number | null }[] = []

    if (splitType === "equal") {
      const perPerson = Math.floor(minor / selected.length)
      const remainder = minor - perPerson * selected.length
      participants = selected.map((m, index) => ({
        userId: m.userId,
        amountOwed: index === 0 ? perPerson + remainder : perPerson,
        shareUnits: null,
      }))
    } else if (splitType === "exact") {
      let sum = 0
      for (const m of selected) {
        const raw = Number(exact[m.userId] || "0")
        if (!Number.isFinite(raw) || raw < 0) {
          toast.error("Amounts cannot be negative.")
          return
        }
        const v = Math.round(raw * 100)
        sum += v
        participants.push({ userId: m.userId, amountOwed: v, shareUnits: null })
      }
      if (sum !== minor) {
        toast.error(`Allocated total must equal ${formatMoney(minor, expenseCurrency)}.`)
        return
      }
    } else if (splitType === "percentage") {
      let pctSum = 0
      for (const m of selected) {
        const raw = Number(percent[m.userId] || "0")
        if (!Number.isFinite(raw) || raw < 0) {
          toast.error("Percentages cannot be negative.")
          return
        }
        pctSum += raw
      }
      if (Math.abs(pctSum - 100) > 0.001) {
        toast.error("Percentages must add up to 100%.")
        return
      }
      // compute amounts with rounding adjustment
      const amounts = selected.map((m) => {
        const p = Number(percent[m.userId] || "0")
        return { userId: m.userId, raw: (minor * p) / 100, pct: p }
      })
      let allocated = 0
      const floored = amounts.map((a) => {
        const f = Math.floor(a.raw)
        allocated += f
        return { ...a, floor: f, frac: a.raw - f }
      })
      let remainder = minor - allocated
      // distribute remainder to largest fractional parts
      const order = floored
        .map((a, i) => ({ i, frac: a.frac }))
        .sort((a, b) => b.frac - a.frac)
      for (let r = 0; r < remainder; r++) {
        floored[order[r % order.length].i].floor += 1
      }
      participants = floored.map((a) => ({
        userId: a.userId,
        amountOwed: a.floor,
        shareUnits: a.pct,
      }))
    } else if (splitType === "shares") {
      let totalShares = 0
      for (const m of selected) {
        const raw = Number(shares[m.userId] || "0")
        if (!Number.isFinite(raw) || raw < 0) {
          toast.error("Shares cannot be negative.")
          return
        }
        totalShares += raw
      }
      if (totalShares <= 0) {
        toast.error("Enter share units greater than zero.")
        return
      }
      const amounts = selected.map((m) => {
        const sh = Number(shares[m.userId] || "0")
        return { userId: m.userId, share: sh, raw: (minor * sh) / totalShares }
      })
      let allocated = 0
      const floored = amounts.map((a) => {
        const f = Math.floor(a.raw)
        allocated += f
        return { ...a, floor: f, frac: a.raw - f }
      })
      let remainder = minor - allocated
      const order = floored
        .map((a, i) => ({ i, frac: a.frac }))
        .sort((a, b) => b.frac - a.frac)
      for (let r = 0; r < remainder; r++) {
        floored[order[r % order.length].i].floor += 1
      }
      participants = floored.map((a) => ({
        userId: a.userId,
        amountOwed: a.floor,
        shareUnits: a.share,
      }))
    }

    setSaving(true)
    try {
      const trimmedTitle = title.trim()
      const trimmedDescription = description.trim()
      const payer = paidBy || user.id
      const categoryId =
        BUILT_IN_CATEGORY_IDS[category as keyof typeof BUILT_IN_CATEGORY_IDS] ??
        null

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        // Offline: show the expense now and send it when the connection is back.
        const expenseId = createClientId()
        const paidMember = members.find((m) => m.userId === payer)
        const pendingExpense: GroupExpense = {
          id: expenseId,
          groupId,
          title: trimmedTitle,
          description: trimmedDescription,
          amount: minor,
          currency: expenseCurrency,
          splitType,
          category,
          paidBy: payer,
          paidByName: paidMember?.fullName ?? "You",
          expenseDate,
          createdAt: new Date().toISOString(),
          participants: participants.map((p) => ({
            userId: p.userId,
            amountOwed: p.amountOwed,
            shareUnits: p.shareUnits ?? null,
          })),
          pendingSync: true,
        }
        const nextExpenses = [pendingExpense, ...expenses]
        setExpenses(nextExpenses)
        await saveSplitGroupPart(user.id, groupId, {
          members,
          expenses: nextExpenses,
        })
        await enqueueSharedExpense(idbQueueStore, user.id, {
          id: expenseId,
          groupId,
          createdBy: user.id,
          title: trimmedTitle,
          description: trimmedDescription,
          amount: minor,
          currency: expenseCurrency,
          splitType,
          categoryId,
          expenseDate,
          paidBy: payer,
          participants: makeSharedExpenseParticipants(
            participants.map((p) => ({
              userId: p.userId,
              amountOwed: p.amountOwed,
              shareUnits: p.shareUnits ?? null,
            })),
            createClientId
          ),
        })
        toast.success("Expense saved on this device", {
          description: "It will sync when you are online.",
        })
      } else {
        await addGroupExpense({
          groupId,
          title: trimmedTitle,
          description: trimmedDescription,
          amount: minor,
          currency: expenseCurrency,
          paidBy: payer,
          splitType,
          expenseDate,
          categoryId,
          participants,
        })
        toast.success("Expense added")
        // Notifications are a best-effort side effect.
        try {
          await notifyGroupMembers({
            groupId,
            type: "expense_added",
            title: "New shared expense",
            body: `${trimmedTitle} added to the group.`,
            data: { group_id: groupId },
            fallbackMemberIds: members
              .filter((m) => m.userId !== user.id)
              .map((m) => m.userId),
          })
        } catch (notifyError) {
          console.warn("[spendly] expense notification failed", notifyError)
        }
        await load()
      }
      setTitle("")
      setDescription("")
      setAmount("")
      setExact({})
      setPercent({})
      setShares({})
      setCategory("Other")
      setFormOpen(false)
    } catch (caught) {
      toast.error("Could not add expense", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string, expenseTitle: string) {
    if (!window.confirm(`Delete "${expenseTitle}"?`)) return
    try {
      await deleteGroupExpense(id)
      toast.success("Expense deleted")
      await load()
    } catch (caught) {
      toast.error("Could not delete expense", {
        description: caught instanceof Error ? caught.message : "Try again.",
      })
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>
  if (error) return <p className="text-sm text-destructive">{error}</p>

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expenses"
        description="Shared expenses for this group."
        actions={
          <Button onClick={() => setFormOpen((v) => !v)}>
            <PlusIcon />
            {formOpen ? "Close" : "Add expense"}
          </Button>
        }
      />

      {formOpen ? (
        <Card>
          <CardHeader>
            <CardTitle>Add expense</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4 max-w-xl">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">Amount (rupees)</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="paidBy">Paid by</Label>
                <Select value={paidBy} onValueChange={setPaidBy}>
                  <SelectTrigger id="paidBy">
                    <SelectValue placeholder="Select member" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.userId} value={m.userId}>
                        {m.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {TRANSACTION_CATEGORIES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="desc">Description</Label>
                <Textarea
                  id="desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Split method</Label>
                <Select value={splitType} onValueChange={(v) => setSplitType(v as SplitType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="equal">Equal</SelectItem>
                    <SelectItem value="exact">Custom amounts</SelectItem>
                    <SelectItem value="percentage">Percentage</SelectItem>
                    <SelectItem value="shares">Shares</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Split among</Label>
                <div className="grid grid-cols-2 gap-2">
                  {members.map((m) => (
                    <label
                      key={m.userId}
                      className="flex items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={splitAmong.includes(m.userId)}
                        onCheckedChange={(checked) => toggleParticipant(m.userId, checked === true)}
                      />
                      {m.fullName}
                    </label>
                  ))}
                </div>
              </div>

              {splitType === "exact" ? (
                <div className="space-y-2">
                  <Label>Amount per person (rupees)</Label>
                  {members
                    .filter((m) => splitAmong.includes(m.userId))
                    .map((m) => (
                      <div key={m.userId} className="flex items-center gap-2">
                        <span className="w-32 text-sm">{m.fullName}</span>
                        <Input
                          type="number"
                          step="0.01"
                          value={exact[m.userId] ?? ""}
                          onChange={(e) =>
                            setExact((prev) => ({ ...prev, [m.userId]: e.target.value }))
                          }
                        />
                      </div>
                    ))}
                </div>
              ) : null}

              {splitType === "percentage" ? (
                <div className="space-y-2">
                  <Label>Percentage per person</Label>
                  {members
                    .filter((m) => splitAmong.includes(m.userId))
                    .map((m) => (
                      <div key={m.userId} className="flex items-center gap-2">
                        <span className="w-32 text-sm">{m.fullName}</span>
                        <Input
                          type="number"
                          step="0.01"
                          value={percent[m.userId] ?? ""}
                          onChange={(e) =>
                            setPercent((prev) => ({ ...prev, [m.userId]: e.target.value }))
                          }
                        />
                        <span className="text-sm text-muted-foreground">%</span>
                      </div>
                    ))}
                </div>
              ) : null}

              {splitType === "shares" ? (
                <div className="space-y-2">
                  <Label>Shares per person</Label>
                  {members
                    .filter((m) => splitAmong.includes(m.userId))
                    .map((m) => (
                      <div key={m.userId} className="flex items-center gap-2">
                        <span className="w-32 text-sm">{m.fullName}</span>
                        <Input
                          type="number"
                          step="1"
                          value={shares[m.userId] ?? ""}
                          onChange={(e) =>
                            setShares((prev) => ({ ...prev, [m.userId]: e.target.value }))
                          }
                        />
                      </div>
                    ))}
                </div>
              ) : null}

              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Add expense"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {expenses.length === 0 ? (
        <EmptyState
          icon={PlusIcon}
          title="No expenses yet"
          description="Add the first shared expense for this group."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Expenses</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {expenses.map((e) => (
              <div key={e.id} className="rounded-md border p-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{e.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.paidByName} paid · {e.expenseDate} · {e.splitType}
                    </p>
                    {e.pendingSync ? (
                      <Badge variant="secondary" className="mt-1">
                        Waiting to sync
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {formatMoney(e.amount, e.currency as "INR")}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setExpanded((prev) => ({ ...prev, [e.id]: !prev[e.id] }))
                      }
                    >
                      {expanded[e.id] ? (
                        <ChevronUpIcon className="size-4" />
                      ) : (
                        <ChevronDownIcon className="size-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete expense"
                      title="Delete expense"
                      onClick={() => void handleDelete(e.id, e.title)}
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                </div>
                {expanded[e.id] ? (
                  <div className="mt-2 space-y-1 border-t pt-2">
                    {e.participants.map((p) => {
                      const member = members.find((m) => m.userId === p.userId)
                      return (
                        <div key={p.userId} className="flex justify-between text-xs">
                          <span>{member?.fullName ?? "Member"}</span>
                          <span className="font-medium">
                            {formatMoney(p.amountOwed, e.currency as "INR")}
                            {p.shareUnits != null ? ` (${p.shareUnits})` : ""}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
