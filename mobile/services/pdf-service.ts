import * as Print from "expo-print"
import * as Sharing from "expo-sharing"
import { calculateSettlements, type Expense as EngineExpense, type Payment } from "../../shared/business-logic/settlement"
import { formatMoney, isCurrencyCode, type CurrencyCode } from "../../shared/utils/money"
import { getMonthSpending, monthKey } from "../../shared/business-logic/budget"
import type { Transaction } from "../../shared/types/transactions"
import {
  fetchGroup,
  fetchGroupMembers,
  fetchGroupExpenses,
  fetchSettlements,
} from "./split-service"
import { loadLocalFinance } from "./offline/db"
import { mapTransactionRow } from "./mappers"
import { loadCache } from "./cache"

/*
 * PDF reports for mobile.
 * expo-print turns the Spendly HTML design into a PDF file. The personal
 * report reads the SQLite store on this device, so it uses the same records,
 * categories and currency as the app and also works offline. The group report
 * uses fresh Supabase data and falls back to the last cached group copy.
 */

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function safeName(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "Spendly"
  )
}

function currencyOf(value?: string): CurrencyCode {
  return isCurrencyCode(value) ? value : "INR"
}

const BASE_STYLE = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0d0d0f; background: #ffffff; }
  .header { background: #0d0d0f; color: #ffffff; padding: 26px 28px 22px; position: relative; border-bottom: 5px solid #22c55e; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; }
  .mark { width: 26px; height: 26px; border-radius: 8px; background: #22c55e; color: #0d0d0f; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; }
  .date { position: absolute; right: 28px; top: 31px; font-size: 11px; color: #b5b8c0; }
  h1 { font-family: Georgia, "Times New Roman", serif; font-size: 30px; margin: 20px 0 0; line-height: 1.1; }
  .sub { color: #b5b8c0; font-size: 12px; margin-top: 4px; }
  .content { padding: 22px 28px 24px; }
  .hero { background: #f6f6f8; border-radius: 14px; padding: 16px 18px; border-left: 5px solid #22c55e; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .label { font-size: 10px; letter-spacing: 1px; color: #6c6c74; font-weight: 700; text-transform: uppercase; }
  .hero-value { font-size: 26px; font-weight: 800; margin-top: 4px; }
  .stat { text-align: right; }
  .stat-value { font-size: 16px; font-weight: 700; margin-top: 3px; }
  h2 { font-size: 16px; margin: 22px 0 9px; padding-left: 10px; border-left: 4px solid #22c55e; }
  .row { background: #f6f6f8; border-radius: 10px; padding: 9px 12px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .row-title { font-size: 12px; font-weight: 700; }
  .row-sub { font-size: 10px; color: #6c6c74; margin-top: 2px; }
  .amount { font-size: 12px; font-weight: 700; white-space: nowrap; }
  .green { color: #15803d; }
  .red { color: #b91c1c; }
  .pay { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 9px 12px; margin-bottom: 6px; display: flex; justify-content: space-between; gap: 10px; font-size: 12px; }
  .pill { background: #22c55e; color: #ffffff; border-radius: 999px; padding: 3px 10px; font-weight: 700; font-size: 11px; white-space: nowrap; }
  .empty { color: #6c6c74; font-size: 12px; background: #f6f6f8; border-radius: 10px; padding: 12px; }
  .footer { margin-top: 22px; border-top: 1px solid #e4e4e7; padding-top: 9px; display: flex; justify-content: space-between; font-size: 10px; color: #6c6c74; }
`

function page(title: string, subtitle: string, body: string): string {
  const now = new Date()
  const dateText = now.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
  return `<!doctype html><html><head><meta charset="utf-8" /><style>${BASE_STYLE}</style></head>
  <body>
    <div class="header">
      <div class="brand"><span class="mark">S</span> Spendly</div>
      <div class="date">${esc(dateText)}</div>
      <h1>${esc(title)}</h1>
      <div class="sub">${esc(subtitle)}</div>
    </div>
    <div class="content">${body}</div>
    <div class="footer"><span>Spendly · ${esc(subtitle)}</span><span>${esc(title)}</span></div>
  </body></html>`
}

async function shareOrThrow(html: string, dialogTitle: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html })
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.")
  }
  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle,
  })
}

// --- Group settlement report --------------------------------------------------
type CachedGroup = {
  group: Awaited<ReturnType<typeof fetchGroup>>
  members: Awaited<ReturnType<typeof fetchGroupMembers>>
  expenses: Awaited<ReturnType<typeof fetchGroupExpenses>>
  settlements: Awaited<ReturnType<typeof fetchSettlements>>
}

export async function buildGroupSettlementHtml(groupId: string): Promise<{
  html: string
  groupName: string
}> {
  let bundle: CachedGroup
  try {
    const [group, members, expenses, settlements] = await Promise.all([
      fetchGroup(groupId),
      fetchGroupMembers(groupId),
      fetchGroupExpenses(groupId),
      fetchSettlements(groupId),
    ])
    bundle = { group, members, expenses, settlements }
  } catch (caught) {
    const cached = await loadCache<CachedGroup>(`group:${groupId}`)
    if (!cached) throw caught
    bundle = cached.data
  }
  const { group, members, expenses, settlements } = bundle

  const currency = currencyOf(expenses[0]?.currency)
  const nameOf = (id: string) =>
    members.find((m) => m.userId === id)?.fullName ?? "Member"

  const engineExpenses: EngineExpense[] = expenses.map((e) => {
    const shares: Record<string, number> = {}
    for (const p of e.participants) shares[p.userId] = p.amountOwed
    return {
      id: e.id,
      payers: [{ userId: e.paidBy, amount: e.amount }],
      shares,
    }
  })
  const payments: Payment[] = settlements
    .filter((s) => s.status === "completed")
    .map((s) => ({
      from: s.fromUser,
      to: s.toUser,
      amount: s.amount,
      status: "confirmed" as const,
    }))

  let result: ReturnType<typeof calculateSettlements> = {
    balances: {},
    transactions: [],
  }
  try {
    result = calculateSettlements(engineExpenses, payments)
  } catch {
    result = { balances: {}, transactions: [] }
  }

  const totalBill = expenses.reduce((sum, e) => sum + e.amount, 0)
  const toSettle = result.transactions.reduce((sum, t) => sum + t.amount, 0)

  const expenseRows = expenses
    .slice(0, 40)
    .map((e) => {
      const sub = [`Paid by ${esc(e.paidByName || nameOf(e.paidBy))}`]
      if (e.description?.trim()) sub.push(esc(e.description.trim()))
      return `<div class="row"><div><div class="row-title">${esc(e.title)}</div><div class="row-sub">${sub.join(" · ")}</div></div><div class="amount">${esc(formatMoney(e.amount, currency))}</div></div>`
    })
    .join("")
  const hiddenExpenses = expenses.length - Math.min(expenses.length, 40)

  const paymentRows = result.transactions.length === 0
    ? `<div class="empty">All settled up. No one needs to pay anyone.</div>`
    : result.transactions
        .slice(0, 40)
        .map((t) => {
          const amount = esc(formatMoney(t.amount, currency))
          return `<div class="pay"><div><strong class="red">${esc(nameOf(t.from))}</strong> pays <strong class="green">${esc(nameOf(t.to))}</strong></div><span class="pill">${amount}</span></div>`
        })
        .join("")

  const body = `
    <div class="hero">
      <div><div class="label">Total bill</div><div class="hero-value">${esc(formatMoney(totalBill, currency))}</div></div>
      <div class="stat"><div class="label">${result.transactions.length === 0 ? "Status" : "To settle"}</div><div class="stat-value ${result.transactions.length === 0 ? "green" : "red"}">${result.transactions.length === 0 ? "All settled" : esc(formatMoney(toSettle, currency))}</div></div>
    </div>
    <h2>Expenses</h2>
    ${expenseRows || `<div class="empty">No expenses yet.</div>`}
    ${hiddenExpenses > 0 ? `<div class="row-sub">+ ${hiddenExpenses} more expense${hiddenExpenses === 1 ? "" : "s"}. Open the app to see all.</div>` : ""}
    <h2>Who pays whom</h2>
    ${paymentRows}
  `

  const groupName = group.name || "Group"
  return {
    html: page(groupName, "Settlement summary", body),
    groupName,
  }
}

export async function previewGroupPdf(groupId: string): Promise<void> {
  const { html } = await buildGroupSettlementHtml(groupId)
  await Print.printAsync({ html })
}

export async function shareGroupPdf(groupId: string): Promise<void> {
  const { html, groupName } = await buildGroupSettlementHtml(groupId)
  await shareOrThrow(html, `Spendly-Settlement-${safeName(groupName)}.pdf`)
}

// --- Personal monthly report --------------------------------------------------
function monthRange(month: Date): { from: string; to: string; key: string } {
  const year = month.getFullYear()
  const m = month.getMonth()
  const from = `${year}-${String(m + 1).padStart(2, "0")}-01`
  const last = new Date(year, m + 1, 0).getDate()
  const to = `${year}-${String(m + 1).padStart(2, "0")}-${String(last).padStart(2, "0")}`
  return { from, to, key: monthKey(month) }
}

export async function buildPersonalReportHtml(
  userId: string,
  userName: string,
  month: Date = new Date()
): Promise<{ html: string; monthLabel: string }> {
  const local = await loadLocalFinance(userId)
  const transactions: Transaction[] = local.transactions.map((row) =>
    mapTransactionRow(row, local.categories)
  )
  const { from, to } = monthRange(month)
  const rows = transactions.filter((t) => t.date >= from && t.date <= to)
  const label = month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
  const spent = getMonthSpending(transactions, month).total
  const income = rows
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0)
  const net = income - spent
  const currency = currencyOf(local.preferences?.currency)

  const sorted = [...rows].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  )
  const visible = sorted.slice(0, 40)
  const hidden = sorted.length - visible.length

  const rowHtml = visible
    .map((t) => {
      const isIncome = t.type === "income"
      const sub = [isIncome ? "Income" : "Expense", t.description?.trim()]
        .filter(Boolean)
        .join(" · ")
      return `<div class="row"><div><div class="row-title">${esc(t.title)}</div><div class="row-sub">${esc(t.date)}${sub ? ` · ${esc(sub)}` : ""}</div></div><div class="amount ${isIncome ? "green" : "red"}">${isIncome ? "+ " : "- "}${esc(formatMoney(t.amount, currency))}</div></div>`
    })
    .join("")

  const body = `
    <div class="hero">
      <div><div class="label">Total spent</div><div class="hero-value">${esc(formatMoney(spent, currency))}</div></div>
      <div class="stat"><div class="label">Income</div><div class="stat-value green">${esc(formatMoney(income, currency))}</div><div class="label" style="margin-top:8px">Net</div><div class="stat-value ${net >= 0 ? "green" : "red"}">${esc(formatMoney(net, currency))}</div></div>
    </div>
    <h2>Transactions</h2>
    ${rowHtml || `<div class="empty">No transactions in this month.</div>`}
    ${hidden > 0 ? `<div class="row-sub">+ ${hidden} more transaction${hidden === 1 ? "" : "s"}. Open the app to see all.</div>` : ""}
  `
  const title = `${userName || "Spendly User"} · ${label}`
  return {
    html: page(label, "Monthly financial report", body),
    monthLabel: title,
  }
}

export async function previewPersonalPdf(
  userId: string,
  userName: string,
  month: Date = new Date()
): Promise<void> {
  const { html } = await buildPersonalReportHtml(userId, userName, month)
  await Print.printAsync({ html })
}

export async function sharePersonalPdf(
  userId: string,
  userName: string,
  month: Date = new Date()
): Promise<void> {
  const { html, monthLabel } = await buildPersonalReportHtml(userId, userName, month)
  await shareOrThrow(html, `Spendly-Monthly-${safeName(monthLabel)}.pdf`)
}
