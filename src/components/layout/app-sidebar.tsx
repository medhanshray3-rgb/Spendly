import { NavLink, Link, useNavigate } from "react-router-dom"
import { LogOutIcon } from "lucide-react"
import { Logo } from "@/components/shared/logo"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { navSections, type NavItem } from "@/components/layout/nav-items"
import { mockUser } from "@/data/mock-dashboard"
import { useAuth } from "@/lib/auth/auth-context"
import {
  getDisplayEmail,
  getDisplayName,
  getInitials,
} from "@/lib/auth/display"
import { cn } from "@/lib/utils"

function SidebarLink({
  item,
  onNavigate,
}: {
  item: NavItem
  onNavigate?: () => void
}) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "group flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
          isActive
            ? "bg-sidebar-accent text-foreground shadow-[inset_2px_0_0_0_var(--sidebar-primary)]"
            : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground"
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 transition-colors",
              isActive
                ? "text-primary"
                : "text-muted-foreground group-hover:text-foreground"
            )}
          />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

/** Shared sidebar body, used by the desktop sidebar and the mobile sheet. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate()
  const { profile, user, signOut } = useAuth()
  const displayName = getDisplayName(profile, user, mockUser.name)
  const displayEmail = getDisplayEmail(profile, user, mockUser.email)
  const initials = getInitials(displayName)

  async function handleSignOut() {
    await signOut()
    onNavigate?.()
    navigate("/login", { replace: true })
  }

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Link
          to="/"
          onClick={onNavigate}
          className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          aria-label="Spendly home"
        >
          <Logo />
        </Link>
      </div>
      <Separator className="bg-sidebar-border" />

      <ScrollArea className="min-h-0 flex-1">
        <nav aria-label="Main" className="flex flex-col gap-6 px-3 py-4">
          {navSections.map((section, index) => (
            <div
              key={section.title ?? `section-${index}`}
              className="space-y-1"
            >
              {section.title && (
                <p className="px-3 pb-1.5 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">
                  {section.title}
                </p>
              )}
              {section.items.map((item) => (
                <SidebarLink
                  key={item.to}
                  item={item}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ))}
        </nav>
      </ScrollArea>

      <div className="shrink-0 border-t border-sidebar-border p-3">
        <div className="flex items-center gap-1 rounded-xl border border-sidebar-border bg-card p-1.5">
          <Link
            to="/app/settings"
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">
                {displayName}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {displayEmail}
              </span>
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              void handleSignOut()
            }}
            className="shrink-0 text-muted-foreground"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOutIcon />
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Fixed desktop sidebar. Hidden on small screens. */
export function AppSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar lg:block">
      <SidebarContent />
    </aside>
  )
}
