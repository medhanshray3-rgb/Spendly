import { useLocalSearchParams, useRouter } from "expo-router"
import { TransactionForm } from "../../components/transaction-form"
import { useFinance } from "../../services/finance-provider"
import { EmptyState, LoadingState, Screen } from "../../components/ui"

export default function EditTransactionScreen() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { transactions, loading } = useFinance()
  const transaction = transactions.find((t) => t.id === id)

  if (loading && !transaction) {
    return (
      <Screen>
        <LoadingState label="Loading transaction…" />
      </Screen>
    )
  }

  if (!transaction) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Transaction not found"
          description="It may have been deleted on another device or on the web."
        />
      </Screen>
    )
  }

  return (
    <TransactionForm
      key={transaction.id}
      mode="edit"
      initial={transaction}
      onDone={() => router.back()}
    />
  )
}
