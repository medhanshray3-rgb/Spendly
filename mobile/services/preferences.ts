import { isCurrencyCode } from "../../shared/utils/money"
import type { Preferences } from "../../shared/types/preferences"
import type { Database } from "../types/database.types"

export type PreferencesRow =
  Database["public"]["Tables"]["user_preferences"]["Row"]

export function mapPreferencesRow(row: PreferencesRow): Preferences {
  return {
    currency: isCurrencyCode(row.currency) ? row.currency : "INR",
    notifyBudgetWarnings: row.notify_budget_warnings,
    notifyGroupActivity: row.notify_group_activity,
    notifyWeeklySummary: row.notify_weekly_summary,
  }
}
