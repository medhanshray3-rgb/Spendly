import { jsPDF } from "jspdf"

type Member = { userId: string; fullName: string; email?: string }
type Expense = {
  id: string
  title: string
  description?: string
  amount: number
  paidBy: string
  paidByName?: string
  category?: string
  expenseDate: string
  participants: { userId: string; amountOwed: number }[]
}
type Settlement = { status: string; amount: number }
type Balance = { name: string; balance: number; userId?: string }
type Instruction = { from: string; to: string; amount: number }

export type GroupSettlementReportData = {
  groupName: string
  groupId: string
  members: Member[]
  expenses: Expense[]
  settlements: Settlement[]
  balances: Balance[]
  instructions: Instruction[]
  currency?: string
}

type RGB = [number, number, number]

// Spendly black base with green and red accents.
const INK: RGB = [13, 13, 15]
const MUTED: RGB = [108, 108, 116]
const LINE: RGB = [228, 228, 231]
const SOFT: RGB = [246, 246, 248]
const WHITE: RGB = [255, 255, 255]
const GREEN_BRIGHT: RGB = [34, 197, 94]
const GREEN: RGB = [22, 163, 74]
const GREEN_DARK: RGB = [21, 128, 61]
const GREEN_TINT: RGB = [240, 253, 244]
const GREEN_LINE: RGB = [187, 247, 208]
const RED_DARK: RGB = [185, 28, 28]
const RED: RGB = [220, 38, 38]

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

function normalizeCurrency(value?: string): string {
  const code = (value ?? "INR").toUpperCase()
  return /^[A-Z]{3}$/.test(code) ? code : "INR"
}

function pdfMoney(minor: number, currency: string): string {
  const symbols: Record<string, string> = {
    INR: "Rs. ",
    USD: "$",
    EUR: "EUR ",
    GBP: "GBP ",
    AED: "AED ",
    SGD: "S$",
    AUD: "A$",
    CAD: "C$",
  }
  const symbol = symbols[currency] ?? currency + " "
  const locale = currency === "INR" ? "en-IN" : "en-US"
  const amount = (Math.round(minor) / 100).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return symbol + amount
}

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.getDate() + " " + MONTHS[date.getMonth()] + " " + date.getFullYear()
}

function fileSafe(value: string): string {
  return value
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
}

/** Short one-page group settlement PDF: total bill, categories and who pays whom. */
export function generateGroupSettlementPdf(data: GroupSettlementReportData): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const ML = 14
  const CW = W - ML * 2
  const currency = normalizeCurrency(data.currency)
  const money = (minor: number) => pdfMoney(minor, currency)
  const groupName = (data.groupName || "Group").trim() || "Group"

  // ---------- Data ----------
  const resolveName = (id: string) =>
    data.members.find((m) => m.userId === id)?.fullName ?? id

  const expenseRows = data.expenses.map((e) => {
    const paidBy = (e.paidByName || resolveName(e.paidBy) || "").trim()
    const description = (e.description || "").trim()
    const subline = [paidBy ? "Paid by " + paidBy : "", description]
      .filter(Boolean)
      .join("  ·  ")
    return {
      title: (e.title || "Expense").trim() || "Expense",
      subline,
      amount: e.amount,
    }
  })
  let totalBill = 0
  for (const e of expenseRows) totalBill += e.amount

  const payments = data.instructions
    .map((tx) => ({
      from: resolveName(tx.from),
      to: resolveName(tx.to),
      amount: tx.amount,
    }))
    .sort((a, b) => b.amount - a.amount)

  const remaining = payments.reduce((s, x) => s + x.amount, 0)

  // ---------- Helpers ----------
  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])
  const stroke = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])
  const font = (
    size: number,
    style: "normal" | "bold",
    color: RGB,
    family: "helvetica" | "times" = "helvetica"
  ) => {
    doc.setFont(family, style)
    doc.setFontSize(size)
    doc.setTextColor(color[0], color[1], color[2])
  }

  const truncate = (value: string, maxWidth: number): string => {
    if (doc.getTextWidth(value) <= maxWidth) return value
    let cut = value
    while (cut.length > 1 && doc.getTextWidth(cut + "...") > maxWidth) {
      cut = cut.slice(0, -1)
    }
    return cut.trimEnd() + "..."
  }

  const fitSize = (
    value: string,
    maxWidth: number,
    startSize: number,
    style: "normal" | "bold",
    minSize = 6.5
  ) => {
    let size = startSize
    doc.setFont("helvetica", style)
    doc.setFontSize(size)
    while (size > minSize && doc.getTextWidth(value) > maxWidth) {
      size -= 0.4
      doc.setFontSize(size)
    }
    return size
  }

  const sectionTitle = (title: string) => {
    fill(GREEN_BRIGHT)
    doc.roundedRect(ML, y - 4, 2.2, 5.2, 1.1, 1.1, "F")
    font(12.5, "bold", INK)
    doc.text(title, ML + 5.4, y)
    y += 6.4
  }

  // ---------- Header ----------
  fill(INK)
  doc.rect(0, 0, W, 38, "F")
  fill([26, 26, 30])
  doc.circle(W - 10, 2, 22, "F")
  fill(GREEN_BRIGHT)
  doc.rect(0, 38, W, 1.4, "F")

  fill(GREEN_BRIGHT)
  doc.roundedRect(ML, 7.6, 9, 9, 2.3, 2.3, "F")
  font(12, "bold", INK)
  doc.text("S", ML + 4.5, 14.1, { align: "center" })
  font(15, "bold", WHITE)
  doc.text("Spendly", ML + 11.5, 14.2)
  font(7.6, "normal", [175, 178, 186])
  doc.text(formatDate(new Date()), W - ML, 14.2, { align: "right" })

  let nameSize = 23
  doc.setFont("times", "bold")
  doc.setFontSize(nameSize)
  while (nameSize > 14 && doc.getTextWidth(groupName) > CW) {
    nameSize -= 1
    doc.setFontSize(nameSize)
  }
  font(nameSize, "bold", WHITE, "times")
  doc.text(truncate(groupName, CW), ML, 30.4)

  let y = 47

  // ---------- Total bill ----------
  const heroH = 25
  fill(SOFT)
  doc.roundedRect(ML, y, CW, heroH, 3.2, 3.2, "F")
  fill(GREEN_BRIGHT)
  doc.roundedRect(ML, y + 4, 1.8, heroH - 8, 0.9, 0.9, "F")

  font(6.8, "bold", MUTED)
  doc.text("TOTAL BILL", ML + 7, y + 7.4, { charSpace: 0.4 })
  const billText = money(totalBill)
  const billSize = fitSize(billText, CW * 0.58, 19, "bold", 11)
  font(billSize, "bold", INK)
  doc.text(billText, ML + 7, y + 17.2)

  if (payments.length === 0) {
    font(8.4, "bold", GREEN_DARK)
    doc.text("ALL SETTLED", W - ML - 5, y + 14.6, { align: "right" })
  } else {
    font(6.8, "bold", MUTED)
    doc.text("TO SETTLE", W - ML - 5, y + 8.4, { align: "right", charSpace: 0.3 })
    const leftText = money(remaining)
    const leftSize = fitSize(leftText, CW * 0.34, 12.5, "bold", 8)
    font(leftSize, "bold", RED)
    doc.text(leftText, W - ML - 5, y + 16.6, { align: "right" })
  }
  y += heroH + 9

  // ---------- Fit expenses and payments on one page ----------
  const EXP_GAP = 1.6
  const PAY_GAP = 2.2
  const SECTION_TITLE_H = 6.4
  const LIST_TAIL = 6
  const NOTE_H = 5.5
  const bottom = H - 17

  const expBaseH: number[] = expenseRows.map((r) => (r.subline ? 11.6 : 8.8))
  const expMinH: number[] = expenseRows.map((r) => (r.subline ? 9.4 : 8.4))
  const payBaseH: number[] = payments.map(() => 12.4)
  const payMinH: number[] = payments.map(() => 8.4)

  const sumRows = (heights: number[], gap: number) =>
    heights.reduce((s, h) => s + h, 0) + Math.max(0, heights.length - 1) * gap

  const settledBoxH = payments.length === 0 ? 24 : 0
  const avail =
    bottom -
    y -
    SECTION_TITLE_H * 2 -
    LIST_TAIL * 2 -
    settledBoxH

  let expHeights: number[] = expBaseH.slice()
  let payHeights: number[] = payBaseH.slice()
  let visible = payments.length
  let hidden = 0

  const baseTotal = sumRows(expHeights, EXP_GAP) + sumRows(payHeights, PAY_GAP)
  if (baseTotal > avail) {
    const expMinTotal = sumRows(expMinH, EXP_GAP)
    const payMinTotal = sumRows(payMinH, PAY_GAP)
    if (expMinTotal + payMinTotal <= avail) {
      const room = avail - expMinTotal - payMinTotal
      const flex = baseTotal - expMinTotal - payMinTotal
      const k = flex > 0 ? Math.min(1, room / flex) : 0
      expHeights = expBaseH.map((b, i) => expMinH[i] + (b - expMinH[i]) * k)
      payHeights = payBaseH.map((b, i) => payMinH[i] + (b - payMinH[i]) * k)
    } else {
      const fitCount = (mins: number[], gap: number, budget: number) => {
        const all = sumRows(mins, gap)
        const limit = all <= budget ? budget : budget - NOTE_H
        let used = 0
        let count = 0
        for (const h of mins) {
          const next = count === 0 ? h : used + gap + h
          if (next > limit) break
          used = next
          count++
        }
        return Math.max(1, Math.min(mins.length, count))
      }
      const minSum = expMinTotal + payMinTotal
      const expShare = minSum > 0 ? expMinTotal / minSum : 1
      const expBudget = avail * expShare
      const payBudget = avail - expBudget
      expHeights = expMinH.slice(0, fitCount(expMinH, EXP_GAP, expBudget))
      visible = payMinH.length === 0 ? 0 : fitCount(payMinH, PAY_GAP, payBudget)
      payHeights = payMinH.slice(0, visible)
      hidden = payments.length - visible
    }
  }

  const expenseVisible = expenseRows
    .slice(0, expHeights.length)
    .map((r, i) => ({ ...r, height: expHeights[i] }))
  const expHidden = expenseRows.length - expenseVisible.length

  // ---------- Expenses ----------
  sectionTitle("Expenses")
  if (expenseVisible.length === 0) {
    font(8.6, "normal", MUTED)
    doc.text("No expenses yet.", ML + 1, y + 2.5)
    y += 11
  } else {
    for (const row of expenseVisible) {
      const top = y
      const rowH = row.height
      const hasDesc = !!row.subline
      const base = hasDesc ? top + rowH / 2 - 1.0 : top + rowH / 2 + 1.05
      fill(SOFT)
      doc.roundedRect(ML, top, CW, rowH, 2.2, 2.2, "F")

      fill(GREEN)
      doc.circle(ML + 5, top + rowH / 2, 1.5, "F")

      const amountText = money(row.amount)
      const aSize = fitSize(amountText, CW * 0.4, 8.8, "bold", 7)
      font(aSize, "bold", INK)
      doc.text(amountText, W - ML - 4.5, base, { align: "right" })
      const amountW = doc.getTextWidth(amountText)

      const textMax = CW - 9.2 - 4.5 - amountW - 3
      font(8.8, "bold", INK)
      doc.text(truncate(row.title, textMax), ML + 9.2, base)
      if (hasDesc) {
        font(7.2, "normal", MUTED)
        doc.text(truncate(row.subline, textMax), ML + 9.2, top + rowH - 2.1)
      }
      y = top + rowH + EXP_GAP
    }
    if (expHidden > 0) {
      font(7.4, "normal", MUTED)
      doc.text(
        "+ " + expHidden + " more expense" + (expHidden === 1 ? "" : "s") + ". Open the app to see all.",
        ML + 1,
        y + 1.6
      )
      y += NOTE_H
    }
    y += 2.4
  }

  // ---------- Who pays whom ----------
  sectionTitle("Who pays whom")
  if (payments.length === 0) {
    const boxH = 24
    fill(GREEN_TINT)
    stroke(GREEN_LINE)
    doc.setLineWidth(0.35)
    doc.roundedRect(ML, y, CW, boxH, 3.2, 3.2, "FD")
    font(15, "bold", GREEN_DARK, "times")
    doc.text("All settled up!", ML + 7, y + 11)
    font(8.4, "normal", MUTED)
    doc.text("No one needs to pay anyone.", ML + 7, y + 18)
    y += boxH
  } else {
    payments.slice(0, visible).forEach((tx, index) => {
      const top = y
      const rowH = payHeights[index]
      const gap = PAY_GAP
      fill(GREEN_TINT)
      stroke(GREEN_LINE)
      doc.setLineWidth(0.3)
      doc.roundedRect(ML, top, CW, rowH, 2.8, 2.8, "FD")

      const badgeX = ML + 8
      const badgeY = top + rowH / 2
      fill(GREEN)
      doc.circle(badgeX, badgeY, 3.3, "F")
      font(8.6, "bold", WHITE)
      doc.text(String(index + 1), badgeX, badgeY + 1.15, { align: "center" })

      const amountText = money(tx.amount)
      const amountSize = fitSize(amountText, CW * 0.38, 9.8, "bold", 7.4)
      font(amountSize, "bold", GREEN_DARK)
      const amountW = doc.getTextWidth(amountText)
      const pillW = amountW + 7.5
      const pillH = Math.min(8, rowH - 3.2)
      const pillX = W - ML - 3.6 - pillW
      const pillTop = top + (rowH - pillH) / 2
      fill(GREEN)
      doc.roundedRect(pillX, pillTop, pillW, pillH, pillH / 2, pillH / 2, "F")
      font(amountSize, "bold", WHITE)
      doc.text(amountText, pillX + pillW / 2, pillTop + pillH / 2 + amountSize * 0.115, {
        align: "center",
      })

      const textX = ML + 14.5
      const namesMax = pillX - 3.5 - textX
      const payText = " pays "
      font(7.6, "normal", MUTED)
      const payW = doc.getTextWidth(payText)
      const nameSpace = Math.max(12, namesMax - payW)

      let fromLabel = tx.from
      let toLabel = tx.to
      let size = 10
      doc.setFont("helvetica", "bold")
      doc.setFontSize(size)
      while (
        size > 6.8 &&
        doc.getTextWidth(fromLabel) + doc.getTextWidth(toLabel) > nameSpace
      ) {
        size -= 0.4
        doc.setFontSize(size)
      }
      if (doc.getTextWidth(fromLabel) + doc.getTextWidth(toLabel) > nameSpace) {
        fromLabel = truncate(fromLabel, nameSpace * 0.45)
        toLabel = truncate(toLabel, nameSpace - doc.getTextWidth(fromLabel))
      }

      const baseline = top + rowH / 2 + size * 0.13
      let cursor = textX
      font(size, "bold", RED_DARK)
      doc.text(fromLabel, cursor, baseline)
      cursor += doc.getTextWidth(fromLabel)
      font(7.6, "normal", MUTED)
      doc.text(payText, cursor, baseline + 0.15)
      cursor += payW
      font(size, "bold", GREEN_DARK)
      doc.text(toLabel, cursor, baseline + 0.15)

      y = top + rowH + gap
    })

    if (hidden > 0) {
      font(7.4, "normal", MUTED)
      doc.text(
        "+ " + hidden + " more payment" + (hidden === 1 ? "" : "s") + ". Open the app to see all.",
        ML + 1,
        Math.min(bottom, y + 2.2)
      )
    }
  }

  // ---------- Footer ----------
  stroke(LINE)
  doc.setLineWidth(0.25)
  doc.line(ML, H - 13, W - ML, H - 13)
  font(7.2, "normal", MUTED)
  doc.text("Spendly  |  Settlement summary", ML, H - 8.2)
  font(7.2, "bold", INK)
  doc.text(truncate(groupName, 90), W - ML, H - 8.2, { align: "right" })

  const safeName = fileSafe(groupName) || fileSafe(data.groupId) || "Group"
  doc.save("Spendly-Settlement-" + safeName + ".pdf")
}

export type PersonalReportData = {
  userName: string
  month: string
  currency?: string
  transactions: {
    date: string
    title: string
    type: string
    amount: number
    category: string
    description?: string
  }[]
  totalIncome: number
  totalExpense: number
}

/** Short one-page personal transactions PDF in the same style as the group settlement PDF. */
export function generatePersonalMonthlyPdf(data: PersonalReportData): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const ML = 14
  const CW = W - ML * 2
  const currency = normalizeCurrency(data.currency)
  const money = (minor: number) => pdfMoney(minor, currency)
  const monthLabel = (data.month || "Report").trim() || "Report"
  const userName = (data.userName || "Spendly User").trim() || "Spendly User"

  const rows = data.transactions.map((t) => {
    const typeLabel = t.type === "income" ? "Income" : "Expense"
    const category = (t.category || "").trim()
    const description = (t.description || "").trim()
    const subline = [typeLabel, category, description].filter(Boolean).join("  ·  ")
    return {
      title: (t.title || "Transaction").trim() || "Transaction",
      subline,
      amount: t.amount,
      isIncome: t.type === "income",
    }
  })
  const net = data.totalIncome - data.totalExpense

  // ---------- Helpers ----------
  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])
  const stroke = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])
  const font = (
    size: number,
    style: "normal" | "bold",
    color: RGB,
    family: "helvetica" | "times" = "helvetica"
  ) => {
    doc.setFont(family, style)
    doc.setFontSize(size)
    doc.setTextColor(color[0], color[1], color[2])
  }

  const truncate = (value: string, maxWidth: number): string => {
    if (doc.getTextWidth(value) <= maxWidth) return value
    let cut = value
    while (cut.length > 1 && doc.getTextWidth(cut + "...") > maxWidth) {
      cut = cut.slice(0, -1)
    }
    return cut.trimEnd() + "..."
  }

  const fitSize = (
    value: string,
    maxWidth: number,
    startSize: number,
    style: "normal" | "bold",
    minSize = 6.5
  ) => {
    let size = startSize
    doc.setFont("helvetica", style)
    doc.setFontSize(size)
    while (size > minSize && doc.getTextWidth(value) > maxWidth) {
      size -= 0.4
      doc.setFontSize(size)
    }
    return size
  }

  let y = 0
  const sectionTitle = (title: string) => {
    fill(GREEN_BRIGHT)
    doc.roundedRect(ML, y - 4, 2.2, 5.2, 1.1, 1.1, "F")
    font(12.5, "bold", INK)
    doc.text(title, ML + 5.4, y)
    y += 6.4
  }

  // ---------- Header ----------
  fill(INK)
  doc.rect(0, 0, W, 38, "F")
  fill([26, 26, 30])
  doc.circle(W - 10, 2, 22, "F")
  fill(GREEN_BRIGHT)
  doc.rect(0, 38, W, 1.4, "F")

  fill(GREEN_BRIGHT)
  doc.roundedRect(ML, 7.6, 9, 9, 2.3, 2.3, "F")
  font(12, "bold", INK)
  doc.text("S", ML + 4.5, 14.1, { align: "center" })
  font(15, "bold", WHITE)
  doc.text("Spendly", ML + 11.5, 14.2)
  font(7.6, "normal", [175, 178, 186])
  doc.text(formatDate(new Date()), W - ML, 14.2, { align: "right" })

  let nameSize = 23
  doc.setFont("times", "bold")
  doc.setFontSize(nameSize)
  while (nameSize > 14 && doc.getTextWidth(monthLabel) > CW) {
    nameSize -= 1
    doc.setFontSize(nameSize)
  }
  font(nameSize, "bold", WHITE, "times")
  doc.text(truncate(monthLabel, CW), ML, 30.4)

  y = 47

  // ---------- Summary ----------
  const heroH = 25
  fill(SOFT)
  doc.roundedRect(ML, y, CW, heroH, 3.2, 3.2, "F")
  fill(GREEN_BRIGHT)
  doc.roundedRect(ML, y + 4, 1.8, heroH - 8, 0.9, 0.9, "F")

  font(6.8, "bold", MUTED)
  doc.text("TOTAL SPENT", ML + 7, y + 7.4, { charSpace: 0.4 })
  const spentText = money(data.totalExpense)
  const spentSize = fitSize(spentText, CW * 0.5, 19, "bold", 11)
  font(spentSize, "bold", INK)
  doc.text(spentText, ML + 7, y + 17.2)

  const drawStat = (label: string, value: string, color: RGB, baseline: number) => {
    const valueSize = fitSize(value, CW * 0.34, 10, "bold", 7.4)
    font(valueSize, "bold", color)
    doc.text(value, W - ML - 5, baseline, { align: "right" })
    const valueW = doc.getTextWidth(value)
    font(7.2, "normal", MUTED)
    doc.text(label, W - ML - 5 - valueW - 2.4, baseline, { align: "right" })
  }
  drawStat("Income", money(data.totalIncome), GREEN_DARK, y + 10.4)
  drawStat("Net", money(net), net >= 0 ? GREEN_DARK : RED_DARK, y + 17.8)
  y += heroH + 9

  // ---------- Fit rows on one page ----------
  const ROW_GAP = 1.6
  const SECTION_TITLE_H = 6.4
  const NOTE_H = 5.5
  const bottom = H - 17
  const baseH: number[] = rows.map((r) => (r.subline ? 11.6 : 8.8))
  const minH: number[] = rows.map((r) => (r.subline ? 9.4 : 8.4))
  const sumRows = (heights: number[]) =>
    heights.reduce((s, h) => s + h, 0) + Math.max(0, heights.length - 1) * ROW_GAP

  const avail = bottom - y - SECTION_TITLE_H
  let heights: number[] = baseH.slice()
  if (rows.length > 0 && sumRows(heights) > avail) {
    const minTotal = sumRows(minH)
    if (minTotal <= avail) {
      const flex = sumRows(baseH) - minTotal
      const k = flex > 0 ? Math.min(1, (avail - minTotal) / flex) : 0
      heights = baseH.map((b, i) => minH[i] + (b - minH[i]) * k)
    } else {
      const limit = avail - NOTE_H
      let used = 0
      let count = 0
      for (const h of minH) {
        const next = count === 0 ? h : used + ROW_GAP + h
        if (next > limit) break
        used = next
        count++
      }
      heights = minH.slice(0, Math.max(1, count))
    }
  }
  const visibleRows = rows.slice(0, heights.length).map((r, i) => ({ ...r, height: heights[i] }))
  const hidden = rows.length - visibleRows.length

  // ---------- Transactions ----------
  sectionTitle("Transactions")
  if (visibleRows.length === 0) {
    font(8.6, "normal", MUTED)
    doc.text("No transactions in this view.", ML + 1, y + 2.5)
    y += 11
  } else {
    for (const row of visibleRows) {
      const top = y
      const rowH = row.height
      const hasSub = !!row.subline
      const base = hasSub ? top + rowH / 2 - 1.0 : top + rowH / 2 + 1.05
      const amountColor = row.isIncome ? GREEN_DARK : RED_DARK
      fill(SOFT)
      doc.roundedRect(ML, top, CW, rowH, 2.2, 2.2, "F")

      fill(row.isIncome ? GREEN : RED)
      doc.circle(ML + 5, top + rowH / 2, 1.5, "F")

      const amountText = (row.isIncome ? "+ " : "- ") + money(row.amount)
      const aSize = fitSize(amountText, CW * 0.4, 8.8, "bold", 7)
      font(aSize, "bold", amountColor)
      doc.text(amountText, W - ML - 4.5, base, { align: "right" })
      const amountW = doc.getTextWidth(amountText)

      const textMax = CW - 9.2 - 4.5 - amountW - 3
      font(8.8, "bold", INK)
      doc.text(truncate(row.title, textMax), ML + 9.2, base)
      if (hasSub) {
        font(7.2, "normal", MUTED)
        doc.text(truncate(row.subline, textMax), ML + 9.2, top + rowH - 2.1)
      }
      y = top + rowH + ROW_GAP
    }
    if (hidden > 0) {
      font(7.4, "normal", MUTED)
      doc.text(
        "+ " + hidden + " more transaction" + (hidden === 1 ? "" : "s") + ". Open the app to see all.",
        ML + 1,
        y + 1.6
      )
    }
  }

  // ---------- Footer ----------
  stroke(LINE)
  doc.setLineWidth(0.25)
  doc.line(ML, H - 13, W - ML, H - 13)
  font(7.2, "normal", MUTED)
  doc.text("Spendly  |  Monthly summary", ML, H - 8.2)
  font(7.2, "bold", INK)
  doc.text(truncate(userName, 90), W - ML, H - 8.2, { align: "right" })

  doc.save("Spendly-Monthly-" + (fileSafe(monthLabel) || "Report") + ".pdf")
}
