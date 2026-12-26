import { useFinance } from "@/lib/finance/finance-context"

/*
 * Transactions of the signed-in user.
 * Data comes from Supabase when it is configured, otherwise from the browser
 * sample store. The state lives in FinanceProvider, so the dashboard and the
 * budgets page update at once after any change.
 */
export function useTransactions() {
  const {
    transactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    loading,
    error,
    isSample,
  } = useFinance()

  return {
    transactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    loading,
    error,
    isSample,
  }
}
