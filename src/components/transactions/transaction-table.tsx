import { PencilIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TransactionIcon } from "@/components/transactions/transaction-icon"
import { formatMoney } from "@/lib/money"
import { formatTransactionDate, type Transaction } from "@/lib/transactions"
import { cn } from "@/lib/utils"

type TransactionListProps = {
  transactions: Transaction[]
  onEdit: (transaction: Transaction) => void
  onDelete: (transaction: Transaction) => void
}

function Amount({
  transaction,
  className,
}: {
  transaction: Transaction
  className?: string
}) {
  const income = transaction.type === "income"

  return (
    <span
      className={cn(
        "num font-medium whitespace-nowrap",
        income ? "text-primary" : "text-foreground",
        className
      )}
    >
      {income ? "+" : "−"}
      {formatMoney(transaction.amount)}
    </span>
  )
}

const headClass = "text-xs font-medium text-muted-foreground"

/** Desktop table of transactions with edit and delete actions. */
export function TransactionTable({
  transactions,
  onEdit,
  onDelete,
}: TransactionListProps) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            <TableHead className={cn(headClass, "pl-5")}>Transaction</TableHead>
            <TableHead className={headClass}>Category</TableHead>
            <TableHead className={headClass}>Date</TableHead>
            <TableHead className={headClass}>Payment method</TableHead>
            <TableHead className={cn(headClass, "pr-2 text-right")}>
              Amount
            </TableHead>
            <TableHead className="w-24 pr-5">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((transaction) => (
            <TableRow key={transaction.id} className="border-border">
              <TableCell className="py-3 pl-5">
                <div className="flex items-center gap-3">
                  <TransactionIcon
                    category={transaction.category}
                    type={transaction.type}
                  />
                  <div className="min-w-0">
                    <p className="max-w-[220px] truncate font-medium text-foreground lg:max-w-[280px]">
                      {transaction.title}
                    </p>
                    <p
                      className={cn(
                        "max-w-[220px] truncate text-xs lg:max-w-[280px]",
                        transaction.description
                          ? "text-muted-foreground"
                          : "text-muted-foreground/70"
                      )}
                    >
                      {transaction.description || "No description"}
                    </p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant="outline"
                  className="font-normal text-muted-foreground"
                >
                  {transaction.category}
                </Badge>
              </TableCell>
              <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                {formatTransactionDate(transaction.date)}
              </TableCell>
              <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                {transaction.method}
              </TableCell>
              <TableCell className="pr-2 text-right">
                <Amount transaction={transaction} className="text-sm" />
              </TableCell>
              <TableCell className="pr-5">
                <div className="flex items-center justify-end gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onEdit(transaction)}
                    aria-label={`Edit ${transaction.title}`}
                    title="Edit transaction"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onDelete(transaction)}
                    aria-label={`Delete ${transaction.title}`}
                    title="Delete transaction"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/** Stacked list of transactions for phones and small tablets. */
export function TransactionMobileList({
  transactions,
  onEdit,
  onDelete,
}: TransactionListProps) {
  return (
    <ul className="divide-y divide-border md:hidden">
      {transactions.map((transaction) => (
        <li key={transaction.id} className="px-4 py-3.5 sm:px-5">
          <div className="flex items-start gap-3">
            <TransactionIcon
              category={transaction.category}
              type={transaction.type}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {transaction.title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {transaction.category} · {transaction.method}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatTransactionDate(transaction.date)}
                  </p>
                </div>
                <Amount transaction={transaction} className="shrink-0 text-sm" />
              </div>

              {transaction.description && (
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {transaction.description}
                </p>
              )}

              <div className="mt-1.5 flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => onEdit(transaction)}
                  aria-label={`Edit ${transaction.title}`}
                  className="text-muted-foreground"
                >
                  <PencilIcon />
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => onDelete(transaction)}
                  aria-label={`Delete ${transaction.title}`}
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2Icon />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
