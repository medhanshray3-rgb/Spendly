import type { ReactNode } from "react"
import { CircleAlertIcon } from "lucide-react"
import { Label } from "@/components/ui/label"

type FormFieldProps = {
  id: string
  label: string
  error?: string
  hint?: ReactNode
  /** Optional control on the label row, for example a "Forgot password?" link. */
  action?: ReactNode
  children: ReactNode
}

/** Label, input and error or hint text for one form field. */
export function FormField({
  id,
  label,
  error,
  hint,
  action,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="text-[0.8125rem] text-foreground">
          {label}
        </Label>
        {action}
      </div>

      {children}

      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-xs leading-relaxed text-destructive"
        >
          <CircleAlertIcon
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      ) : null}

      {hint ? <div id={`${id}-hint`}>{hint}</div> : null}
    </div>
  )
}
