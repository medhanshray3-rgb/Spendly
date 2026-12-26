import { useState } from "react"
import { LoaderCircleIcon } from "lucide-react"
import { Modal } from "@/components/shared/modal"
import { Button } from "@/components/ui/button"
import { TransactionForm } from "@/components/transactions/transaction-form"
import type {
  Transaction,
  TransactionInput,
  TransactionType,
} from "@/lib/transactions"
import {
  toFormValues,
  toTransactionInput,
  type TransactionFormValues,
} from "@/lib/validation/transaction"

const FORM_ID = "transaction-form"

type TransactionFormModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When set, the modal edits this transaction. Otherwise it adds a new one. */
  transaction?: Transaction | null
  /** Type for a new transaction. */
  defaultType?: TransactionType
  /** Save the values. Resolve true to close the modal, false to keep it open. */
  onSave: (input: TransactionInput) => Promise<boolean>
}

/**
 * Reusable add and edit modal for transactions.
 * The page remounts it on each open, so the form always starts fresh.
 */
export function TransactionFormModal({
  open,
  onOpenChange,
  transaction = null,
  defaultType = "expense",
  onSave,
}: TransactionFormModalProps) {
  const isEdit = transaction !== null
  const [activeType, setActiveType] = useState<TransactionType>(
    transaction?.type ?? defaultType
  )
  const [saving, setSaving] = useState(false)

  const title = isEdit
    ? "Edit transaction"
    : activeType === "income"
      ? "Add income"
      : "Add expense"
  const description = isEdit
    ? "Update the details of this transaction."
    : "Fill in the details of this entry."
  const submitLabel = isEdit
    ? "Save changes"
    : activeType === "income"
      ? "Add income"
      : "Add expense"

  async function handleSubmit(values: TransactionFormValues) {
    if (saving) return
    setSaving(true)
    try {
      const saved = await onSave(toTransactionInput(values))
      if (saved) onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next)
      }}
      title={title}
      description={description}
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={saving}>
            {saving && (
              <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
            )}
            {saving ? "Saving…" : submitLabel}
          </Button>
        </>
      }
    >
      <TransactionForm
        formId={FORM_ID}
        initialValues={toFormValues(transaction ?? undefined, defaultType)}
        onSubmit={(values) => {
          void handleSubmit(values)
        }}
        onTypeChange={setActiveType}
      />
    </Modal>
  )
}
