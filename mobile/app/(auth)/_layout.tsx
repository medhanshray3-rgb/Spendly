import { Redirect, Stack } from "expo-router"
import { useAuth } from "../../services/auth-provider"
import { colors } from "../../constants/theme"

export default function AuthLayout() {
  const { loading, session } = useAuth()
  if (!loading && session) return <Redirect href="/(tabs)" />
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  )
}
