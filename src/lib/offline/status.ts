import type { SyncStatus } from "./types.ts"

export const SYNC_STATUS_LABEL: Record<SyncStatus, string> = {
  online: "Online",
  offline: "Offline",
  syncing: "Syncing",
  pending: "Changes pending",
  failed: "Sync failed",
}

/**
 * Pick the status to show to the user.
 * A running sync wins. Failed or conflicting changes need attention next,
 * then changes that still wait to sync, then the connection state.
 */
export function deriveSyncStatus(input: {
  online: boolean
  syncing: boolean
  pendingCount: number
  failedCount: number
  conflictCount: number
}): SyncStatus {
  if (input.syncing) return "syncing"
  if (input.failedCount > 0 || input.conflictCount > 0) return "failed"
  if (input.pendingCount > 0) return "pending"
  if (!input.online) return "offline"
  return "online"
}
