import { useRouter } from "expo-router"
import { TransactionForm } from "../../components/transaction-form"

export default function NewTransactionScreen() {
  const router = useRouter()
  return <TransactionForm mode="new" onDone={() => router.back()} />
}
