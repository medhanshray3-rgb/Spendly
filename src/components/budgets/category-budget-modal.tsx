import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon } from "lucide-react"
import { FormField } from "@/components/shared/form-field"
import { Modal } from "@/components/shared/modal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  TRANSACTION_CATEGORIES,
  type TransactionCategory,
} from "@/lib/transactions"
import {
  categoryBudgetSchema,
  toAmountString,
  toMinorUnits,
  type CategoryBudgetFormValues,
} from "@/lib/validation/budget"
import { getCurrencySymbol } from "@/lib/money"

const FORM_ID = "category-budget-form"

type CategoryBudgetModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Category being edited. Null when adding a new category budget. */
  category: TransactionCategory | null
  /** Categories that already have a limit. Not offered when adding. */
  existingCategories: TransactionCategory[]
  /** Current limit in paise when editing. */
  currentAmount?: number
  /** Save the limit in paise. Resolve true to close, false to keep it open. */
  onSave: (category: TransactionCategory, amount: number) => Promise<boolean>
}

/**
 * Add or edit a category budget.
 * The page remounts it on each open, so the form always starts fresh.
 */
export function CategoryBudgetModal({
  open,
  onOpenChange,
  category,
  existingCategories,
  currentAmount = 0,
  onSave,
}: CategoryBudgetModalProps) {
  const isEdit = category !== null
  const [saving, setSaving] = useState(false)
  const available = TRANSACTION_CATEGORIES.filter(
    (item) => !existingCategories.includes(item)
  )
  const firstAvailable = available[0] ?? "Other"

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CategoryBudgetFormValues>({
    resolver: zodResolver(categoryBudgetSchema),
    defaultValues: category
      ? { category, amount: toAmountString(currentAmount) }
      : { category: firstAvailable, amount: "" },
    mode: "onTouched",
  })

  async function submit(values: CategoryBudgetFormValues) {
    if (saving) return
    setSaving(true)
    try {
      const saved = await onSave(values.category, toMinorUnits(values.amount))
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
      title={isEdit ? "Edit category budget" : "Add category budget"}
      description={
        isEdit
          ? `Set a new monthly limit for ${category}.`
          : "Pick a category and set a monthly limit for it."
      }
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
          <Button type="submit" form={FORM_ID} disabled={saving}>
            {saving && (
              <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
            )}
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add budget"}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={handleSubmit((values) => {
          void submit(values)
        })}
        noValidate
        className="space-y-4"
      >
        <FormField
          id="category-budget-category"
          label="Category"
          error={errors.category?.message}
        >
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={isEdit}
              >
                <SelectTrigger
                  id="category-budget-category"
                  className="h-10 w-full dark:bg-card disabled:opacity-70"
                  aria-invalid={errors.category ? true : undefined}
                >
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {(isEdit ? [field.value] : available).map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>

        <FormField
          id="category-budget-amount"
          label="Monthly limit"
          error={errors.amount?.message}
          hint={
            <p className="text-xs text-muted-foreground">
              The most you want to spend in this category each month.
            </p>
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
              id="category-budget-amount"
              autoFocus={isEdit}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              className="num h-10 pl-7 dark:bg-card"
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={
                errors.amount
                  ? "category-budget-amount-error"
                  : "category-budget-amount-hint"
              }
              {...register("amount")}
            />
          </div>
        </FormField>
      </form>
    </Modal>
  )
}
