import { useState } from "react"
import { Link } from "react-router-dom"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AuthShell } from "@/components/auth/auth-shell"
import { FormField } from "@/components/shared/form-field"
import { PasswordInput } from "@/components/auth/password-input"
import { PasswordHints } from "@/components/auth/password-hints"
import { AuthNotice } from "@/components/auth/auth-notice"
import { Button } from "@/components/ui/button"
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from "@/lib/validation/auth"
import { updatePassword } from "@/lib/auth/auth-actions"

const inputClass = "h-11 rounded-xl px-3.5 dark:bg-card"

type Notice = { message: string; tone: "info" | "error" }

export function ResetPasswordPage() {
  const [notice, setNotice] = useState<Notice | null>(null)
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
    mode: "onTouched",
  })

  const passwordValue = useWatch({ control, name: "password" }) ?? ""

  async function onSubmit(values: ResetPasswordValues) {
    setNotice(null)
    const result = await updatePassword(values)
    if (!result.ok) {
      setNotice({ message: result.message, tone: "error" })
      return
    }
    setNotice({
      message: result.message ?? "Password updated.",
      tone: "info",
    })
  }

  return (
    <AuthShell
      title="Set a new password"
      description="Choose a new password for your Spendly account. You will use it the next time you sign in."
    >
      <div className="space-y-6">
        <p className="text-sm leading-relaxed text-muted-foreground">
          This page opens from the link in your password reset email.
        </p>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          aria-busy={isSubmitting || undefined}
          className="space-y-5"
        >
          {notice && (
            <AuthNotice tone={notice.tone}>{notice.message}</AuthNotice>
          )}

          <FormField
            id="password"
            label="New password"
            error={errors.password?.message}
            hint={<PasswordHints value={passwordValue} />}
          >
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a new password"
              className={inputClass}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={
                errors.password
                  ? "password-error password-hint"
                  : "password-hint"
              }
              {...register("password")}
            />
          </FormField>

          <FormField
            id="confirmPassword"
            label="Confirm new password"
            error={errors.confirmPassword?.message}
          >
            <PasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Enter the new password again"
              className={inputClass}
              aria-invalid={errors.confirmPassword ? true : undefined}
              aria-describedby={
                errors.confirmPassword ? "confirmPassword-error" : undefined
              }
              {...register("confirmPassword")}
            />
          </FormField>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={isSubmitting}
          >
            Update password
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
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
