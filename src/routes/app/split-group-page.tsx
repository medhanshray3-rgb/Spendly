import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeftIcon, PlusIcon, UsersIcon } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatMoney } from "@/lib/money"
import { useAuth } from "@/lib/auth/auth-context"
import {
  fetchGroup,
  fetchGroupMembers,
  fetchGroupExpenses,
  fetchSettlements,
  type GroupExpense,
  type GroupMember,
  type Settlement,
} from "@/lib/data/split-service"
import {
  loadSplitGroup,
  saveSplitGroup,
} from "@/lib/offline/split-cache"

export function SplitGroupPage() {
  const { groupId } = useParams<{ groupId: string }>()
  const { user } = useAuth()
  const [group, setGroup] = useState<Awaited<ReturnType<typeof fetchGroup>> | null>(null)
  const [members, setMembers] = useState<GroupMember[]>([])
  const [expenses, setExpenses] = useState<GroupExpense[]>([])
  const [settlements, setSettlements] = useState<Settlement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    if (!groupId) return
    setLoading(true)
    setError(null)
    try {
      const [g, m, e, s] = await Promise.all([
        fetchGroup(groupId),
        fetchGroupMembers(groupId),
        fetchGroupExpenses(groupId),
        fetchSettlements(groupId),
      ])
      setGroup(g)
      setMembers(m)
      setExpenses(e)
      setSettlements(s)
      if (user) {
        await saveSplitGroup(user.id, groupId, {
          group: g,
          members: m,
          expenses: e,
          settlements: s,
        })
      }
    } catch (caught) {
      const cached = user ? await loadSplitGroup(user.id, groupId) : null
      if (cached?.group) {
        setGroup(cached.group)
        setMembers(cached.members)
        setExpenses(cached.expenses)
        setSettlements(cached.settlements)
      } else {
        setError(
          caught instanceof Error ? caught.message : "Could not load group."
        )
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [groupId])

  const totalExpenditure = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  )

  // Individual contributions: amount paid by each member.
  const contributions = useMemo(() => {
    const map = new Map<string, number>()
    for (const m of members) map.set(m.userId, 0)
    for (const e of expenses) {
      map.set(e.paidBy, (map.get(e.paidBy) ?? 0) + e.amount)
    }
    return members.map((m) => ({
      member: m,
      amount: map.get(m.userId) ?? 0,
    }))
  }, [members, expenses])

  const pendingSettlements = useMemo(
    () => settlements.filter((s) => s.status === "pending"),
    [settlements]
  )

  if (loading) return <p className="text-sm text-muted-foreground">Loading group…</p>
  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!group) return <p className="text-sm text-muted-foreground">Group not found.</p>

  const currency = expenses[0]?.currency ?? "INR"

  return (
    <div className="space-y-5">
      <PageHeader
        title={group.name}
        description={group.description || group.purpose || "Shared expenses group."}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/app/split">
                <ArrowLeftIcon />
                Groups
              </Link>
            </Button>
            <Button asChild>
              <Link to={`/app/split/${groupId}/expenses`}>
                <PlusIcon />
                Add expense
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Total expenditure
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">
              {formatMoney(totalExpenditure, currency as "INR")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Members
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{members.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Expenses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{expenses.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Pending settlements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{pendingSettlements.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Individual contributions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {contributions.map(({ member, amount }) => (
              <div
                key={member.id}
                className="flex items-center justify-between text-sm"
              >
                <span>{member.fullName}</span>
                <span className="font-medium">
                  {formatMoney(amount, currency as "INR")}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent expenses</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {expenses.length === 0 ? (
              <p className="text-sm text-muted-foreground">No expenses yet.</p>
            ) : (
              expenses.slice(0, 5).map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between text-sm"
                >
                  <div>
                    <p className="font-medium">{e.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.paidByName} · {e.expenseDate}
                    </p>
                  </div>
                  <span className="font-medium">
                    {formatMoney(e.amount, e.currency as "INR")}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <Link to={`/app/split/${groupId}/members`}>
            <UsersIcon className="size-4" />
            Members
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to={`/app/split/${groupId}/expenses`}>Expenses</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to={`/app/split/${groupId}/settle`}>Settle up</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to={`/app/split/${groupId}/settings`}>Settings</Link>
        </Button>
      </div>
    </div>
  )
}
