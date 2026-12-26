import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { LoaderCircleIcon } from "lucide-react"
import { Slot } from "radix-ui"
import { cn } from "cn"

/**
 * Spendly button.
 *
 * Every variant defines hover, active, disabled and focus states.
 * Pass `loading` to show a spinner and block clicks while work is running.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 disabled:active:translate-y-0 aria-busy:pointer-events-none aria-busy:opacity-80 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[inset_0_1px_0_0_rgb(255_255_255/0.18)] hover:bg-[#2bd46a] active:bg-[#1cae51] dark:hover:bg-[#2bd46a]",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[#262626] active:bg-[#222222]",
        outline:
          "border-border bg-card text-foreground hover:border-[#3d3d3d] hover:bg-accent active:bg-[#1a1a1a]",
        ghost:
          "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-[#1a1a1a]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[inset_0_1px_0_0_rgb(255_255_255/0.14)] hover:bg-[#f05252] active:bg-[#dc2626]",
        link: "text-primary underline-offset-4 hover:underline active:translate-y-0",
      },
      size: {
        xs: "h-6 gap-1 rounded-md px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-lg px-3 text-[0.8125rem]",
        default: "h-9 px-4",
        lg: "h-11 rounded-xl px-6 text-[0.9375rem]",
        icon: "size-9",
        "icon-xs":
          "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-11 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child element as the button (for example, a router link). */
    asChild?: boolean
    /** Show a spinner and disable the button while an action runs. */
    loading?: boolean
  }

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <Slot.Root
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {children}
      </Slot.Root>
    )
  }

  return (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  )
}

export { Button, buttonVariants }
