import { getRecord, putRecord } from "@/lib/offline/idb"
import type {
  GroupExpense,
  GroupMember,
  GroupSummary,
  Invitation,
  Settlement,
} from "@/lib/data/split-service"

/*
 * Cached Smart Split data for offline viewing.
 * Keys include the user id, so cached groups stay private to that account.
 */

export type SplitOverviewCache = {
  groups: GroupSummary[]
  invitations: Invitation[]
  savedAt: string
}

export type CachedGroupRow = {
  id: string
  name: string
  description: string
  purpose: string
  image_url: string | null
  created_by: string
  invite_code: string
  created_at: string
  updated_at: string
}

export type SplitGroupDetail = {
  /** Null when only the expenses list was cached. */
  group: CachedGroupRow | null
  members: GroupMember[]
  expenses: GroupExpense[]
  settlements: Settlement[]
}

type SplitGroupCacheRecord = SplitGroupDetail & {
  key: string
  savedAt: string
}

function overviewKey(userId: string): string {
  return `overview:${userId}`
}

function groupKey(userId: string, groupId: string): string {
  return `group:${userId}:${groupId}`
}

export async function saveSplitOverview(
  userId: string,
  data: { groups: GroupSummary[]; invitations: Invitation[] }
): Promise<void> {
  try {
    const record: SplitOverviewCache & { key: string } = {
      key: overviewKey(userId),
      groups: data.groups,
      invitations: data.invitations,
      savedAt: new Date().toISOString(),
    }
    await putRecord("split", record)
  } catch (error) {
    console.warn("[spendly/offline] could not save groups", error)
  }
}

export async function loadSplitOverview(
  userId: string
): Promise<SplitOverviewCache | null> {
  try {
    const record = await getRecord<SplitOverviewCache & { key: string }>(
      "split",
      overviewKey(userId)
    )
    if (!record) return null
    return {
      groups: record.groups ?? [],
      invitations: record.invitations ?? [],
      savedAt: record.savedAt,
    }
  } catch (error) {
    console.warn("[spendly/offline] could not read saved groups", error)
    return null
  }
}

export async function saveSplitGroup(
  userId: string,
  groupId: string,
  detail: SplitGroupDetail
): Promise<void> {
  try {
    const record: SplitGroupCacheRecord = {
      ...detail,
      key: groupKey(userId, groupId),
      savedAt: new Date().toISOString(),
    }
    await putRecord("split", record)
  } catch (error) {
    console.warn("[spendly/offline] could not save group data", error)
  }
}

export async function loadSplitGroup(
  userId: string,
  groupId: string
): Promise<SplitGroupDetail | null> {
  try {
    const record = await getRecord<SplitGroupCacheRecord>(
      "split",
      groupKey(userId, groupId)
    )
    if (!record) return null
    return {
      group: record.group ?? null,
      members: record.members ?? [],
      expenses: record.expenses ?? [],
      settlements: record.settlements ?? [],
    }
  } catch (error) {
    console.warn("[spendly/offline] could not read saved group data", error)
    return null
  }
}

/** Update only the member and expense lists of a cached group. */
export async function saveSplitGroupPart(
  userId: string,
  groupId: string,
  part: { members?: GroupMember[]; expenses?: GroupExpense[] }
): Promise<void> {
  const existing = await loadSplitGroup(userId, groupId)
  if (!existing) {
    await saveSplitGroup(userId, groupId, {
      group: null,
      members: part.members ?? [],
      expenses: part.expenses ?? [],
      settlements: [],
    })
    return
  }
  await saveSplitGroup(userId, groupId, {
    ...existing,
    members: part.members ?? existing.members,
    expenses: part.expenses ?? existing.expenses,
  })
}

/** Clear the pending mark after a queued shared expense reaches Supabase. */
export async function markCachedExpenseSynced(
  userId: string,
  groupId: string,
  expenseId: string
): Promise<void> {
  const existing = await loadSplitGroup(userId, groupId)
  if (!existing) return
  let changed = false
  const expenses = existing.expenses.map((expense) => {
    if (expense.id !== expenseId || !expense.pendingSync) return expense
    changed = true
    return { ...expense, pendingSync: false }
  })
  if (changed) await saveSplitGroup(userId, groupId, { ...existing, expenses })
}
