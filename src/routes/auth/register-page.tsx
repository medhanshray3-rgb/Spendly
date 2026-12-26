import { useState } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { AuthShell } from "@/components/auth/auth-shell"
import { AuthDivider, GoogleAuthButton } from "@/components/auth/google-auth-button"
import { FormField } from "@/components/shared/form-field"
import { PasswordInput } from "@/components/auth/password-input"
import { PasswordHints } from "@/components/auth/password-hints"
import { AuthNotice } from "@/components/auth/auth-notice"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { registerSchema, type RegisterValues } from "@/lib/validation/auth"
import { signUpWithEmail } from "@/lib/auth/auth-actions"
import { useAuth } from "@/lib/auth/auth-context"

const inputClass = "h-11 rounded-xl px-3.5 dark:bg-card"

type Notice = { message: string; tone: "info" | "error" }

export function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { configured, loading, session } = useAuth()
  const redirectTo = (() => {
    const params = new URLSearchParams(location.search)
    const value = params.get("redirect")
    return value && value.startsWith("/") ? value : "/app"
  })()
  const [notice, setNotice] = useState<Notice | null>(() => {
    const params = new URLSearchParams(location.search)
    const fromQuery = params.get("auth_error")
    const fromState = (location.state as { authError?: string } | null)
      ?.authError
    let fromStorage: string | null = null
    try {
      fromStorage = sessionStorage.getItem("spendly.auth_error")
      if (fromStorage) sessionStorage.removeItem("spendly.auth_error")
    } catch {
      // ignore storage errors
    }
    const message = fromQuery || fromState || fromStorage
    return message ? { message, tone: "error" } : null
  })
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
    mode: "onTouched",
  })

  const passwordValue = useWatch({ control, name: "password" }) ?? ""

  async function onSubmit(values: RegisterValues) {
    setNotice(null)
    const result = await signUpWithEmail(values)
    if (!result.ok) {
      setNotice({ message: result.message, tone: "error" })
      return
    }
    if (result.message) {
      setNotice({ message: result.message, tone: "info" })
      return
    }
    navigate(redirectTo, { replace: true })
  }

  // A signed-in user who opens /register goes straight to the app.
  if (configured && !loading && session) {
    return <Navigate to={redirectTo} replace />
  }

  return (
    <AuthShell
      title="Create your account"
      description="Start tracking expenses, setting budgets and splitting bills with friends."
    >
      <div className="space-y-6">
        <GoogleAuthButton label="Sign up with Google" />
        <AuthDivider />

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          aria-busy={isSubmitting || undefined}
          className="space-y-5"
        >
          {notice && (
            <AuthNotice tone={notice.tone}>{notice.message}</AuthNotice>
          )}

          <FormField id="name" label="Full name" error={errors.name?.message}>
            <Input
              id="name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              className={inputClass}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "name-error" : undefined}
              {...register("name")}
            />
          </FormField>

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

          <FormField
            id="password"
            label="Password"
            error={errors.password?.message}
            hint={<PasswordHints value={passwordValue} />}
          >
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a password"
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
            label="Confirm password"
            error={errors.confirmPassword?.message}
          >
            <PasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Enter your password again"
              className={inputClass}
              aria-invalid={errors.confirmPassword ? true : undefined}
              aria-describedby={
                errors.confirmPassword ? "confirmPassword-error" : undefined
              }
              {...register("confirmPassword")}
            />
          </FormField>

          <Controller
            control={control}
            name="acceptTerms"
            render={({ field }) => (
              <div className="space-y-2">
                <div className="flex items-start gap-2.5">
                  <Checkbox
                    id="acceptTerms"
                    ref={field.ref}
                    name={field.name}
                    checked={field.value}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                    onBlur={field.onBlur}
                    aria-invalid={errors.acceptTerms ? true : undefined}
                    aria-describedby={
                      errors.acceptTerms ? "acceptTerms-error" : undefined
                    }
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor="acceptTerms"
                    className="items-start text-[0.8125rem] leading-snug font-normal text-muted-foreground"
                  >
                    I agree to the Spendly Terms of Service and Privacy Policy.
                  </Label>
                </div>
                {errors.acceptTerms?.message && (
                  <p
                    id="acceptTerms-error"
                    role="alert"
                    className="flex items-start gap-1.5 text-xs leading-relaxed text-destructive"
                  >
                    <CircleAlertIcon
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{errors.acceptTerms.message}</span>
                  </p>
                )}
              </div>
            )}
          />

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={isSubmitting}
          >
            Create account
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            to="/login"
            className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
