export class AppError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "AppError"
  }
}

export function errorText(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === "string" && error.trim()) return error.trim()
  return fallback
}

type DbErrorLike = { message?: string; code?: string | null } | null | undefined

/** Turn a Postgres / PostgREST error into a short, clear sentence. */
export function friendlyDbError(error: DbErrorLike, fallback: string): never {
  const raw = error?.message ?? ""
  const code = error?.code ?? ""
  console.error("[spendly/mobile]", code, raw)

  if (code === "42501" || /row-level security|permission denied/i.test(raw)) {
    throw new AppError("Access was refused. Sign in again, then try once more.")
  }
  if (code === "PGRST301" || /jwt|not authenticated/i.test(raw)) {
    throw new AppError("Your session has expired. Sign in again.")
  }
  if (code === "23514") {
    throw new AppError("The value is not allowed. Check the amount and the date.")
  }
  if (code === "23505") {
    throw new AppError("That record already exists.")
  }
  if (code === "23503") {
    throw new AppError("This record is linked to missing data. Reload the page.")
  }
  if (/failed to fetch|network request failed|networkerror|load failed/i.test(raw)) {
    throw new AppError("Could not reach the server. Check your internet connection.")
  }
  if (raw && raw.length <= 160 && !/violates|constraint|PGRST/i.test(raw)) {
    throw new AppError(raw)
  }
  throw new AppError(fallback)
}
