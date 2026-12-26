import { useState } from "react"
import { Outlet } from "react-router-dom"
import { FinanceProvider } from "@/components/finance/finance-provider"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { MobileNav } from "@/components/layout/mobile-nav"
import { Topbar } from "@/components/layout/topbar"

/** Shell for every signed-in page: sidebar, top bar and content area. */
export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false)

  return (
    <FinanceProvider>
      <div className="min-h-dvh bg-background">
        <AppSidebar />
        <MobileNav open={navOpen} onOpenChange={setNavOpen} />

        <div className="flex min-h-dvh flex-col lg:pl-64">
          <Topbar onOpenNav={() => setNavOpen(true)} />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </FinanceProvider>
  )
}
