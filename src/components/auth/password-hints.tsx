import { CheckIcon } from "lucide-react"
import { passwordRules } from "@/lib/validation/auth"
import { cn } from "@/lib/utils"

/** Live checklist of the password rules. */
export function PasswordHints({ value }: { value: string }) {
  return (
    <ul className="grid gap-1.5" aria-label="Password requirements">
      {passwordRules.map((rule) => {
        const met = rule.test(value)
        return (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-1.5 text-xs transition-colors",
              met ? "text-primary" : "text-muted-foreground"
            )}
          >
            <span
              className={cn(
                "flex size-3.5 shrink-0 items-center justify-center rounded-full border transition-colors",
                met ? "border-primary bg-primary/15" : "border-border"
              )}
              aria-hidden="true"
            >
              {met && <CheckIcon className="size-2.5" strokeWidth={3} />}
            </span>
            {rule.label}
            <span className="sr-only">{met ? " (met)" : " (not met)"}</span>
          </li>
        )
      })}
    </ul>
  )
}
