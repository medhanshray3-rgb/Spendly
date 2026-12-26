import {
  CircleCheckIcon,
  DownloadIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/landing/reveal"
import { AndroidIcon } from "@/components/shared/android-icon"
import {
  ANDROID_RELEASE,
  formatDownloadSize,
} from "@/lib/pwa/android-release"

const installSteps = [
  {
    title: "Download the APK",
    body: "Tap the Download Android App button. The Spendly APK file goes to your phone's Downloads folder.",
  },
  {
    title: "Open the file",
    body: "Open the Downloads notification, or open the Files app, then tap the downloaded APK file.",
  },
  {
    title: "Allow installs from this source",
    body: "If Android asks, turn on Allow from this source for your browser or Files app. Then go back and tap Install.",
  },
  {
    title: "Open Spendly and sign in",
    body: "Tap Open. Sign in with your existing Spendly account. Your expenses and budgets sync with the website.",
  },
]

/** Landing section with the APK download, version, size and install steps. */
export function AndroidDownloadSection() {
  const { version, fileName, downloadPath, sizeBytes, minAndroid } =
    ANDROID_RELEASE
  const sizeLabel = formatDownloadSize(sizeBytes)

  return (
    <section id="android" className="scroll-mt-20 border-t border-border/70">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-14 lg:px-8">
        <Reveal>
          <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary">
            <AndroidIcon className="size-4" />
            Android App
          </p>
          <h2 className="mt-3 font-heading text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
            Download Spendly for Android.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            Install the full Spendly app directly on your phone. No Play Store
            needed. It works offline, syncs with your Spendly account, and
            opens on its own without the browser.
          </p>

          <dl className="mt-6 flex flex-wrap gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs text-muted-foreground">
              <span className="text-muted-foreground">Version</span>
              <span className="num font-medium text-foreground">
                {version}
              </span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs text-muted-foreground">
              <span className="text-muted-foreground">File size</span>
              <span className="num font-medium text-foreground">
                {sizeLabel}
              </span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs text-muted-foreground">
              <SmartphoneIcon className="size-3.5" aria-hidden="true" />
              Android {minAndroid} or newer
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs text-muted-foreground">
              <ShieldCheckIcon className="size-3.5 text-primary" aria-hidden="true" />
              Signed release APK
            </div>
          </dl>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" asChild className="gap-2">
              <a
                href={downloadPath}
                download={fileName}
                aria-label={`Download Spendly for Android, version ${version}, ${sizeLabel}`}
              >
                <DownloadIcon aria-hidden="true" />
                Download Android App
              </a>
            </Button>
            <p className="num text-xs leading-relaxed text-muted-foreground">
              {fileName} · v{version} · {sizeLabel}
            </p>
          </div>

          <p className="mt-5 max-w-xl text-xs leading-relaxed text-muted-foreground">
            Get the file only from this website. The app uses the same Spendly
            account as the web app. When a new version is released, download
            and install it over the old one. Your data stays safe.
          </p>
        </Reveal>

        <Reveal delay={100}>
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-7">
            <h3 className="font-heading text-lg font-semibold tracking-tight">
              How to install on your phone
            </h3>
            <ol className="mt-5 space-y-5">
              {installSteps.map((step, index) => (
                <li key={step.title} className="flex gap-3.5">
                  <span className="num flex size-7 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-xs font-semibold text-primary">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {step.title}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-border bg-background/60 px-3.5 py-3">
              <CircleCheckIcon
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                After install, you can open Spendly from your app list. The
                phone may warn that the file came from a browser. This is
                normal for apps installed outside the Play Store.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
