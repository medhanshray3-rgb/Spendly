import { Platform } from "react-native"
import Constants from "expo-constants"
import * as Device from "expo-device"
import * as Notifications from "expo-notifications"
import { supabase } from "./supabase"

/*
 * Push notifications for Spendly mobile.
 *
 * The app registers an Expo push token and stores it in public.device_push_tokens
 * (Row Level Security: owner only). The send-push Edge Function sends messages
 * with the service role key on the server. Push text is always generic, so the
 * lock screen never shows amounts, names or transaction titles.
 */

export const PUSH_CHANNEL_ID = "spendly-alerts"

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export type PushRegistration =
  | { status: "enabled"; token: string }
  | { status: "denied" }
  | { status: "unsupported"; reason: string }

function easProjectId(): string {
  const fromConfig = Constants.expoConfig?.extra?.eas?.projectId
  const fromEas = (Constants as unknown as { easConfig?: { projectId?: string } })
    .easConfig?.projectId
  const id = typeof fromConfig === "string" ? fromConfig : fromEas ?? ""
  return id && !id.startsWith("YOUR_") ? id : ""
}

export async function registerForPushNotifications(
  userId: string
): Promise<PushRegistration> {
  if (!Device.isDevice) {
    return {
      status: "unsupported",
      reason: "Push notifications work on a real phone or a development build, not an emulator.",
    }
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
      name: "Spendly alerts",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: "#22C55E",
    })
  }

  const current = await Notifications.getPermissionsAsync()
  let granted = current.granted
  if (!granted && current.canAskAgain) {
    const asked = await Notifications.requestPermissionsAsync()
    granted = asked.granted
  }
  if (!granted) return { status: "denied" }

  const projectId = easProjectId()
  if (!projectId) {
    return {
      status: "unsupported",
      reason: "Push needs an EAS project. Run eas init, then rebuild the app.",
    }
  }

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data

  const { error } = await supabase.from("device_push_tokens").upsert(
    {
      user_id: userId,
      expo_token: token,
      platform: Platform.OS === "ios" ? "ios" : "android",
      device_name: Device.deviceName ?? Device.modelName ?? null,
      enabled: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "expo_token" }
  )
  if (error) {
    throw new Error(
      "Could not save this device for push notifications. Check that migration 15 is applied."
    )
  }

  return { status: "enabled", token }
}

/** Remove this device from the push list when the user turns alerts off. */
export async function disablePushForDevice(token: string): Promise<void> {
  await supabase
    .from("device_push_tokens")
    .update({ enabled: false, updated_at: new Date().toISOString() })
    .eq("expo_token", token)
}

export function listenForPushResponses(onOpen: (url: string) => void) {
  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const url = response.notification.request.content.data?.url
      if (typeof url === "string" && url.startsWith("/")) onOpen(url)
      else onOpen("/notifications")
    }
  )
  return () => subscription.remove()
}
