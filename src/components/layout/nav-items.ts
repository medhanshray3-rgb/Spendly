import {
  ArrowLeftRightIcon,
  BellIcon,
  ChartColumnIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

export type NavItem = {
  label: string
  to: string
  icon: LucideIcon
  /** Match the path exactly (used for the index route). */
  end?: boolean
}

export type NavSection = {
  title?: string
  items: NavItem[]
}

/** Single source of truth for the sidebar and mobile navigation. */
export const navSections: NavSection[] = [
  {
    items: [
      {
        label: "Overview",
        to: "/app",
        icon: LayoutDashboardIcon,
        end: true,
      },
      {
        label: "Transactions",
        to: "/app/transactions",
        icon: ArrowLeftRightIcon,
      },
      { label: "Budgets", to: "/app/budgets", icon: WalletIcon },
      { label: "Analytics", to: "/app/analytics", icon: ChartColumnIcon },
    ],
  },
  {
    title: "Workspace",
    items: [
      { label: "Smart Split", to: "/app/split", icon: UsersIcon },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Notifications", to: "/app/notifications", icon: BellIcon },
      { label: "Settings", to: "/app/settings", icon: SettingsIcon },
    ],
  },
]
