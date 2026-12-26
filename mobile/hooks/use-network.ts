import { useEffect, useState } from "react"
import NetInfo from "@react-native-community/netinfo"

export async function isOnlineNow(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch()
    return Boolean(state.isConnected && state.isInternetReachable !== false)
  } catch {
    return true
  }
}

/** Live network status. Starts as online and updates when the link changes. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true)

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected && state.isInternetReachable !== false))
    })
    return () => unsubscribe()
  }, [])

  return online
}
