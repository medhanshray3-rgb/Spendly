import { supabase } from "@/lib/supabase/client"
import type { Database } from "@/lib/supabase/database.types"
import { BUILT_IN_CATEGORY_IDS } from "@/lib/data/mappers"

type SplitGroupRow = Database["public"]["Tables"]["split_groups"]["Row"]
type GroupMemberRow = Database["public"]["Tables"]["group_members"]["Row"]
type SharedExpenseRow = Database["public"]["Tables"]["shared_expenses"]["Row"]
type ExpenseParticipantRow = Database["public"]["Tables"]["expense_participants"]["Row"]
type SettlementRow = Database["public"]["Tables"]["settlements"]["Row"]
type GroupInvitationRow = Database["public"]["Tables"]["group_invitations"]["Row"]
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"]

export type GroupSummary = {
  id: string
  name: string
  description: string
  purpose: string
  imageUrl: string | null
  createdBy: string
  inviteCode: string
  createdAt: string
  role: "owner" | "admin" | "member"
  memberCount: number
}

export type GroupMember = {
  id: string
  userId: string
  role: "owner" | "admin" | "member"
  joinedAt: string
  fullName: string
  email: string | null
  avatarUrl: string | null
}

export type ExpenseParticipant = {
  userId: string
  amountOwed: number
  shareUnits: number | null
}

export type GroupExpense = {
  id: string
  groupId: string
  title: string
  description: string
  amount: number
  currency: string
  splitType: "equal" | "exact" | "percentage" | "shares"
  category: string
  paidBy: string
  paidByName: string
  expenseDate: string
  createdAt: string
  participants: ExpenseParticipant[]
  /** True while a shared expense saved offline waits to reach Supabase. */
  pendingSync?: boolean
}

export type Settlement = {
  id: string
  groupId: string
  fromUser: string
  fromName: string
  toUser: string
  toName: string
  amount: number
  note: string
  status: "pending" | "completed" | "cancelled" | "rejected" | "disputed"
  createdAt: string
}

export type SettlementEvent = {
  id: string
  settlementId: string
  groupId: string
  actorId: string
  action: string
  note: string
  createdAt: string
}

export type Invitation = {
  id: string
  groupId: string
  invitedEmail: string | null
  status: string
  createdAt: string
  token: string
}

function fail(
  error: { message?: string; code?: string | null } | null,
  fallback: string
): never {
  const raw = error?.message ?? ""
  const code = error?.code ?? ""

  if (/^(ERROR|duplicate|relation|column|syntax|invalid input)/i.test(raw)) {
    console.error("[spendly/split]", code, raw)
    throw new Error(fallback)
  }
  if (code === "42501" || /row-level security|permission denied/i.test(raw)) {
    throw new Error("You do not have permission to do that.")
  }
  if (code === "PGRST301" || /jwt|not authenticated/i.test(raw)) {
    throw new Error("Your session has expired. Sign in again.")
  }
  if (code === "23505") {
    throw new Error("That record already exists.")
  }
  if (code === "23503") {
    throw new Error("This record is linked to missing data. Reload the page.")
  }
  if (/failed to fetch|networkerror|load failed/i.test(raw)) {
    throw new Error("Could not reach the server. Check your internet connection.")
  }
  // Messages raised by our own database functions are written for users.
  if (
    raw &&
    raw.length <= 160 &&
    !/violates|constraint|PGRST/i.test(raw)
  ) {
    throw new Error(raw)
  }
  console.error("[spendly/split]", code, raw)
  throw new Error(fallback)
}

const CATEGORY_NAME_BY_ID = new Map<string, string>(
  Object.entries(BUILT_IN_CATEGORY_IDS).map(([name, id]) => [id, name])
)

function sharedExpenseCategory(categoryId: string | null): string {
  if (!categoryId) return "Other"
  return CATEGORY_NAME_BY_ID.get(categoryId) ?? "Other"
}

export async function fetchMyGroups(userId: string): Promise<GroupSummary[]> {
  let result: { data: unknown; error: { message?: string } | null } = await supabase
    .from("group_members")
    .select("role, split_groups(*)")
    .eq("user_id", userId)

  if (result.error && /purpose|image_url/i.test(result.error.message ?? "")) {
    result = await supabase
      .from("group_members")
      .select("role, split_groups(id,name,description,created_by,invite_code,created_at,updated_at)")
      .eq("user_id", userId)
  }

  const { data, error } = result as { data: unknown; error: { message?: string } | null }
  if (error) fail(error, "Could not load your groups.")

  const rows = (data ?? []) as unknown as {
    role: GroupMemberRow["role"]
    split_groups: SplitGroupRow | null
  }[]

  const groups: GroupSummary[] = []
  for (const row of rows) {
    const g = row.split_groups
    if (!g) continue
    // member count
    const { count } = await supabase
      .from("group_members")
      .select("id", { count: "exact", head: true })
      .eq("group_id", g.id)
    groups.push({
      id: g.id,
      name: g.name,
      description: g.description,
      purpose: (g as SplitGroupRow & { purpose?: string }).purpose ?? "",
      imageUrl: (g as SplitGroupRow & { image_url?: string | null }).image_url ?? null,
      createdBy: g.created_by,
      inviteCode: g.invite_code,
      createdAt: g.created_at,
      role: row.role,
      memberCount: count ?? 0,
    })
  }
  return groups
}

export async function createGroup(input: {
  name: string
  description: string
  purpose?: string
  imageUrl?: string | null
}): Promise<string> {
  const { data, error } = await supabase.rpc("create_split_group", {
    group_name: input.name,
    group_description: input.description,
  })
  if (error) fail(error, "Could not create the group.")
  const groupId = data as string

  // Optional fields are stored after creation (owner is an admin).
  const patch: Database["public"]["Tables"]["split_groups"]["Update"] = {}
  if (input.purpose) patch.purpose = input.purpose
  if (input.imageUrl) patch.image_url = input.imageUrl
  if (Object.keys(patch).length > 0) {
    const { error: uError } = await supabase
      .from("split_groups")
      .update(patch)
      .eq("id", groupId)
    if (uError && !/purpose|image_url/i.test(uError.message ?? "")) {
      fail(uError, "Could not update the group.")
    }
  }
  return groupId
}

export async function fetchGroup(groupId: string): Promise<SplitGroupRow & {
  purpose?: string
  image_url?: string | null
}> {
  let result: { data: unknown; error: { message?: string } | null } = await supabase
    .from("split_groups")
    .select("*")
    .eq("id", groupId)
    .single()
  if (result.error && /purpose|image_url/i.test(result.error.message ?? "")) {
    result = await supabase
      .from("split_groups")
      .select("id,name,description,created_by,invite_code,created_at,updated_at")
      .eq("id", groupId)
      .single()
  }
  const { data, error } = result as { data: unknown; error: { message?: string } | null }
  if (error) fail(error, "Could not load the group.")
  return data as SplitGroupRow & { purpose?: string; image_url?: string | null }
}

export async function updateGroup(
  groupId: string,
  patch: { name?: string; description?: string; purpose?: string; imageUrl?: string | null }
): Promise<void> {
  const body: Database["public"]["Tables"]["split_groups"]["Update"] = {}
  if (patch.name !== undefined) body.name = patch.name
  if (patch.description !== undefined) body.description = patch.description
  if (patch.purpose !== undefined) body.purpose = patch.purpose
  if (patch.imageUrl !== undefined) body.image_url = patch.imageUrl
  const { error } = await supabase.from("split_groups").update(body).eq("id", groupId)
  if (error) {
    if (/purpose|image_url/i.test(error.message ?? "")) {
      // Retry with only the base columns.
      const base: Database["public"]["Tables"]["split_groups"]["Update"] = {}
      if (patch.name !== undefined) base.name = patch.name
      if (patch.description !== undefined) base.description = patch.description
      const { error: baseError } = await supabase
        .from("split_groups")
        .update(base)
        .eq("id", groupId)
      if (baseError) fail(baseError, "Could not update the group.")
    } else {
      fail(error, "Could not update the group.")
    }
  }
}

export async function deleteGroup(groupId: string): Promise<void> {
  const { error } = await supabase.from("split_groups").delete().eq("id", groupId)
  if (error) fail(error, "Could not delete the group.")
}

export async function fetchGroupMembers(groupId: string): Promise<GroupMember[]> {
  const { data, error } = await supabase
    .from("group_members")
    .select("id, user_id, role, joined_at, profiles(*)")
    .eq("group_id", groupId)
  if (error) fail(error, "Could not load group members.")

  const rows = (data ?? []) as unknown as (GroupMemberRow & {
    profiles: ProfileRow | null
  })[]
  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    role: row.role,
    joinedAt: row.joined_at,
    fullName: row.profiles?.full_name || row.profiles?.email || "Member",
    email: row.profiles?.email ?? null,
    avatarUrl: row.profiles?.avatar_url ?? null,
  }))
}

export async function removeGroupMember(groupId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", userId)
  if (error) fail(error, "Could not remove the member.")
}

export async function inviteMember(groupId: string, email: string): Promise<void> {
  const { error } = await supabase.from("group_invitations").insert({
    group_id: groupId,
    invited_email: email.trim().toLowerCase(),
  })
  if (error) fail(error, "Could not send the invitation.")
}

export async function fetchPendingInvitationsForEmail(email: string): Promise<Invitation[]> {
  const { data, error } = await supabase
    .from("group_invitations")
    .select("*")
    .eq("invited_email", email.trim().toLowerCase())
    .eq("status", "pending")
  if (error) fail(error, "Could not load invitations.")
  const rows = (data ?? []) as GroupInvitationRow[]
  return rows.map((r) => ({
    id: r.id,
    groupId: r.group_id,
    invitedEmail: r.invited_email,
    status: r.status,
    createdAt: r.created_at,
    token: r.token,
  }))
}

export async function acceptInvitation(token: string): Promise<string> {
  const { data, error } = await supabase.rpc("accept_group_invitation", {
    invitation_token: token,
  })
  if (error) fail(error, "Could not join the group.")
  return data as string
}

export async function fetchInvitations(groupId: string): Promise<Invitation[]> {
  const { data, error } = await supabase
    .from("group_invitations")
    .select("*")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false })
  if (error) fail(error, "Could not load invitations.")
  const rows = (data ?? []) as GroupInvitationRow[]
  return rows.map((r) => ({
    id: r.id,
    groupId: r.group_id,
    invitedEmail: r.invited_email,
    status: r.status,
    createdAt: r.created_at,
    token: r.token,
  }))
}

export async function fetchGroupExpenses(groupId: string): Promise<GroupExpense[]> {
  const { data, error } = await supabase
    .from("shared_expenses")
    .select("*, expense_participants(*)")
    .eq("group_id", groupId)
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false })
  if (error) fail(error, "Could not load group expenses.")

  const rows = (data ?? []) as unknown as (SharedExpenseRow & {
    expense_participants: ExpenseParticipantRow[]
  })[]

  // paid by names
  const paidByIds = [...new Set(rows.map((r) => r.paid_by))]
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", paidByIds)
  const nameMap = new Map<string, string>()
  for (const p of (profiles ?? []) as ProfileRow[]) {
    nameMap.set(p.id, p.full_name || p.email || "Member")
  }

  return rows.map((r) => ({
    id: r.id,
    groupId: r.group_id,
    title: r.title,
    description: r.description,
    amount: r.amount,
    currency: r.currency,
    splitType: r.split_type,
    category: sharedExpenseCategory(r.category_id),
    paidBy: r.paid_by,
    paidByName: nameMap.get(r.paid_by) ?? "Member",
    expenseDate: r.expense_date,
    createdAt: r.created_at,
    participants: (r.expense_participants ?? []).map((p) => ({
      userId: p.user_id,
      amountOwed: p.amount_owed,
      shareUnits: p.share_units,
    })),
  }))
}

export async function addGroupExpense(input: {
  groupId: string
  title: string
  description?: string
  amount: number
  currency: string
  paidBy: string
  splitType: "equal" | "exact" | "percentage" | "shares"
  expenseDate: string
  categoryId?: string | null
  participants: { userId: string; amountOwed: number; shareUnits?: number | null }[]
}): Promise<void> {
  const { error } = await supabase.rpc("create_shared_expense", {
    p_group_id: input.groupId,
    p_title: input.title,
    p_description: input.description ?? "",
    p_amount: input.amount,
    p_currency: input.currency,
    p_paid_by: input.paidBy,
    p_split_type: input.splitType,
    p_expense_date: input.expenseDate,
    p_category_id: input.categoryId ?? null,
    p_participants: input.participants.map((p) => ({
      user_id: p.userId,
      amount_owed: p.amountOwed,
      share_units: p.shareUnits ?? null,
    })),
  })
  if (error) fail(error, "Could not save the expense.")
}

export async function deleteGroupExpense(expenseId: string): Promise<void> {
  const { error } = await supabase.from("shared_expenses").delete().eq("id", expenseId)
  if (error) fail(error, "Could not delete the expense.")
}

export async function fetchSettlements(groupId: string): Promise<Settlement[]> {
  const { data, error } = await supabase
    .from("settlements")
    .select("*")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false })
  if (error) fail(error, "Could not load settlements.")
  const rows = (data ?? []) as SettlementRow[]
  const ids = [...new Set(rows.flatMap((r) => [r.from_user, r.to_user]))]
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", ids)
  const nameMap = new Map<string, string>()
  for (const p of (profiles ?? []) as ProfileRow[]) {
    nameMap.set(p.id, p.full_name || p.email || "Member")
  }
  return rows.map((r) => ({
    id: r.id,
    groupId: r.group_id,
    fromUser: r.from_user,
    fromName: nameMap.get(r.from_user) ?? "Member",
    toUser: r.to_user,
    toName: nameMap.get(r.to_user) ?? "Member",
    amount: r.amount,
    note: r.note,
    status: r.status,
    createdAt: r.created_at,
  }))
}

export type InvitationDetails = {
  found: boolean
  id?: string
  token?: string
  groupId?: string
  groupName?: string
  groupDescription?: string
  groupPurpose?: string
  groupImageUrl?: string | null
  memberCount?: number
  invitedByName?: string
  status?: string
  expiresAt?: string
  expired?: boolean
}

export async function fetchInvitationDetails(token: string): Promise<InvitationDetails> {
  const { data, error } = await supabase.rpc("get_invitation_details", {
    invitation_token: token,
  })
  if (error) fail(error, "Could not load the invitation.")
  const row = (data ?? {}) as Record<string, unknown>
  return {
    found: Boolean(row.found),
    id: row.id as string | undefined,
    token: row.token as string | undefined,
    groupId: row.group_id as string | undefined,
    groupName: row.group_name as string | undefined,
    groupDescription: row.group_description as string | undefined,
    groupPurpose: row.group_purpose as string | undefined,
    groupImageUrl: (row.group_image_url as string | null) ?? null,
    memberCount: row.member_count as number | undefined,
    invitedByName: row.invited_by_name as string | undefined,
    status: row.status as string | undefined,
    expiresAt: row.expires_at as string | undefined,
    expired: Boolean(row.expired),
  }
}

export async function createLinkInvitation(groupId: string): Promise<string> {
  const { data, error } = await supabase
    .from("group_invitations")
    .insert({
      group_id: groupId,
      invited_email: null,
    })
    .select("token")
    .single()
  if (error) fail(error, "Could not create the invitation link.")
  return (data as { token: string }).token
}

export async function revokeInvitation(invitationId: string): Promise<void> {
  const { error } = await supabase
    .from("group_invitations")
    .update({ status: "revoked" })
    .eq("id", invitationId)
  if (error) fail(error, "Could not revoke the invitation.")
}

export async function fetchSettlementEvents(settlementId: string): Promise<SettlementEvent[]> {
  const { data, error } = await supabase
    .from("settlement_events")
    .select("*")
    .eq("settlement_id", settlementId)
    .order("created_at", { ascending: true })
  if (error) fail(error, "Could not load settlement events.")
  const rows = (data ?? []) as any[]
  return rows.map((r) => ({
    id: r.id,
    settlementId: r.settlement_id,
    groupId: r.group_id,
    actorId: r.actor_id,
    action: r.action,
    note: r.note,
    createdAt: r.created_at,
  }))
}

async function insertSettlementEvent(input: {
  settlementId: string
  groupId: string
  action: string
  note?: string
}): Promise<void> {
  const { error } = await supabase.from("settlement_events").insert({
    settlement_id: input.settlementId,
    group_id: input.groupId,
    actor_id: (await supabase.auth.getUser()).data.user?.id ?? "",
    action: input.action,
    note: input.note ?? "",
  })
  if (error) fail(error, "Could not record settlement event.")
}

export async function markSettlementPaid(input: {
  groupId: string
  fromUser: string
  toUser: string
  amount: number
  note?: string
}): Promise<string> {
  const { data, error } = await supabase
    .from("settlements")
    .insert({
      group_id: input.groupId,
      from_user: input.fromUser,
      to_user: input.toUser,
      amount: input.amount,
      note: input.note ?? "",
      status: "pending",
    })
    .select("id")
    .single()
  if (error) fail(error, "Could not create settlement.")
  const id = (data as { id: string }).id
  await insertSettlementEvent({
    settlementId: id,
    groupId: input.groupId,
    action: "marked_paid",
    note: input.note ?? "",
  })
  return id
}

async function currentUserId(): Promise<string> {
  const uid = (await supabase.auth.getUser()).data.user?.id
  if (!uid) throw new Error("Sign in again, then try once more.")
  return uid
}

export async function confirmSettlement(settlementId: string, groupId: string): Promise<void> {
  const uid = await currentUserId()
  const { data, error } = await supabase
    .from("settlements")
    .update({ status: "completed", confirmed_at: new Date().toISOString(), confirmed_by: uid })
    .eq("id", settlementId)
    .eq("to_user", uid)
    .eq("status", "pending")
    .select("id")
  if (error) fail(error, "Could not confirm settlement.")
  if (!data || data.length === 0) {
    throw new Error("Only the receiver can confirm a pending payment.")
  }
  await insertSettlementEvent({ settlementId, groupId, action: "confirmed" })
}

export async function rejectSettlement(settlementId: string, groupId: string, note?: string): Promise<void> {
  const uid = await currentUserId()
  const { data, error } = await supabase
    .from("settlements")
    .update({ status: "rejected", rejected_at: new Date().toISOString() })
    .eq("id", settlementId)
    .eq("to_user", uid)
    .eq("status", "pending")
    .select("id")
  if (error) fail(error, "Could not reject settlement.")
  if (!data || data.length === 0) {
    throw new Error("Only the receiver can reject a pending payment.")
  }
  await insertSettlementEvent({ settlementId, groupId, action: "rejected", note })
}

export async function disputeSettlement(settlementId: string, groupId: string, note?: string): Promise<void> {
  const uid = await currentUserId()
  const { data, error } = await supabase
    .from("settlements")
    .update({ status: "disputed", disputed_at: new Date().toISOString() })
    .eq("id", settlementId)
    .eq("to_user", uid)
    .eq("status", "pending")
    .select("id")
  if (error) fail(error, "Could not dispute settlement.")
  if (!data || data.length === 0) {
    throw new Error("Only the receiver can dispute a pending payment.")
  }
  await insertSettlementEvent({ settlementId, groupId, action: "disputed", note })
}

export async function cancelSettlement(settlementId: string, groupId: string): Promise<void> {
  const uid = await currentUserId()
  const { data, error } = await supabase
    .from("settlements")
    .update({ status: "cancelled" })
    .eq("id", settlementId)
    .eq("created_by", uid)
    .eq("status", "pending")
    .select("id")
  if (error) fail(error, "Could not cancel settlement.")
  if (!data || data.length === 0) {
    throw new Error("Only the payer can cancel a pending payment.")
  }
  await insertSettlementEvent({ settlementId, groupId, action: "cancelled" })
}
