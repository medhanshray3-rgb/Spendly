import { useEffect } from "react"
import { Stack, useRouter } from "expo-router"
import * as Linking from "expo-linking"
import { StatusBar } from "expo-status-bar"
import { PaperProvider } from "react-native-paper"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { AuthProvider, completeAuthFromUrl } from "../services/auth-provider"
import { FinanceProvider } from "../services/finance-provider"
import { listenForPushResponses } from "../services/push-service"
import { colors, paperTheme } from "../constants/theme"

const stackHeader = {
  headerStyle: { backgroundColor: colors.card },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: "700" as const },
  headerShadowVisible: false,
}

export default function RootLayout() {
  const router = useRouter()

  useEffect(() => {
    const linkSub = Linking.addEventListener("url", ({ url }) => {
      if (url.includes("code=") || url.includes("access_token=")) {
        void completeAuthFromUrl(url)
      }
    })
    const stopPush = listenForPushResponses((url) => {
      router.push(url as never)
    })
    return () => {
      linkSub.remove()
      stopPush()
    }
  }, [router])

  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <AuthProvider>
          <FinanceProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: "fade",
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="auth-callback" />
              <Stack.Screen
                name="transactions/new"
                options={{
                  ...stackHeader,
                  headerShown: true,
                  presentation: "modal",
                  title: "New transaction",
                }}
              />
              <Stack.Screen
                name="transactions/[id]"
                options={{
                  ...stackHeader,
                  headerShown: true,
                  title: "Edit transaction",
                }}
              />
              <Stack.Screen
                name="budgets/edit"
                options={{
                  ...stackHeader,
                  headerShown: true,
                  presentation: "modal",
                  title: "Budget",
                }}
              />
              <Stack.Screen
                name="analytics"
                options={{ ...stackHeader, headerShown: true, title: "Analytics" }}
              />
              <Stack.Screen
                name="notifications"
                options={{ ...stackHeader, headerShown: true, title: "Notifications" }}
              />
              <Stack.Screen
                name="settings"
                options={{ ...stackHeader, headerShown: true, title: "Settings" }}
              />
              <Stack.Screen
                name="sync"
                options={{ ...stackHeader, headerShown: true, title: "Sync & offline data" }}
              />
              <Stack.Screen
                name="join/[token]"
                options={{
                  ...stackHeader,
                  headerShown: true,
                  title: "Group invitation",
                }}
              />
              <Stack.Screen
                name="split/new"
                options={{
                  ...stackHeader,
                  headerShown: true,
                  presentation: "modal",
                  title: "New group",
                }}
              />
              <Stack.Screen
                name="split/[groupId]/index"
                options={{ ...stackHeader, headerShown: true, title: "Group" }}
              />
              <Stack.Screen
                name="split/[groupId]/expenses"
                options={{
                  ...stackHeader,
                  headerShown: true,
                  presentation: "modal",
                  title: "Add shared expense",
                }}
              />
              <Stack.Screen
                name="split/[groupId]/members"
                options={{ ...stackHeader, headerShown: true, title: "Members" }}
              />
              <Stack.Screen
                name="split/[groupId]/settle"
                options={{ ...stackHeader, headerShown: true, title: "Settle up" }}
              />
            </Stack>
          </FinanceProvider>
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>
  )
}
