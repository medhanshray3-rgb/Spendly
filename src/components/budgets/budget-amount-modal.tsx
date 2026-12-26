import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon } from "lucide-react"
import { FormField } from "@/components/shared/form-field"
import { Modal } from "@/components/shared/modal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  budgetAmountSchema,
  toAmountString,
  toMinorUnits,
  type BudgetAmountFormValues,
} from "@/lib/validation/budget"
import { getCurrencySymbol } from "@/lib/money"

type BudgetAmountModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  fieldLabel: string
  /** Id for the amount input. Also used to build the form id. */
  inputId: string
  submitLabel: string
  /** Current amount in paise. The form starts with this value. */
  initialAmount: number
  hint?: string
  /** Save the amount in paise. Resolve true to close, false to keep it open. */
  onSave: (amount: number) => Promise<boolean>
}

/**
 * Reusable modal for one budget amount (daily limit or monthly budget).
 * The page remounts it on each open, so the form always starts fresh.
 */
export function BudgetAmountModal({
  open,
  onOpenChange,
  title,
  description,
  fieldLabel,
  inputId,
  submitLabel,
  initialAmount,
  hint,
  onSave,
}: BudgetAmountModalProps) {
  const formId = `${inputId}-form`
  const [saving, setSaving] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BudgetAmountFormValues>({
    resolver: zodResolver(budgetAmountSchema),
    defaultValues: { amount: toAmountString(initialAmount) },
    mode: "onTouched",
  })

  async function submit(values: BudgetAmountFormValues) {
    if (saving) return
    setSaving(true)
    try {
      const saved = await onSave(toMinorUnits(values.amount))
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
      size="sm"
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
          <Button type="submit" form={formId} disabled={saving}>
            {saving && (
              <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
            )}
            {saving ? "Saving…" : submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit((values) => {
          void submit(values)
        })}
        noValidate
        className="space-y-4"
      >
        <FormField
          id={inputId}
          label={fieldLabel}
          error={errors.amount?.message}
          hint={
            hint ? (
              <p className="text-xs text-muted-foreground">{hint}</p>
            ) : undefined
          }
        >
          <div className="relative">
            <span
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
              aria-hidden="true"
            >
              {getCurrencySymbol()}
            </span>
            <Input
              id={inputId}
              autoFocus
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              className="num h-10 pl-7 dark:bg-card"
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={
                errors.amount
                  ? `${inputId}-error`
                  : hint
                    ? `${inputId}-hint`
                    : undefined
              }
              {...register("amount")}
            />
          </div>
        </FormField>
      </form>
    </Modal>
  )
}
