import { useState } from "react"
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native"
import { Button, TextInput } from "react-native-paper"
import * as Haptics from "expo-haptics"
import { useFinance } from "../services/finance-provider"
import { Screen } from "./ui"
import { colors, radius, spacing } from "../constants/theme"
import {
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  todayISO,
  type PaymentMethod,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from "../../shared/types/transactions"
import { parseAmountToMinor, minorToInput } from "../../shared/utils/money"
import { validateTransactionDraft } from "../../shared/utils/validation"
import { errorText } from "../utils/errors"

export function TransactionForm({
  mode,
  initial,
  onDone,
}: {
  mode: "new" | "edit"
  initial?: Transaction
  onDone: () => void
}) {
  const { addTransaction, updateTransaction, deleteTransaction } = useFinance()
  const [type, setType] = useState<TransactionType>(initial?.type ?? "expense")
  const [title, setTitle] = useState(initial?.title ?? "")
  const [amount, setAmount] = useState(initial ? minorToInput(initial.amount) : "")
  const [category, setCategory] = useState<TransactionCategory>(initial?.category ?? "Food")
  const [method, setMethod] = useState<PaymentMethod>(initial?.method ?? "UPI")
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [description, setDescription] = useState(initial?.description ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    setError(null)
    const validation = validateTransactionDraft({
      title,
      amount,
      category,
      method,
      date,
      description,
    })
    if (validation) {
      setError(validation)
      return
    }
    const minor = parseAmountToMinor(amount)
    if (minor === null) {
      setError("Enter a valid amount, like 250 or 250.50.")
      return
    }
    setBusy(true)
    try {
      const input = {
        title: title.trim(),
        amount: minor,
        type,
        category,
        date,
        method,
        description: description.trim(),
      }
      if (mode === "edit" && initial) {
        await updateTransaction(initial.id, input)
      } else {
        await addTransaction(input)
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      onDone()
    } catch (caught) {
      setError(errorText(caught, "Could not save the transaction."))
    } finally {
      setBusy(false)
    }
  }

  function handleDelete() {
    if (!initial) return
    Alert.alert("Delete transaction?", `"${initial.title}" will be removed from your history.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setBusy(true)
          try {
            await deleteTransaction(initial.id)
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
            onDone()
          } catch (caught) {
            setError(errorText(caught, "Could not delete the transaction."))
          } finally {
            setBusy(false)
          }
        },
      },
    ])
  }

  return (
    <Screen>
      <View style={styles.typeRow}>
        {(["expense", "income"] as TransactionType[]).map((item) => (
          <Button
            key={item}
            mode={type === item ? "contained" : "outlined"}
            buttonColor={type === item ? (item === "income" ? colors.primary : colors.danger) : undefined}
            textColor={type === item ? (item === "income" ? "#052E16" : "#450A0A") : colors.text}
            style={[styles.typeButton, { borderColor: colors.border }]}
            onPress={() => setType(item)}
          >
            {item === "income" ? "Income" : "Expense"}
          </Button>
        ))}
      </View>

      <TextInput
        label="Title"
        value={title}
        onChangeText={setTitle}
        mode="outlined"
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={styles.input}
        maxLength={80}
      />

      <TextInput
        label="Amount"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        mode="outlined"
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={styles.input}
        placeholder="0.00"
        placeholderTextColor={colors.textFaint}
      />

      <Text style={styles.fieldLabel}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {TRANSACTION_CATEGORIES.map((item) => (
          <Button
            key={item}
            compact
            mode={category === item ? "contained" : "outlined"}
            buttonColor={category === item ? colors.primary : undefined}
            textColor={category === item ? "#052E16" : colors.text}
            style={{ borderColor: colors.border, borderRadius: radius.pill }}
            onPress={() => setCategory(item)}
          >
            {item}
          </Button>
        ))}
      </ScrollView>

      <Text style={styles.fieldLabel}>Payment method</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {PAYMENT_METHODS.map((item) => (
          <Button
            key={item}
            compact
            mode={method === item ? "contained" : "outlined"}
            buttonColor={method === item ? colors.primary : undefined}
            textColor={method === item ? "#052E16" : colors.text}
            style={{ borderColor: colors.border, borderRadius: radius.pill }}
            onPress={() => setMethod(item)}
          >
            {item}
          </Button>
        ))}
      </ScrollView>

      <View style={styles.dateRow}>
        <TextInput
          label="Date (YYYY-MM-DD)"
          value={date}
          onChangeText={setDate}
          mode="outlined"
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          textColor={colors.text}
          style={[styles.input, { flex: 1, marginBottom: 0 }]}
          autoCapitalize="none"
        />
        <Button
          mode="outlined"
          textColor={colors.text}
          style={{ borderColor: colors.border, borderRadius: radius.md }}
          onPress={() => setDate(todayISO())}
        >
          Today
        </Button>
      </View>

      <TextInput
        label="Note (optional)"
        value={description}
        onChangeText={setDescription}
        mode="outlined"
        multiline
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={[styles.input, { marginTop: spacing.lg }]}
        maxLength={240}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        mode="contained"
        buttonColor={colors.primary}
        textColor="#052E16"
        loading={busy}
        disabled={busy}
        contentStyle={{ height: 48 }}
        style={{ borderRadius: radius.md, marginTop: spacing.sm }}
        onPress={() => void handleSave()}
      >
        {mode === "edit" ? "Save changes" : type === "income" ? "Add income" : "Add expense"}
      </Button>

      {mode === "edit" ? (
        <Button
          mode="outlined"
          textColor={colors.danger}
          style={{ borderRadius: radius.md, borderColor: "rgba(248,113,113,0.4)" }}
          disabled={busy}
          onPress={handleDelete}
        >
          Delete transaction
        </Button>
      ) : null}

      <Text style={styles.hint}>
        Changes save on this device first, then sync to Supabase. Your web app shows the same records. Offline changes sync automatically when you reconnect.
      </Text>
    </Screen>
  )
}

const styles = StyleSheet.create({
  typeRow: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.lg },
  typeButton: { flex: 1, borderRadius: radius.md, borderColor: colors.border },
  input: { backgroundColor: colors.card, borderRadius: radius.md, marginBottom: spacing.md },
  fieldLabel: { color: colors.text, fontSize: 13, fontWeight: "600", marginBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingBottom: spacing.lg },
  dateRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19, marginBottom: spacing.sm },
  hint: { color: colors.textFaint, fontSize: 11, lineHeight: 16, marginTop: spacing.md },
})
