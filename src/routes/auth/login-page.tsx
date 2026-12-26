import { useState } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AuthShell } from "@/components/auth/auth-shell"
import { AuthDivider, GoogleAuthButton } from "@/components/auth/google-auth-button"
import { FormField } from "@/components/shared/form-field"
import { PasswordInput } from "@/components/auth/password-input"
import { AuthNotice } from "@/components/auth/auth-notice"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginSchema, type LoginValues } from "@/lib/validation/auth"
import { signInWithEmail } from "@/lib/auth/auth-actions"
import { useAuth } from "@/lib/auth/auth-context"

const inputClass = "h-11 rounded-xl px-3.5 dark:bg-card"

type Notice = { message: string; tone: "info" | "error" }

export function LoginPage() {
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
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: false },
    mode: "onTouched",
  })

  async function onSubmit(values: LoginValues) {
    setNotice(null)
    const result = await signInWithEmail(values)
    if (!result.ok) {
      setNotice({ message: result.message, tone: "error" })
      return
    }
    navigate(redirectTo, { replace: true })
  }

  // A signed-in user who opens /login goes straight to the app.
  if (configured && !loading && session) {
    return <Navigate to={redirectTo} replace />
  }

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to open your dashboard, budgets and shared groups."
    >
      <div className="space-y-6">
        <GoogleAuthButton />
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
            action={
              <Link
                to="/forgot-password"
                className="rounded-sm text-xs font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                Forgot password?
              </Link>
            }
          >
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              className={inputClass}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? "password-error" : undefined}
              {...register("password")}
            />
          </FormField>

          <Controller
            control={control}
            name="remember"
            render={({ field }) => (
              <div className="flex items-center gap-2.5">
                <Checkbox
                  id="remember"
                  ref={field.ref}
                  name={field.name}
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  onBlur={field.onBlur}
                />
                <Label
                  htmlFor="remember"
                  className="text-[0.8125rem] font-normal text-muted-foreground"
                >
                  Remember me
                </Label>
              </div>
            )}
          />

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={isSubmitting}
          >
            Sign in
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          New to Spendly?{" "}
          <Link
            to="/register"
            className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
