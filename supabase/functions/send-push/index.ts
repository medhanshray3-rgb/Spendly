/*
 * Supabase Edge Function: send-push
 *
 * Called by a Database Webhook on public.notifications (INSERT).
 * 1. Checks the x-webhook-secret header against PUSH_WEBHOOK_SECRET.
 * 2. Builds a GENERIC push message from the notification type only.
 *    Amounts, names, titles and notes never go to the lock screen.
 * 3. Sends the message to each enabled Expo push token of the user.
 * 4. Disables tokens that Expo reports as DeviceNotRegistered.
 *
 * Secrets (Supabase project settings):
 *   PUSH_WEBHOOK_SECRET   shared secret you also put in the webhook header
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the runtime.
 */

type WebhookPayload = {
  type?: string
  table?: string
  record?: {
    id?: string
    user_id?: string
    type?: string
    data?: Record<string, unknown> | null
  }
}

type PushMessage = {
  to: string
  title: string
  body: string
  sound: "default"
  channelId: string
  data: { url: string }
  priority: "high"
}

const PUSH_CHANNEL_ID = "spendly-alerts"
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function genericMessage(type: string, data: Record<string, unknown> | null | undefined): {
  title: string
  body: string
  url: string
} {
  const groupId =
    typeof data?.group_id === "string" && UUID_RE.test(data.group_id)
      ? data.group_id
      : null

  switch (type) {
    case "budget_daily":
    case "budget_monthly":
    case "budget_category":
    case "budget_warning":
      return {
        title: "Spendly budget alert",
        body: "Open Spendly to check your budget.",
        url: "/notifications",
      }
    case "group_invitation":
      return {
        title: "New Spendly invitation",
        body: "Open Spendly to view the invitation.",
        url: "/split",
      }
    case "group_member_joined":
      return {
        title: "Spendly group update",
        body: "A group has a new member.",
        url: groupId ? `/split/${groupId}` : "/notifications",
      }
    case "expense_added":
      return {
        title: "New shared expense",
        body: "Open Spendly to see the details.",
        url: groupId ? `/split/${groupId}` : "/split",
      }
    case "settlement_request":
      return {
        title: "Settlement request",
        body: "Open Spendly to review a payment request.",
        url: groupId ? `/split/${groupId}/settle` : "/notifications",
      }
    case "settlement_confirmed":
      return {
        title: "Payment confirmed",
        body: "Open Spendly to see the details.",
        url: groupId ? `/split/${groupId}/settle` : "/notifications",
      }
    case "settlement":
      return {
        title: "Settlement update",
        body: "Open Spendly to see the details.",
        url: groupId ? `/split/${groupId}/settle` : "/notifications",
      }
    default:
      return {
        title: "Spendly notification",
        body: "Open Spendly to see the details.",
        url: "/notifications",
      }
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? ""
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  const webhookSecret = Deno.env.get("PUSH_WEBHOOK_SECRET") ?? ""

  if (!supabaseUrl || !serviceKey) {
    return json({ error: "Missing Supabase server configuration" }, 500)
  }
  if (!webhookSecret) {
    return json({ error: "PUSH_WEBHOOK_SECRET is not set" }, 500)
  }
  if (req.headers.get("x-webhook-secret") !== webhookSecret) {
    return json({ error: "Unauthorized" }, 401)
  }

  let payload: WebhookPayload
  try {
    payload = (await req.json()) as WebhookPayload
  } catch {
    return json({ error: "Invalid JSON body" }, 400)
  }

  const record = payload.record
  if (!record?.user_id || !record.type) {
    // Not a notifications INSERT payload. Accept it so the webhook does not retry.
    return json({ skipped: true })
  }

  const authHeaders = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  }

  const tokenUrl =
    `${supabaseUrl}/rest/v1/device_push_tokens` +
    `?select=expo_token&user_id=eq.${encodeURIComponent(record.user_id)}&enabled=eq.true`

  const tokenRes = await fetch(tokenUrl, { headers: authHeaders })
  if (!tokenRes.ok) {
    console.error("[send-push] token lookup failed", tokenRes.status)
    return json({ error: "Could not load device tokens" }, 502)
  }
  const tokenRows = (await tokenRes.json()) as { expo_token: string }[]
  const tokens = tokenRows.map((row) => row.expo_token).filter(Boolean)
  if (tokens.length === 0) return json({ sent: 0, disabled: 0 })

  const message = genericMessage(record.type, record.data)

  const invalid: string[] = []
  let sent = 0

  for (let start = 0; start < tokens.length; start += 100) {
    const batch = tokens.slice(start, start + 100)
    const messages: PushMessage[] = batch.map((token) => ({
      to: token,
      title: message.title,
      body: message.body,
      sound: "default",
      channelId: PUSH_CHANNEL_ID,
      data: { url: message.url },
      priority: "high",
    }))

    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(messages),
      })
      if (!res.ok) {
        console.error("[send-push] Expo push API error", res.status)
        continue
      }
      const result = (await res.json()) as {
        data?: {
          status?: string
          details?: { error?: string }
        }[]
      }
      const tickets = result.data ?? []
      tickets.forEach((ticket, index) => {
        if (ticket.status === "ok") sent += 1
        if (ticket.details?.error === "DeviceNotRegistered" && batch[index]) {
          invalid.push(batch[index])
        }
      })
    } catch (caught) {
      console.error("[send-push] Expo push request failed", caught)
    }
  }

  for (const token of invalid) {
    try {
      await fetch(
        `${supabaseUrl}/rest/v1/device_push_tokens?expo_token=eq.${encodeURIComponent(token)}`,
        {
          method: "PATCH",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: false }),
        }
      )
    } catch {
      // Best effort. The token stays until the next clean-up.
    }
  }

  return json({ sent, disabled: invalid.length })
})
