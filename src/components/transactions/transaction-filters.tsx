import { SearchIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { TRANSACTION_CATEGORIES, PAYMENT_METHODS } from "@/lib/transactions"
import {
  getCustomRangeError,
  type CategoryFilter,
  type DatePreset,
  type MethodFilter,
  type SortOption,
  type TransactionQuery,
} from "@/lib/transaction-query"

const DATE_OPTIONS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "All dates" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "custom", label: "Custom range" },
]

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "amount-desc", label: "Amount: high to low" },
  { value: "amount-asc", label: "Amount: low to high" },
  { value: "title-asc", label: "Title: A to Z" },
]

type TransactionFiltersProps = {
  query: TransactionQuery
  onChange: (patch: Partial<TransactionQuery>) => void
  onClear: () => void
  resultCount: number
  totalCount: number
  hasActiveFilters: boolean
}

const fieldLabelClass = "text-xs font-normal text-muted-foreground"

/** Search, category, method, date and sort controls for the history list. */
export function TransactionFilters({
  query,
  onChange,
  onClear,
  resultCount,
  totalCount,
  hasActiveFilters,
}: TransactionFiltersProps) {
  const rangeError = getCustomRangeError(
    query.datePreset,
    query.fromDate,
    query.toDate
  )

  return (
    <Card className="gap-4 py-4">
      <CardContent className="space-y-4 px-4 sm:px-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-12">
          <div className="space-y-1.5 sm:col-span-2 xl:col-span-4">
            <Label htmlFor="transaction-search" className={fieldLabelClass}>
              Search
            </Label>
            <div className="relative">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="transaction-search"
                type="search"
                autoComplete="off"
                placeholder="Search title, note, category or method"
                value={query.search}
                onChange={(event) => onChange({ search: event.target.value })}
                className="h-9 pr-9 pl-9 dark:bg-card [&::-webkit-search-cancel-button]:appearance-none"
              />
              {query.search && (
                <button
                  type="button"
                  onClick={() => onChange({ search: "" })}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5 xl:col-span-2">
            <Label htmlFor="filter-category" className={fieldLabelClass}>
              Category
            </Label>
            <Select
              value={query.category}
              onValueChange={(value) =>
                onChange({ category: value as CategoryFilter })
              }
            >
              <SelectTrigger
                id="filter-category"
                className="h-9 w-full dark:bg-card"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {TRANSACTION_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 xl:col-span-2">
            <Label htmlFor="filter-method" className={fieldLabelClass}>
              Payment method
            </Label>
            <Select
              value={query.method}
              onValueChange={(value) =>
                onChange({ method: value as MethodFilter })
              }
            >
              <SelectTrigger
                id="filter-method"
                className="h-9 w-full dark:bg-card"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All methods</SelectItem>
                {PAYMENT_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    {method}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 xl:col-span-2">
            <Label htmlFor="filter-date" className={fieldLabelClass}>
              Date
            </Label>
            <Select
              value={query.datePreset}
              onValueChange={(value) =>
                onChange({ datePreset: value as DatePreset })
              }
            >
              <SelectTrigger
                id="filter-date"
                className="h-9 w-full dark:bg-card"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 xl:col-span-2">
            <Label htmlFor="filter-sort" className={fieldLabelClass}>
              Sort by
            </Label>
            <Select
              value={query.sort}
              onValueChange={(value) =>
                onChange({ sort: value as SortOption })
              }
            >
              <SelectTrigger
                id="filter-sort"
                className="h-9 w-full dark:bg-card"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {query.datePreset === "custom" && (
          <div className="space-y-2 rounded-xl border border-border bg-surface p-3">
            <div className="grid gap-3 sm:max-w-md sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="filter-from" className={fieldLabelClass}>
                  From
                </Label>
                <Input
                  id="filter-from"
                  type="date"
                  value={query.fromDate}
                  onChange={(event) =>
                    onChange({ fromDate: event.target.value })
                  }
                  aria-invalid={rangeError ? true : undefined}
                  className="h-9 dark:bg-card [color-scheme:dark]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="filter-to" className={fieldLabelClass}>
                  To
                </Label>
                <Input
                  id="filter-to"
                  type="date"
                  value={query.toDate}
                  onChange={(event) => onChange({ toDate: event.target.value })}
                  aria-invalid={rangeError ? true : undefined}
                  className="h-9 dark:bg-card [color-scheme:dark]"
                />
              </div>
            </div>
            {rangeError && (
              <p role="alert" className="text-xs text-destructive">
                {rangeError}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Showing{" "}
            <span className="num font-medium text-foreground">
              {resultCount}
            </span>{" "}
            of{" "}
            <span className="num font-medium text-foreground">
              {totalCount}
            </span>{" "}
            transactions
          </p>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onClear}
              className="text-muted-foreground"
            >
              <XIcon />
              Clear filters
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
