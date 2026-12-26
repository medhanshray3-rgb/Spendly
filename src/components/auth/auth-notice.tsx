import type { ReactNode } from "react"
import { CircleAlertIcon, InfoIcon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { cn } from "@/lib/utils"

type AuthNoticeProps = {
  tone?: "info" | "error"
  children: ReactNode
}

/** Form-level message shown above the fields. */
export function AuthNotice({ tone = "info", children }: AuthNoticeProps) {
  const isError = tone === "error"

  return (
    <Alert
      role={isError ? "alert" : "status"}
      variant={isError ? "destructive" : "default"}
      className={cn(
        "border-border bg-surface",
        isError && "border-destructive/40 bg-card"
      )}
    >
      {isError ? (
        <CircleAlertIcon aria-hidden="true" />
      ) : (
        <InfoIcon aria-hidden="true" />
      )}
      <AlertDescription className="text-[0.8125rem] leading-relaxed">
        {children}
      </AlertDescription>
    </Alert>
  )
}
