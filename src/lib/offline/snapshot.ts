import { getRecord, putRecord } from "@/lib/offline/idb"
import type { UserSnapshot } from "@/lib/offline/types"

/*
 * One snapshot per signed-in user. It holds the last data loaded from
 * Supabase plus local changes that are waiting to sync.
 * Snapshot keys are user ids, so two accounts on one device never share data.
 */

export async function loadSnapshot(userId: string): Promise<UserSnapshot | null> {
  try {
    const snapshot = await getRecord<UserSnapshot>("snapshots", userId)
    if (!snapshot || snapshot.userId !== userId) return null
    return snapshot
  } catch (error) {
    console.warn("[spendly/offline] could not read the saved data", error)
    return null
  }
}

export async function saveSnapshot(snapshot: UserSnapshot): Promise<void> {
  try {
    await putRecord("snapshots", snapshot)
  } catch (error) {
    console.warn("[spendly/offline] could not save the local data", error)
  }
}
