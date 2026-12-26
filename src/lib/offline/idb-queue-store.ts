import {
  deleteRecord,
  getAllRecords,
  getRecord,
  putRecord,
} from "@/lib/offline/idb"
import type { QueueStore } from "@/lib/offline/queue"
import type { QueueItem } from "@/lib/offline/types"

/** IndexedDB-backed queue store used by the running app. */
export const idbQueueStore: QueueStore = {
  async get(key) {
    return getRecord<QueueItem>("queue", key)
  },
  async put(item) {
    await putRecord("queue", item)
  },
  async delete(key) {
    await deleteRecord("queue", key)
  },
  async list(userId) {
    const items = await getAllRecords<QueueItem>("queue")
    return items.filter((item) => item.userId === userId)
  },
}
