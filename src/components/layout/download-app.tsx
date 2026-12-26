import { useState } from "react"
import {
  AppleIcon,
  CircleCheckIcon,
  DownloadIcon,
  MonitorIcon,
  SmartphoneIcon,
  TerminalIcon,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  downloadStatusLabel,
  downloadsByGroup,
  isDownloadAvailable,
  isThisPlatform,
  type DownloadId,
  type NativeDownload,
} from "@/lib/pwa/downloads"
import { promptPwaInstall } from "@/lib/pwa/install"
import { detectPlatform } from "@/lib/pwa/platform"
import { isTauriRuntime } from "@/lib/pwa/runtime"
import { usePwaInstall } from "@/lib/pwa/use-pwa-install"
import { cn } from "@/lib/utils"

const PLATFORM_ICONS: Record<DownloadId, LucideIcon> = {
  windows: MonitorIcon,
  macos: AppleIcon,
  linux: TerminalIcon,
  android: SmartphoneIcon,
  ios: AppleIcon,
}

const DESKTOP_DOWNLOADS = downloadsByGroup("desktop")
const MOBILE_DOWNLOADS = downloadsByGroup("mobile")

function DownloadRow({
  download,
  highlighted,
  desktopApp,
}: {
  download: NativeDownload
  highlighted: boolean
  desktopApp: boolean
}) {
  const Icon = PLATFORM_ICONS[download.id]
  const available = isDownloadAvailable(download)
  const installedHere = desktopApp && highlighted

  const body = (
    <>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
          highlighted
            ? "border-primary/40 bg-primary/10 text-primary"
            : "border-border bg-card text-muted-foreground"
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-foreground">
            {download.name}
          </span>
          <span className="num text-xs text-muted-foreground">
            {download.format}
          </span>
          {highlighted ? (
            <Badge
              variant="outline"
              className="h-5 border-primary/30 bg-primary/10 px-1.5 text-[0.625rem] font-medium text-primary"
            >
              This device
            </Badge>
          ) : null}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
          {download.description}
        </span>
      </span>
      {available ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
          <DownloadIcon className="size-3.5" aria-hidden="true" />
          Download
        </span>
      ) : installedHere ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
          <CircleCheckIcon className="size-3.5" aria-hidden="true" />
          Installed
        </span>
      ) : (
        <span className="shrink-0 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[0.625rem] font-medium tracking-wide text-muted-foreground uppercase">
          {downloadStatusLabel(download)}
        </span>
      )}
    </>
  )

  if (!available || installedHere) {
    return (
      <div
        aria-disabled="true"
        className={cn(
          "flex w-full items-start gap-3 rounded-xl border px-3 py-2.5",
          highlighted
            ? "border-primary/35 bg-primary/[0.04]"
            : "border-transparent"
        )}
      >
        {body}
      </div>
    )
  }

  return (
    <a
      href={download.downloadUrl ?? undefined}
      download
      target="_blank"
      rel="noreferrer"
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors duration-150 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none active:translate-y-px",
        highlighted
          ? "border-primary/35 bg-primary/[0.04]"
          : "border-transparent hover:border-border"
      )}
    >
      {body}
    </a>
  )
}

function DownloadSection({
  title,
  items,
  platform,
  desktopApp,
}: {
  title: string
  items: NativeDownload[]
  platform: ReturnType<typeof detectPlatform>
  desktopApp: boolean
}) {
  return (
    <section className="space-y-1">
      <h3 className="px-1 pb-1 text-[0.625rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {title}
      </h3>
      {items.map((item) => (
        <DownloadRow
          key={item.id}
          download={item}
          highlighted={isThisPlatform(platform, item.id)}
          desktopApp={desktopApp}
        />
      ))}
    </section>
  )
}

/**
 * "Download App" menu for the top navigation.
 * Shows the real PWA install action when the browser offers it, and every
 * native app platform. Native rows stay "Coming soon" until a real build URL
 * is set in src/lib/pwa/downloads.ts.
 */
export function DownloadAppMenu() {
  const { installed, canPrompt } = usePwaInstall()
  const [platform] = useState(() => detectPlatform())
  const [desktopApp] = useState(() => isTauriRuntime())
  const [installing, setInstalling] = useState(false)

  async function handleInstall() {
    if (installing) return
    setInstalling(true)
    try {
      const outcome = await promptPwaInstall()
      if (outcome === "accepted") {
        toast.success("Spendly is installing", {
          description: "It will open as an app on this device.",
        })
      } else if (outcome === "dismissed") {
        toast("Install cancelled", {
          description: "You can install Spendly later from this menu.",
        })
      } else {
        toast.error("Install is not available right now", {
          description: "Use the install option in your browser menu.",
        })
      }
    } finally {
      setInstalling(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Download App"
          title="Download App"
          className="h-9 gap-2 rounded-full border-border bg-card/70 px-2.5 text-xs font-medium shadow-none md:px-3.5"
        >
          <DownloadIcon className="size-4 text-primary" aria-hidden="true" />
          <span className="hidden md:inline">Download App</span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={10}
        collisionPadding={12}
        className="w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-popover/95 p-0 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] ring-1 ring-foreground/10 backdrop-blur-xl duration-200"
      >
        <div className="space-y-3 p-2.5">
          {desktopApp ? (
            <section className="space-y-1">
              <h3 className="px-1 pb-1 text-[0.625rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Desktop App
              </h3>
              <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                  <CircleCheckIcon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">
                    Spendly Desktop
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    You are using the installed desktop app on this device.
                  </span>
                </span>
              </div>
            </section>
          ) : installed || canPrompt ? (
            <section className="space-y-1">
              <h3 className="px-1 pb-1 text-[0.625rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Install Spendly
              </h3>
              {installed ? (
                <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                    <CircleCheckIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">
                      Already Installed
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      Spendly is open as an app on this device.
                    </span>
                  </span>
                </div>
              ) : (
                <DropdownMenuItem
                  disabled={installing}
                  onSelect={() => {
                    void handleInstall()
                  }}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card/60 px-3 py-2.5 focus:bg-accent"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                    <DownloadIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {installing ? "Opening…" : "Install on this device"}
                      </span>
                      <Badge
                        variant="outline"
                        className="h-5 border-primary/30 bg-primary/10 px-1.5 text-[0.625rem] font-medium text-primary"
                      >
                        Recommended
                      </Badge>
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      Open Spendly in its own window. It also works offline.
                    </span>
                  </span>
                </DropdownMenuItem>
              )}
            </section>
          ) : null}

          <DownloadSection
            title="Desktop Applications"
            items={DESKTOP_DOWNLOADS}
            platform={platform}
            desktopApp={desktopApp}
          />
          <DownloadSection
            title="Mobile Applications"
            items={MOBILE_DOWNLOADS}
            platform={platform}
            desktopApp={desktopApp}
          />

          <p className="border-t border-border px-1 pt-2.5 text-[0.6875rem] leading-relaxed text-muted-foreground">
            {desktopApp ? (
              <>
                The desktop app is installed on this device. Mobile apps show{" "}
                <span className="text-foreground">Coming soon</span> until a
                build is released.
              </>
            ) : (
              <>
                The web app installs on this device now. Native apps show{" "}
                <span className="text-foreground">Coming soon</span> until a
                build is released.
              </>
            )}
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
