import { Redirect, Tabs } from "expo-router"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import { useAuth } from "../../services/auth-provider"
import { useNotifications } from "../../hooks/use-notifications"
import { LoadingState } from "../../components/ui"
import { colors } from "../../constants/theme"

type IconProps = { color: unknown; size: number }

function tabIcon(name: React.ComponentProps<typeof MaterialCommunityIcons>["name"]) {
  return ({ color, size }: IconProps) => (
    <MaterialCommunityIcons name={name} size={size} color={color as string} />
  )
}

export default function TabsLayout() {
  const { configured, loading, session } = useAuth()
  const { unreadCount } = useNotifications()

  if (loading) return <LoadingState label="Opening Spendly…" />
  if (!configured) return <Redirect href="/" />
  if (!session) return <Redirect href="/(auth)/login" />

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 70,
          paddingTop: 8,
          paddingBottom: 10,
        },
        tabBarActiveTintColor: colors.primaryBright,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: tabIcon("home-variant-outline") }}
      />
      <Tabs.Screen
        name="transactions"
        options={{ title: "Transactions", tabBarIcon: tabIcon("swap-horizontal") }}
      />
      <Tabs.Screen
        name="budgets"
        options={{ title: "Budgets", tabBarIcon: tabIcon("wallet-outline") }}
      />
      <Tabs.Screen
        name="split"
        options={{ title: "Smart Split", tabBarIcon: tabIcon("account-group-outline") }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: tabIcon("account-circle-outline"),
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: "#052E16", fontSize: 10 },
        }}
      />
    </Tabs>
  )
}
