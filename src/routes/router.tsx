// Route definitions live here; the lazy page constants are not components.
// oxlint-disable react/only-export-components
import { lazy } from "react"
import { createBrowserRouter } from "react-router-dom"
import { AppLayout } from "@/components/layout/app-layout"
import { ProtectedRoute } from "@/components/auth/protected-route"

/*
 * Pages are loaded on demand. Each page gets its own bundle, so the first
 * screen stays small and heavy parts (charts, PDF tools) load only when needed.
 */
const LandingPage = lazy(() =>
  import("@/routes/public/landing-page").then((m) => ({ default: m.LandingPage }))
)
const JoinPage = lazy(() =>
  import("@/routes/public/join-page").then((m) => ({ default: m.JoinPage }))
)
const LoginPage = lazy(() =>
  import("@/routes/auth/login-page").then((m) => ({ default: m.LoginPage }))
)
const RegisterPage = lazy(() =>
  import("@/routes/auth/register-page").then((m) => ({ default: m.RegisterPage }))
)
const ForgotPasswordPage = lazy(() =>
  import("@/routes/auth/forgot-password-page").then((m) => ({
    default: m.ForgotPasswordPage,
  }))
)
const ResetPasswordPage = lazy(() =>
  import("@/routes/auth/reset-password-page").then((m) => ({
    default: m.ResetPasswordPage,
  }))
)
const NotFoundPage = lazy(() =>
  import("@/routes/not-found-page").then((m) => ({ default: m.NotFoundPage }))
)
const OverviewPage = lazy(() =>
  import("@/routes/app/overview-page").then((m) => ({ default: m.OverviewPage }))
)
const TransactionsPage = lazy(() =>
  import("@/routes/app/transactions-page").then((m) => ({
    default: m.TransactionsPage,
  }))
)
const BudgetsPage = lazy(() =>
  import("@/routes/app/budgets-page").then((m) => ({ default: m.BudgetsPage }))
)
const AnalyticsPage = lazy(() =>
  import("@/routes/app/analytics-page").then((m) => ({ default: m.AnalyticsPage }))
)
const SplitOverviewPage = lazy(() =>
  import("@/routes/app/split-overview-page").then((m) => ({
    default: m.SplitOverviewPage,
  }))
)
const SplitCreatePage = lazy(() =>
  import("@/routes/app/split-create-page").then((m) => ({
    default: m.SplitCreatePage,
  }))
)
const SplitGroupPage = lazy(() =>
  import("@/routes/app/split-group-page").then((m) => ({
    default: m.SplitGroupPage,
  }))
)
const SplitMembersPage = lazy(() =>
  import("@/routes/app/split-members-page").then((m) => ({
    default: m.SplitMembersPage,
  }))
)
const SplitExpensesPage = lazy(() =>
  import("@/routes/app/split-expenses-page").then((m) => ({
    default: m.SplitExpensesPage,
  }))
)
const SplitSettlePage = lazy(() =>
  import("@/routes/app/split-settle-page").then((m) => ({
    default: m.SplitSettlePage,
  }))
)
const SplitSettingsPage = lazy(() =>
  import("@/routes/app/split-settings-page").then((m) => ({
    default: m.SplitSettingsPage,
  }))
)
const NotificationsPage = lazy(() =>
  import("@/routes/app/notifications-page").then((m) => ({
    default: m.NotificationsPage,
  }))
)
const SettingsPage = lazy(() =>
  import("@/routes/app/settings-page").then((m) => ({ default: m.SettingsPage }))
)

export const router = createBrowserRouter([
  { path: "/", element: <LandingPage /> },
  { path: "/join/:token", element: <JoinPage /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset-password", element: <ResetPasswordPage /> },
  {
    path: "/app",
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <OverviewPage /> },
      { path: "transactions", element: <TransactionsPage /> },
      { path: "budgets", element: <BudgetsPage /> },
      { path: "analytics", element: <AnalyticsPage /> },
      { path: "split", element: <SplitOverviewPage /> },
      { path: "split/new", element: <SplitCreatePage /> },
      { path: "split/:groupId", element: <SplitGroupPage /> },
      { path: "split/:groupId/members", element: <SplitMembersPage /> },
      { path: "split/:groupId/expenses", element: <SplitExpensesPage /> },
      { path: "split/:groupId/settle", element: <SplitSettlePage /> },
      { path: "split/:groupId/settings", element: <SplitSettingsPage /> },
      { path: "notifications", element: <NotificationsPage /> },
      { path: "settings", element: <SettingsPage /> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
])
