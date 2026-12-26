import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  BellIcon,
  ChevronDownIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LogoMark } from "@/components/shared/logo"
import { SyncStatusBadge } from "@/components/offline/sync-status"
import { DownloadAppMenu } from "@/components/layout/download-app"
import { AndroidDownloadButton } from "@/components/layout/android-download-button"
import { navSections } from "@/components/layout/nav-items"
import { mockUser } from "@/data/mock-dashboard"
import { useAuth } from "@/lib/auth/auth-context"
import { useNotifications } from "@/components/notifications/use-notifications"
import {
  getDisplayEmail,
  getDisplayName,
  getInitials,
} from "@/lib/auth/display"

type TopbarProps = {
  onOpenNav: () => void
}

function getPageTitle(pathname: string): string {
  const items = navSections.flatMap((section) => section.items)
  const match = items.find((item) =>
    item.end
      ? pathname === item.to
      : pathname === item.to || pathname.startsWith(`${item.to}/`)
  )
  return match?.label ?? "Overview"
}

/** Sticky top bar: page title, notifications and the user menu. */
export function Topbar({ onOpenNav }: TopbarProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile, user, signOut } = useAuth()
  const { unreadCount: unreadNotifications } = useNotifications()
  const title = getPageTitle(pathname)
  const displayName = getDisplayName(profile, user, mockUser.name)
  const displayEmail = getDisplayEmail(profile, user, mockUser.email)
  const initials = getInitials(displayName)
  const meta = user?.user_metadata as
    | { avatar_url?: string; picture?: string }
    | undefined
  const avatarUrl = profile?.avatar_url ?? meta?.avatar_url ?? meta?.picture ?? null

  async function handleSignOut() {
    await signOut()
    navigate("/login", { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex items-center gap-2 lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenNav}
            aria-label="Open navigation"
          >
            <MenuIcon />
          </Button>
          <Link to="/app" aria-label="Spendly overview" className="rounded-lg">
            <LogoMark className="size-7" />
          </Link>
        </div>

        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 items-center gap-2 text-sm lg:flex"
        >
          <Link
            to="/app"
            className="rounded-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Spendly
          </Link>
          <span className="text-border" aria-hidden="true">
            /
          </span>
          <span
            className="truncate font-medium text-foreground"
            aria-current="page"
          >
            {title}
          </span>
        </nav>

        <p className="truncate text-sm font-medium text-foreground lg:hidden">
          {title}
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        <SyncStatusBadge />

        <Button variant="ghost" size="icon" asChild>
          <Link
            to="/app/notifications"
            aria-label={`Notifications, ${unreadNotifications} unread`}
            className="relative"
          >
            <BellIcon />
            {unreadNotifications > 0 && (
              <span
                className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background"
                aria-hidden="true"
              />
            )}
          </Link>
        </Button>

        <AndroidDownloadButton className="h-9 px-2.5 md:px-3.5" />

        <DownloadAppMenu />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-10 gap-2 rounded-full px-1.5 sm:pr-3"
              aria-label="Open user menu"
            >
              <Avatar className="size-8">
                {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
                <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-32 truncate text-sm font-medium sm:block">
                {displayName}
              </span>
              <ChevronDownIcon
                className="hidden size-3.5 text-muted-foreground sm:block"
                aria-hidden="true"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="flex flex-col gap-0.5 px-2 py-1.5">
              <span className="truncate text-sm font-medium text-foreground">
                {displayName}
              </span>
              <span className="truncate text-xs font-normal text-muted-foreground">
                {displayEmail}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/app/settings">
                <SettingsIcon />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault()
                void handleSignOut()
              }}
            >
              <LogOutIcon />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
