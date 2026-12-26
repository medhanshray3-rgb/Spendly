import { useEffect, useState } from "react"
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native"
import { Button, Switch, TextInput } from "react-native-paper"
import * as Notifications from "expo-notifications"
import * as Haptics from "expo-haptics"
import * as Constants from "expo-constants"
import { useAuth } from "../services/auth-provider"
import { useFinance } from "../services/finance-provider"
import { Screen, SectionTitle } from "../components/ui"
import { SyncStatusBar } from "../components/sync-status"
import { colors, radius, spacing } from "../constants/theme"
import { CURRENCY_OPTIONS, type Preferences } from "../../shared/types/preferences"
import { registerForPushNotifications, disablePushForDevice } from "../services/push-service"
import { errorText } from "../utils/errors"

export default function SettingsScreen() {
  const { user, profile, refreshProfile } = useAuth()
  const { preferences, savePreferences, saveProfileName } = useFinance()
  const appVersion = Constants.default.expoConfig?.version ?? "1.0.0"
  const buildNumber = Constants.default.expoConfig?.android?.versionCode

  const [name, setName] = useState(profile?.full_name ?? "")
  const [savingName, setSavingName] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [pushOn, setPushOn] = useState(false)
  const [pushToken, setPushToken] = useState<string | null>(null)
  const [pushNote, setPushNote] = useState<string | null>(null)

  useEffect(() => {
    if (profile?.full_name !== undefined) setName(profile.full_name)
  }, [profile?.full_name])

  useEffect(() => {
    let active = true
    Notifications.getPermissionsAsync()
      .then((status) => {
        if (active) setPushOn(Boolean(status.granted))
      })
      .catch(() => {
        // ignore permission check errors
      })
    return () => {
      active = false
    }
  }, [])

  async function handleSaveName() {
    if (name.trim().length < 2) {
      Alert.alert("Name is too short", "Use at least 2 characters.")
      return
    }
    setSavingName(true)
    try {
      await saveProfileName(name.trim())
      await refreshProfile()
      Alert.alert("Profile saved")
    } catch (caught) {
      Alert.alert("Could not save your profile", errorText(caught, "Please try again."))
    } finally {
      setSavingName(false)
    }
  }

  async function handlePreference(patch: Partial<Preferences>) {
    try {
      await savePreferences(patch)
      await Haptics.selectionAsync()
    } catch (caught) {
      Alert.alert("Could not save the setting", errorText(caught, "Please try again."))
    }
  }

  async function handleEnablePush() {
    if (!user) return
    setPushBusy(true)
    setPushNote(null)
    try {
      const result = await registerForPushNotifications(user.id)
      if (result.status === "enabled") {
        setPushOn(true)
        setPushToken(result.token)
        setPushNote("Push notifications are on for this device.")
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      } else if (result.status === "denied") {
        setPushOn(false)
        setPushNote("Permission is blocked. Allow notifications for Spendly in your phone settings.")
      } else {
        setPushNote(result.reason)
      }
    } catch (caught) {
      setPushNote(errorText(caught, "Could not turn on push notifications."))
    } finally {
      setPushBusy(false)
    }
  }

  async function handleDisablePush() {
    setPushBusy(true)
    setPushNote(null)
    try {
      if (pushToken) await disablePushForDevice(pushToken)
      setPushOn(false)
      setPushNote("Push notifications are off for this device.")
    } catch (caught) {
      setPushNote(errorText(caught, "Could not turn off push notifications."))
    } finally {
      setPushBusy(false)
    }
  }

  return (
    <Screen>
      <SyncStatusBar />

      <SectionTitle title="Profile" />
      <View style={styles.card}>
        <TextInput
          label="Full name"
          value={name}
          onChangeText={setName}
          mode="outlined"
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          textColor={colors.text}
          style={styles.input}
          maxLength={80}
        />
        <Text style={styles.hint}>{user?.email ?? profile?.email ?? ""}</Text>
        <Button
          mode="contained"
          buttonColor={colors.primary}
          textColor="#052E16"
          loading={savingName}
          disabled={savingName}
          style={{ borderRadius: radius.md }}
          onPress={() => void handleSaveName()}
        >
          Save name
        </Button>
      </View>

      <SectionTitle title="Currency" />
      <View style={styles.card}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CURRENCY_OPTIONS.map((option) => (
            <Button
              key={option.value}
              compact
              mode={preferences.currency === option.value ? "contained" : "outlined"}
              buttonColor={preferences.currency === option.value ? colors.primary : undefined}
              textColor={preferences.currency === option.value ? "#052E16" : colors.text}
              style={{ borderColor: colors.border, borderRadius: radius.pill }}
              onPress={() => void handlePreference({ currency: option.value })}
            >
              {option.value}
            </Button>
          ))}
        </ScrollView>
        <Text style={styles.hint}>
          {CURRENCY_OPTIONS.find((o) => o.value === preferences.currency)?.label}. This matches your web settings.
        </Text>
      </View>

      <SectionTitle title="Alert preferences" />
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Budget warnings</Text>
            <Text style={styles.hint}>Daily, monthly and category limits near or over the line.</Text>
          </View>
          <Switch
            value={preferences.notifyBudgetWarnings}
            color={colors.primary}
            onValueChange={(value) => void handlePreference({ notifyBudgetWarnings: value })}
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Shared activity</Text>
            <Text style={styles.hint}>New group expenses, invitations and members.</Text>
          </View>
          <Switch
            value={preferences.notifyGroupActivity}
            color={colors.primary}
            onValueChange={(value) => void handlePreference({ notifyGroupActivity: value })}
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Weekly summary</Text>
            <Text style={styles.hint}>Saved preference. No weekly job is scheduled yet.</Text>
          </View>
          <Switch
            value={preferences.notifyWeeklySummary}
            color={colors.primary}
            onValueChange={(value) => void handlePreference({ notifyWeeklySummary: value })}
          />
        </View>
      </View>

      <SectionTitle title="Push notifications" />
      <View style={styles.card}>
        <Text style={styles.hint}>
          Get alerts for budget warnings, group invitations, new shared expenses and
          settlement updates. Lock-screen previews never show amounts, names or
          transaction titles.
        </Text>
        {pushNote ? <Text style={styles.pushNote}>{pushNote}</Text> : null}
        {pushOn ? (
          <Button
            mode="outlined"
            textColor={colors.text}
            style={{ borderColor: colors.border, borderRadius: radius.md }}
            loading={pushBusy}
            disabled={pushBusy}
            onPress={() => void handleDisablePush()}
          >
            Turn off push on this device
          </Button>
        ) : (
          <Button
            mode="contained"
            buttonColor={colors.primary}
            textColor="#052E16"
            loading={pushBusy}
            disabled={pushBusy}
            style={{ borderRadius: radius.md }}
            onPress={() => void handleEnablePush()}
          >
            Enable push notifications
          </Button>
        )}
        <Text style={styles.hint}>
          Push needs a real device and a development or production build. A dev
          build gets a token from EAS; Expo Go cannot receive remote push.
        </Text>
      </View>

      <Text style={styles.version}>
        Spendly app version {appVersion}
        {buildNumber ? ` (build ${buildNumber})` : ""}
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  input: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md },
  hint: { color: colors.textMuted, fontSize: 11, lineHeight: 17 },
  chips: { gap: spacing.sm },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  switchLabel: { color: colors.text, fontSize: 14, fontWeight: "600" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  pushNote: { color: colors.primaryBright, fontSize: 12, lineHeight: 18 },
  version: {
    color: colors.textFaint,
    fontSize: 11,
    textAlign: "center",
    marginTop: spacing.xl,
  },
})
