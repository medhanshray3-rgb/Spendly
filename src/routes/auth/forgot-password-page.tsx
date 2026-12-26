import { useState } from "react"
import { Link } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AuthShell } from "@/components/auth/auth-shell"
import { FormField } from "@/components/shared/form-field"
import { AuthNotice } from "@/components/auth/auth-notice"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "@/lib/validation/auth"
import { sendPasswordResetEmail } from "@/lib/auth/auth-actions"

const inputClass = "h-11 rounded-xl px-3.5 dark:bg-card"

type Notice = { message: string; tone: "info" | "error" }

export function ForgotPasswordPage() {
  const [notice, setNotice] = useState<Notice | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    mode: "onTouched",
  })

  async function onSubmit(values: ForgotPasswordValues) {
    setNotice(null)
    const result = await sendPasswordResetEmail(values)
    if (!result.ok) {
      setNotice({ message: result.message, tone: "error" })
      return
    }
    setNotice({
      message: result.message ?? "Check your inbox for the reset link.",
      tone: "info",
    })
  }

  return (
    <AuthShell
      title="Forgot your password"
      description="Enter the email linked to your account and we will send you a link to set a new password."
    >
      <div className="space-y-6">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          aria-busy={isSubmitting || undefined}
          className="space-y-5"
        >
          {notice && (
            <AuthNotice tone={notice.tone}>{notice.message}</AuthNotice>
          )}

          <FormField id="email" label="Email" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              className={inputClass}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
          </FormField>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={isSubmitting}
          >
            Send reset link
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Remembered your password?{" "}
          <Link
            to="/login"
            className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
