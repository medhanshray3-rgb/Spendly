import AsyncStorage from "@react-native-async-storage/async-storage"

export type CacheEntry<T> = {
  data: T
  savedAt: string
}

const PREFIX = "spendly:cache:"

/** Save a read-only copy of loaded data for offline viewing. */
export async function saveCache<T>(key: string, data: T): Promise<void> {
  try {
    const entry: CacheEntry<T> = { data, savedAt: new Date().toISOString() }
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry))
  } catch (error) {
    console.warn("[spendly] cache write failed", error)
  }
}

export async function loadCache<T>(key: string): Promise<CacheEntry<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheEntry<T>
    if (!parsed || typeof parsed !== "object" || !("data" in parsed)) return null
    return parsed
  } catch {
    return null
  }
}

export async function removeCache(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREFIX + key)
  } catch {
    // ignore
  }
}

/** Remove every cached copy (Smart Split groups, notifications, etc.). */
export async function clearAllCaches(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys()
    const ours = keys.filter((key) => key.startsWith(PREFIX))
    if (ours.length > 0) await AsyncStorage.multiRemove(ours)
  } catch {
    // ignore
  }
}
