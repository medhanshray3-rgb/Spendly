import { Button } from "@/components/ui/button"
import { AndroidIcon } from "@/components/shared/android-icon"
import {
  ANDROID_RELEASE,
  formatDownloadSize,
} from "@/lib/pwa/android-release"
import { cn } from "@/lib/utils"

type AndroidDownloadButtonProps = {
  className?: string
  /** "lg" is used in the download section on the landing page. */
  size?: "sm" | "lg"
}

/**
 * Direct download link for the signed Spendly Android APK.
 * The full label shows from the small breakpoint up; phones show "Android".
 */
export function AndroidDownloadButton({
  className,
  size = "sm",
}: AndroidDownloadButtonProps) {
  const { downloadPath, fileName, version, sizeBytes } = ANDROID_RELEASE
  const sizeLabel = formatDownloadSize(sizeBytes)

  return (
    <Button
      asChild
      size={size}
      className={cn("gap-2 rounded-full", className)}
    >
      <a
        href={downloadPath}
        download={fileName}
        title={`Download Spendly for Android v${version} (${sizeLabel})`}
        aria-label={`Download Spendly for Android, version ${version}, ${sizeLabel}`}
      >
        <AndroidIcon className="size-4 shrink-0" />
        <span className="hidden sm:inline">Download Android App</span>
        <span className="sm:hidden">Android</span>
      </a>
    </Button>
  )
}
