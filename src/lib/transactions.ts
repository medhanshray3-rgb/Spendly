import {
  CarIcon,
  FilmIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  PlaneIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  TagIcon,
  UtensilsIcon,
  ZapIcon,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { TransactionCategory } from "../../shared/types/transactions.ts"

// Types, constants and date helpers are shared with the mobile app.
export * from "../../shared/types/transactions.ts"

/** Web-only icon set for the transaction categories. */
export const CATEGORY_ICONS: Record<TransactionCategory, LucideIcon> = {
  Food: UtensilsIcon,
  Shopping: ShoppingBagIcon,
  Travel: PlaneIcon,
  Transportation: CarIcon,
  Education: GraduationCapIcon,
  Healthcare: HeartPulseIcon,
  Entertainment: FilmIcon,
  Bills: ZapIcon,
  Groceries: ShoppingCartIcon,
  Other: TagIcon,
}
