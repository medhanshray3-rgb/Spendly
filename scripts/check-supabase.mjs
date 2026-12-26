#!/usr/bin/env node
/*
 * Test the Supabase connection with the frontend anon key.
 *
 * Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env.local (or .env,
 * or the shell environment). It never accepts a service role key.
 *
 * Usage: npm run db:check
 */

import { existsSync, readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function parseEnvFile(path) {
  const out = {}
  if (!existsSync(path)) return out
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue
    const eq = line.indexOf("=")
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

function getKeyRole(key) {
  const parts = key.split(".")
  if (parts.length !== 3) return null
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    )
    return typeof payload.role === "string" ? payload.role : null
  } catch {
    return null
  }
}

function headersFor(key) {
  // New publishable keys (sb_publishable_...) are not JWTs, so only send the
  // apikey header for those. JWT anon keys work with both headers.
  return key.split(".").length === 3
    ? { apikey: key, Authorization: `Bearer ${key}` }
    : { apikey: key }
}

function fail(message) {
  console.error(`FAIL  ${message}`)
  process.exit(1)
}

const fileEnv = {
  ...parseEnvFile(resolve(root, ".env")),
  ...parseEnvFile(resolve(root, ".env.local")),
}
const url = (process.env.VITE_SUPABASE_URL ?? fileEnv.VITE_SUPABASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "")
const key = (
  process.env.VITE_SUPABASE_ANON_KEY ??
  fileEnv.VITE_SUPABASE_ANON_KEY ??
  ""
).trim()

if (!url || !key) {
  console.error("NOT CONFIGURED  Supabase connection check cannot run.")
  console.error(
    "Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local (copy .env.example), then run: npm run db:check"
  )
  process.exit(1)
}

let parsedUrl
try {
  parsedUrl = new URL(url)
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("bad protocol")
  }
} catch {
  fail(`VITE_SUPABASE_URL is not a valid URL: ${url}`)
}

const role = getKeyRole(key)
if (role === "service_role") {
  fail(
    "VITE_SUPABASE_ANON_KEY is a service role key. Remove it at once. Use the anon (publishable) key in the browser only."
  )
}

console.log(`Project URL: ${parsedUrl.origin}`)
console.log(`Key type:    ${role ? `JWT (${role})` : "publishable / non-JWT"}`)

const headers = headersFor(key)

try {
  // 1. Auth API
  const authRes = await fetch(`${url}/auth/v1/settings`, { headers })
  if (!authRes.ok) {
    fail(
      `Auth API answered HTTP ${authRes.status}. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.`
    )
  }
  const settings = await authRes.json()
  console.log(`OK    Auth API reachable (HTTP ${authRes.status}).`)
  console.log(
    `      Email sign-in: ${settings.external?.email === false ? "disabled" : "enabled"}. Google sign-in: ${settings.external?.google ? "enabled" : "not enabled in Supabase"}.`
  )

  // 2. REST API (PostgREST)
  // New Supabase projects require a secret key on the /rest/v1/ root path
  // when the key is a publishable key. That 401 is expected. The table
  // check below proves that the data API works with the anon key.
  const restRes = await fetch(`${url}/rest/v1/`, { headers })
  if (restRes.ok) {
    console.log(`OK    REST API reachable (HTTP ${restRes.status}).`)
  } else {
    const rootBody = await restRes.json().catch(() => null)
    const secretOnly =
      restRes.status === 401 &&
      typeof rootBody?.message === "string" &&
      /secret api key/i.test(rootBody.message)
    if (!secretOnly) {
      fail(`REST API answered HTTP ${restRes.status}. The database API is not reachable.`)
    }
    console.log(
      "OK    REST API reachable. The root path needs a secret key, so it skips the anon key. This is normal."
    )
  }

  // 3. Schema check: read one row of the built-in categories table.
  const tableRes = await fetch(`${url}/rest/v1/categories?select=name&limit=1`, {
    headers,
  })
  const body = await tableRes.json().catch(() => null)
  const code = typeof body?.code === "string" ? body.code : ""
  const message = typeof body?.message === "string" ? body.message : ""

  if (tableRes.ok) {
    console.log(
      "OK    Database connection works. The Spendly schema is applied and categories are readable."
    )
  } else if (
    code === "42P01" ||
    code === "PGRST205" ||
    /does not exist|could not find the table/i.test(message)
  ) {
    console.log(
      "OK    Database connection works, but the Spendly schema is not applied yet."
    )
    console.log(
      "      Apply supabase/migrations in order: npx supabase db push (or paste them in the Supabase SQL Editor)."
    )
  } else if (code === "42501" || /permission denied/i.test(message)) {
    console.log(
      "OK    Database connection works. The Spendly schema is applied and the anon role is blocked, as expected."
    )
  } else {
    fail(
      `Categories check answered HTTP ${tableRes.status}${code ? ` (${code})` : ""}: ${message || "unknown error"}`
    )
  }

  console.log("PASS  Supabase connection test finished.")
} catch (error) {
  fail(
    `Could not reach ${parsedUrl.origin}. ${error instanceof Error ? error.message : String(error)}`
  )
}
