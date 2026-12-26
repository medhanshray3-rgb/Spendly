import { useState } from "react"
import { Stack, useLocalSearchParams, useRouter } from "expo-router"
import { Alert, ScrollView, StyleSheet, Text } from "react-native"
import { Button, TextInput } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { useFinance } from "../../services/finance-provider"
import { Screen } from "../../components/ui"
import { colors, radius, spacing } from "../../constants/theme"
import { TRANSACTION_CATEGORIES, type TransactionCategory } from "../../../shared/types/transactions"
import { minorToInput, parseAmountToMinor, formatMoney } from "../../../shared/utils/money"
import { errorText } from "../../utils/errors"

export default function BudgetEditScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ kind?: string; category?: string }>()
  const kind = params.kind === "monthly" || params.kind === "category" ? params.kind : "daily"
  const {
    budgetState,
    preferences,
    setDailyLimit,
    setMonthlyBudget,
    setCategoryBudget,
    removeCategoryBudget,
  } = useFinance()

  const [category, setCategory] = useState<TransactionCategory>(
    TRANSACTION_CATEGORIES.includes(params.category as TransactionCategory)
      ? (params.category as TransactionCategory)
      : "Food"
  )
  const initialMinor =
    kind === "daily"
      ? budgetState.dailyLimit
      : kind === "monthly"
        ? budgetState.monthlyBudget
        : (budgetState.categoryBudgets[
            (params.category as TransactionCategory | undefined) ?? "Food"
          ] ?? 0)
  const [amount, setAmount] = useState(initialMinor > 0 ? minorToInput(initialMinor) : "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const title =
    kind === "daily" ? "Daily limit" : kind === "monthly" ? "Monthly budget" : "Category budget"
  const currency = preferences.currency

  function pickCategory(next: TransactionCategory) {
    setCategory(next)
    const existing = budgetState.categoryBudgets[next] ?? 0
    setAmount(existing > 0 ? minorToInput(existing) : "")
  }

  async function handleSave() {
    setError(null)
    const minor = parseAmountToMinor(amount)
    if (minor === null) {
      setError("Enter a valid amount, like 250 or 250.50.")
      return
    }
    setBusy(true)
    try {
      if (kind === "daily") await setDailyLimit(minor)
      else if (kind === "monthly") await setMonthlyBudget(minor)
      else await setCategoryBudget(category, minor)
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.back()
    } catch (caught) {
      setError(errorText(caught, "Could not save the budget."))
    } finally {
      setBusy(false)
    }
  }

  function handleRemove() {
    if (kind !== "category") return
    Alert.alert("Remove category budget?", `${category} will no longer have a monthly limit.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setBusy(true)
          try {
            await removeCategoryBudget(category)
            router.back()
          } catch (caught) {
            setError(errorText(caught, "Could not remove the budget."))
          } finally {
            setBusy(false)
          }
        },
      },
    ])
  }

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <Text style={styles.label}>{title}</Text>
      <Text style={styles.hint}>
        Amounts are in {currency}. Spending comes from your saved transactions.
      </Text>

      {kind === "category" ? (
        <>
          <Text style={styles.fieldLabel}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {TRANSACTION_CATEGORIES.map((cat) => (
              <Button
                key={cat}
                compact
                mode={category === cat ? "contained" : "outlined"}
                buttonColor={category === cat ? colors.primary : undefined}
                textColor={category === cat ? "#052E16" : colors.text}
                style={{ borderColor: colors.border, borderRadius: radius.pill }}
                onPress={() => pickCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </ScrollView>
        </>
      ) : null}

      <TextInput
        label={kind === "daily" ? "Daily limit" : kind === "monthly" ? "Monthly budget" : `${category} monthly limit`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        mode="outlined"
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={styles.input}
        placeholder={kind === "daily" ? formatMoney(budgetState.dailyLimit, currency) : "0.00"}
        placeholderTextColor={colors.textFaint}
      />

      {initialMinor > 0 ? (
        <Text style={styles.hint}>Current limit: {formatMoney(initialMinor, currency)}.</Text>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        mode="contained"
        buttonColor={colors.primary}
        textColor="#052E16"
        loading={busy}
        disabled={busy}
        contentStyle={{ height: 48 }}
        style={{ borderRadius: radius.md }}
        onPress={() => void handleSave()}
      >
        Save {kind === "category" ? "category budget" : kind === "daily" ? "daily limit" : "monthly budget"}
      </Button>

      {kind === "category" && (budgetState.categoryBudgets[category] ?? 0) > 0 ? (
        <Button
          mode="outlined"
          textColor={colors.danger}
          style={{ borderRadius: radius.md, borderColor: "rgba(248,113,113,0.4)" }}
          disabled={busy}
          onPress={handleRemove}
        >
          Remove budget
        </Button>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  label: { color: colors.text, fontSize: 20, fontWeight: "800" },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: spacing.xs, marginBottom: spacing.lg },
  fieldLabel: { color: colors.text, fontSize: 13, fontWeight: "600", marginBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingBottom: spacing.lg },
  input: { backgroundColor: colors.card, borderRadius: radius.md, marginBottom: spacing.md },
  error: { color: colors.danger, fontSize: 13, marginBottom: spacing.md },
})
