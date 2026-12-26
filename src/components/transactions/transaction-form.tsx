import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowDownLeftIcon, ArrowUpRightIcon } from "lucide-react"
import { FormField } from "@/components/shared/form-field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  type TransactionType,
} from "@/lib/transactions"
import {
  transactionSchema,
  type TransactionFormValues,
} from "@/lib/validation/transaction"
import { cn } from "@/lib/utils"
import { getCurrencySymbol } from "@/lib/money"

type TransactionFormProps = {
  /** Lets a button outside the form submit it with the `form` attribute. */
  formId: string
  initialValues: TransactionFormValues
  onSubmit: (values: TransactionFormValues) => void
  onTypeChange?: (type: TransactionType) => void
}

function TypeOption({
  active,
  label,
  tone,
  onClick,
}: {
  active: boolean
  label: string
  tone: TransactionType
  onClick: () => void
}) {
  const Icon = tone === "income" ? ArrowDownLeftIcon : ArrowUpRightIcon

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40",
        active
          ? "bg-card text-foreground shadow-sm ring-1 ring-border"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      <Icon
        className={cn(
          "size-4",
          tone === "income" ? "text-primary" : "text-destructive"
        )}
        aria-hidden="true"
      />
      {label}
    </button>
  )
}

/**
 * Reusable form for adding and editing a transaction.
 * Renders the fields only; the modal supplies the title, footer and buttons.
 */
export function TransactionForm({
  formId,
  initialValues,
  onSubmit,
  onTypeChange,
}: TransactionFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: initialValues,
    mode: "onTouched",
  })

  const descriptionValue = useWatch({ control, name: "description" }) ?? ""

  return (
    <form
      id={formId}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-4"
    >
      <div className="space-y-2">
        <p
          id="transaction-type-label"
          className="text-[0.8125rem] leading-none font-medium text-foreground"
        >
          Type
        </p>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <div
              role="group"
              aria-labelledby="transaction-type-label"
              className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1"
            >
              <TypeOption
                active={field.value === "expense"}
                label="Expense"
                tone="expense"
                onClick={() => {
                  field.onChange("expense")
                  onTypeChange?.("expense")
                }}
              />
              <TypeOption
                active={field.value === "income"}
                label="Income"
                tone="income"
                onClick={() => {
                  field.onChange("income")
                  onTypeChange?.("income")
                }}
              />
            </div>
          )}
        />
      </div>

      <FormField id="title" label="Title" error={errors.title?.message}>
        <Input
          id="title"
          autoFocus
          autoComplete="off"
          placeholder="e.g. Swiggy order"
          className="h-10 dark:bg-card"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "title-error" : undefined}
          {...register("title")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="amount" label="Amount" error={errors.amount?.message}>
          <div className="relative">
            <span
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
              aria-hidden="true"
            >
              {getCurrencySymbol()}
            </span>
            <Input
              id="amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              className="num h-10 pl-7 dark:bg-card"
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={errors.amount ? "amount-error" : undefined}
              {...register("amount")}
            />
          </div>
        </FormField>

        <FormField id="date" label="Date" error={errors.date?.message}>
          <Input
            id="date"
            type="date"
            className="h-10 dark:bg-card [color-scheme:dark]"
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? "date-error" : undefined}
            {...register("date")}
          />
        </FormField>

        <FormField
          id="category"
          label="Category"
          error={errors.category?.message}
        >
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="category"
                  className="h-10 w-full dark:bg-card"
                  aria-invalid={errors.category ? true : undefined}
                  aria-describedby={
                    errors.category ? "category-error" : undefined
                  }
                >
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {TRANSACTION_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>

        <FormField
          id="method"
          label="Payment method"
          error={errors.method?.message}
        >
          <Controller
            control={control}
            name="method"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="method"
                  className="h-10 w-full dark:bg-card"
                  aria-invalid={errors.method ? true : undefined}
                  aria-describedby={errors.method ? "method-error" : undefined}
                >
                  <SelectValue placeholder="Choose a payment method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
      </div>

      <FormField
        id="description"
        label="Description (optional)"
        error={errors.description?.message}
        hint={
          <p className="num text-xs text-muted-foreground">
            {descriptionValue.length} / 240 characters
          </p>
        }
      >
        <Textarea
          id="description"
          rows={3}
          maxLength={240}
          placeholder="Add a note about this transaction"
          className="min-h-20 resize-none dark:bg-card"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={
            errors.description
              ? "description-error description-hint"
              : "description-hint"
          }
          {...register("description")}
        />
      </FormField>
    </form>
  )
}
