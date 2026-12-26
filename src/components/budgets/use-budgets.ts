import { useFinance } from "@/lib/finance/finance-context"

/*
 * Budget limits of the signed-in user.
 * Data comes from Supabase when it is configured, otherwise from the browser
 * sample store. The state lives in FinanceProvider, so spending on every card
 * updates at once after a transaction change.
 */
export function useBudgets() {
  const {
    budgetState,
    setDailyLimit,
    setMonthlyBudget,
    setCategoryBudget,
    removeCategoryBudget,
    loading,
    error,
    isSample,
  } = useFinance()

  return {
    state: budgetState,
    setDailyLimit,
    setMonthlyBudget,
    setCategoryBudget,
    removeCategoryBudget,
    loading,
    error,
    isSample,
  }
}
