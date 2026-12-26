import { useState } from "react"
import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useFinance } from "@/lib/finance/finance-context"
import { SYNC_STATUS_LABEL } from "@/lib/offline/status"
import { formatMoney } from "@/lib/money"
import type {
  QueueItem,
  SyncStatus,
  TransactionColumnsPayload,
  TransactionRow,
} from "@/lib/offline/types"
import type { Transaction } from "@/lib/transactions"
import { cn } from "@/lib/utils"

const STATUS_DOT: Record<SyncStatus, string> = {
  online: "bg-primary",
  offline: "bg-muted-foreground",
  syncing: "bg-sky-400 animate-pulse",
  pending: "bg-amber-400",
  failed: "bg-destructive",
}

const STATUS_HELP: Record<SyncStatus, string> = {
  online: "Connected. Every change is saved to Spendly.",
  offline:
    "You are offline. You can keep using the app. Changes stay on this device and sync when the connection is back.",
  syncing: "Sending your changes to Spendly…",
  pending: "Some changes have not reached Spendly yet.",
  failed: "Some changes could not be synced. Review them below.",
}

function itemTitle(item: QueueItem, transactions: Transaction[]): string {
  if (item.entity === "transaction") {
    const local = transactions.find(
      (transaction) => transaction.id === item.entityId
    )
    if (item.op === "update") {
      const payload = item.payload as TransactionColumnsPayload
      return payload.title || local?.title || "Transaction"
    }
    if (item.op === "create") {
      const payload = item.payload as TransactionRow
      return payload.title || local?.title || "Transaction"
    }
    return local?.title ?? item.serverRow?.title ?? "Transaction"
  }
  if (item.entity === "shared_expense") {
    const payload = item.payload as { title?: string }
    return payload.title || "Shared expense"
  }
  if (item.entity === "daily_budget") return "Daily limit"
  if (item.entity === "monthly_budget") return "Monthly budget"
  return "Category budget"
}

function itemAction(item: QueueItem): string {
  if (item.entity === "transaction") {
    if (item.op === "create") return "New transaction"
    if (item.op === "update") return "Edited transaction"
    return "Deleted transaction"
  }
  if (item.entity === "shared_expense") return "New shared expense"
  if (item.entity === "daily_budget") return "Daily limit change"
  if (item.entity === "monthly_budget") return "Monthly budget change"
  return item.op === "delete" ? "Category budget removed" : "Category budget change"
}

function localSummary(item: QueueItem): string {
  if (item.entity === "transaction") {
    if (item.op === "delete") return "Deleted on this device"
    if (item.op === "update") {
      const payload = item.payload as TransactionColumnsPayload
      return `${payload.title} · ${formatMoney(payload.amount)}`
    }
    const payload = item.payload as TransactionRow
    return `${payload.title} · ${formatMoney(Number(payload.amount))}`
  }
  if (item.entity === "shared_expense") {
    const payload = item.payload as { title?: string; amount?: number }
    return `${payload.title ?? "Shared expense"} · ${formatMoney(payload.amount ?? 0)}`
  }
  return "Changed on this device"
}

function serverSummary(serverRow: TransactionRow | null | undefined): string {
  if (!serverRow) return "Deleted on another device"
  return `${serverRow.title} · ${formatMoney(Number(serverRow.amount))}`
}

/**
 * Small status pill for the top bar.
 * Shows Online, Offline, Syncing, Changes pending or Sync failed and opens
 * a dialog with the queued changes and conflict choices.
 */
export function SyncStatusBadge() {
  const {
    isSample,
    online,
    syncStatus,
    pendingChanges,
    syncNow,
    discardChange,
    resolveConflict,
    transactions,
  } = useFinance()
  const [open, setOpen] = useState(false)

  if (isSample) return null

  const label = SYNC_STATUS_LABEL[syncStatus]
  const pending = pendingChanges.filter((item) => item.status === "pending")
  const failed = pendingChanges.filter((item) => item.status === "failed")
  const conflicts = pendingChanges.filter((item) => item.status === "conflict")

  async function handleDiscard(item: QueueItem) {
    await discardChange(item.id)
    toast.success("Change removed", {
      description: online
        ? "The local change was dropped and the saved copy is back."
        : "The local change was dropped. The saved copy shows again when you are online.",
    })
  }

  async function handleResolve(item: QueueItem, choice: "local" | "server") {
    await resolveConflict(item.id, choice)
    toast.success(
      choice === "local" ? "Your copy is kept" : "The server copy is kept",
      {
        description:
          choice === "local"
            ? "Spendly will save your version when you are online."
            : "Your local edit was replaced with the saved copy.",
      }
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Sync status: ${label}`}
        title={`Sync status: ${label}`}
        className="flex h-9 items-center gap-1.5 rounded-full border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
      >
        <span
          className={cn("size-2 rounded-full", STATUS_DOT[syncStatus])}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">{label}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span
                className={cn("size-2.5 rounded-full", STATUS_DOT[syncStatus])}
                aria-hidden="true"
              />
              {label}
            </DialogTitle>
            <DialogDescription>{STATUS_HELP[syncStatus]}</DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {online ? "This device is online." : "This device is offline."}
              {pendingChanges.length > 0
                ? ` ${pendingChanges.length} change${pendingChanges.length === 1 ? "" : "s"} not yet confirmed by Spendly.`
                : " No changes are waiting."}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={syncNow}
              disabled={!online || syncStatus === "syncing"}
            >
              <RefreshCwIcon
                className={cn(
                  "size-3.5",
                  syncStatus === "syncing" && "animate-spin"
                )}
              />
              Sync now
            </Button>
          </div>

          {pending.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Changes pending
              </h3>
              <ul className="space-y-2">
                {pending.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {itemTitle(item, transactions)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {itemAction(item)} ·{" "}
                        {online
                          ? "Waiting to sync"
                          : "Saved on this device. It will sync when you are online."}
                      </p>
                    </div>
                    <Badge variant="secondary" className="shrink-0">
                      Pending
                    </Badge>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {failed.length > 0 ? (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-destructive">
                <TriangleAlertIcon className="size-3.5" aria-hidden="true" />
                Sync failed
              </h3>
              <ul className="space-y-2">
                {failed.map((item) => (
                  <li
                    key={item.id}
                    className="space-y-2 rounded-lg border border-destructive/40 px-3 py-2"
                  >
                    <div>
                      <p className="truncate text-sm font-medium text-foreground">
                        {itemTitle(item, transactions)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {itemAction(item)}
                      </p>
                      {item.lastError ? (
                        <p className="mt-1 text-xs text-destructive">
                          {item.lastError}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={syncNow}
                        disabled={!online}
                      >
                        Try again
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDiscard(item)}
                      >
                        Discard change
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {conflicts.length > 0 ? (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-destructive">
                <TriangleAlertIcon className="size-3.5" aria-hidden="true" />
                Conflicting edits
              </h3>
              <p className="text-xs text-muted-foreground">
                These records changed on another device. Nothing was
                overwritten. Pick the copy you want to keep.
              </p>
              <ul className="space-y-2">
                {conflicts.map((item) => (
                  <li
                    key={item.id}
                    className="space-y-2 rounded-lg border border-amber-500/40 px-3 py-2"
                  >
                    <div>
                      <p className="truncate text-sm font-medium text-foreground">
                        {itemTitle(item, transactions)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.lastError}
                      </p>
                    </div>
                    <div className="grid gap-1 text-xs">
                      <p>
                        <span className="text-muted-foreground">This device: </span>
                        <span className="text-foreground">
                          {localSummary(item)}
                        </span>
                      </p>
                      <p>
                        <span className="text-muted-foreground">Spendly: </span>
                        <span className="text-foreground">
                          {serverSummary(item.serverRow)}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => void handleResolve(item, "local")}
                      >
                        Keep mine
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleResolve(item, "server")}
                      >
                        Use server copy
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {pendingChanges.length === 0 ? (
            <p className="rounded-lg border border-border bg-muted/30 px-3 py-6 text-center text-sm text-muted-foreground">
              {online
                ? "Everything is saved to Spendly."
                : "No changes are waiting to sync."}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
