import { ConfirmModal } from "@/components/shared/modal"
import { formatMoney } from "@/lib/money"
import type { Transaction } from "@/lib/transactions"

type DeleteTransactionDialogProps = {
  /** The transaction to delete, or null when the dialog is closed. */
  transaction: Transaction | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  /** True while the delete request is running. */
  busy?: boolean
}

/** Confirmation dialog before a transaction is deleted. */
export function DeleteTransactionDialog({
  transaction,
  onOpenChange,
  onConfirm,
  busy = false,
}: DeleteTransactionDialogProps) {
  const description = transaction
    ? `"${transaction.title}" (${transaction.type === "income" ? "+" : "−"}${formatMoney(transaction.amount)}) will be removed from your history. This action cannot be undone.`
    : undefined

  return (
    <ConfirmModal
      open={transaction !== null}
      onOpenChange={onOpenChange}
      title="Delete transaction?"
      description={description}
      confirmLabel={busy ? "Deleting…" : "Delete transaction"}
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      confirmDisabled={busy}
      variant="destructive"
    />
  )
}
