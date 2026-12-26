import { z } from "zod"

/** Password rules shared by the form schema and the live hint list. */
export const passwordRules = [
  {
    id: "length",
    label: "At least 8 characters",
    test: (value: string) => value.length >= 8,
  },
  {
    id: "letter",
    label: "One letter",
    test: (value: string) => /[A-Za-z]/.test(value),
  },
  {
    id: "number",
    label: "One number",
    test: (value: string) => /\d/.test(value),
  },
] as const

const emailField = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .pipe(z.email("Enter a valid email address, such as name@example.com."))

const newPasswordField = z
  .string()
  .min(1, "Enter a password.")
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer.")
  .regex(/[A-Za-z]/, "Add at least one letter.")
  .regex(/\d/, "Add at least one number.")

const confirmPasswordField = z.string().min(1, "Confirm your password.")

const passwordsMatch = (data: { password: string; confirmPassword: string }) =>
  data.password === data.confirmPassword

const passwordMismatch = {
  message: "The passwords do not match.",
  path: ["confirmPassword"],
}

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password."),
  remember: z.boolean(),
})

export type LoginValues = z.infer<typeof loginSchema>

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter your name.")
      .min(2, "Use at least 2 characters.")
      .max(80, "Use 80 characters or fewer."),
    email: emailField,
    password: newPasswordField,
    confirmPassword: confirmPasswordField,
    acceptTerms: z
      .boolean()
      .refine((value) => value, "Accept the Terms of Service to continue."),
  })
  .refine(passwordsMatch, passwordMismatch)

export type RegisterValues = z.infer<typeof registerSchema>

export const forgotPasswordSchema = z.object({
  email: emailField,
})

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export const resetPasswordSchema = z
  .object({
    password: newPasswordField,
    confirmPassword: confirmPasswordField,
  })
  .refine(passwordsMatch, passwordMismatch)

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
