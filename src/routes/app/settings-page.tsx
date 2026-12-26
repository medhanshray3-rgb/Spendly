import { useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/page-header"
import { DataModeBadge } from "@/components/shared/data-mode-badge"
import { FinanceGate } from "@/components/shared/finance-gate"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { mockUser } from "@/data/mock-dashboard"
import { useAuth } from "@/lib/auth/auth-context"
import { getDisplayEmail } from "@/lib/auth/display"
import { useFinance } from "@/lib/finance/finance-context"
import { isCurrencyCode } from "@/lib/money"
import { CURRENCY_OPTIONS, type Preferences } from "@/lib/preferences"

function errorText(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Please try again."
}

type ToggleKey = Exclude<keyof Preferences, "currency">

const NOTIFICATION_OPTIONS: {
  key: ToggleKey
  id: string
  label: string
  description: string
}[] = [
  {
    key: "notifyBudgetWarnings",
    id: "pref-budget-warnings",
    label: "Budget warnings",
    description: "Tell me when spending gets close to or passes a budget.",
  },
  {
    key: "notifyGroupActivity",
    id: "pref-group-activity",
    label: "Shared activity",
    description: "Tell me when someone adds or changes a shared expense.",
  },
  {
    key: "notifyWeeklySummary",
    id: "pref-weekly-summary",
    label: "Weekly summary",
    description: "Send me a short recap of my spending each week.",
  },
]

/**
 * Settings: profile details and user preferences.
 * Both are saved to the signed-in user's Supabase rows. Sample mode is used
 * only when Supabase is not configured.
 */
export function SettingsPage() {
  const { profile, user } = useAuth()
  const { isSample, preferences, savePreferences, saveProfileName } =
    useFinance()

  const savedName = profile?.full_name ?? ""
  const [fullName, setFullName] = useState(savedName)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)

  useEffect(() => {
    setFullName(profile?.full_name ?? "")
  }, [profile?.full_name])

  const trimmedName = fullName.trim()
  const nameInvalid = trimmedName.length === 0
  const nameChanged = trimmedName !== savedName.trim()
  const email = getDisplayEmail(profile, user, mockUser.email)

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault()
    if (savingProfile || isSample || nameInvalid || !nameChanged) return
    setSavingProfile(true)
    try {
      await saveProfileName(trimmedName)
      toast.success("Profile saved", {
        description: "Your name is updated.",
      })
    } catch (error) {
      toast.error("Could not save your profile", {
        description: errorText(error),
      })
    } finally {
      setSavingProfile(false)
    }
  }

  async function updatePreferences(
    patch: Partial<Preferences>,
    successMessage: string
  ) {
    if (savingPrefs) return
    setSavingPrefs(true)
    try {
      await savePreferences(patch)
      toast.success(successMessage)
    } catch (error) {
      toast.error("Could not save your preferences", {
        description: errorText(error),
      })
    } finally {
      setSavingPrefs(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Manage your profile details and how Spendly shows your money."
        actions={<DataModeBadge />}
      />

      <FinanceGate>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>
                Your name and email address for this account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-full-name">Full name</Label>
                  <Input
                    id="profile-full-name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    maxLength={80}
                    autoComplete="name"
                    disabled={isSample || savingProfile}
                    aria-invalid={trimmedName.length === 0 ? true : undefined}
                    placeholder="Your name"
                  />
                  {trimmedName.length === 0 && (
                    <p className="text-xs text-destructive">
                      Enter your name to save the profile.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-email">Email</Label>
                  <Input
                    id="profile-email"
                    value={email}
                    readOnly
                    disabled
                    className="num"
                  />
                  <p className="text-xs text-muted-foreground">
                    You sign in with this email. It cannot be changed here.
                  </p>
                </div>

                {isSample && (
                  <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    Supabase is not configured. Connect it to edit your profile.
                  </p>
                )}

                <Button
                  type="submit"
                  loading={savingProfile}
                  disabled={isSample || nameInvalid || !nameChanged}
                >
                  {savingProfile ? "Saving…" : "Save profile"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Preferences</CardTitle>
              <CardDescription>
                Choose your currency and which alerts you want to see.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="pref-currency">Currency</Label>
                <Select
                  value={preferences.currency}
                  onValueChange={(value) => {
                    if (!isCurrencyCode(value)) return
                    if (value === preferences.currency) return
                    void updatePreferences({ currency: value }, "Currency updated")
                  }}
                  disabled={savingPrefs}
                >
                  <SelectTrigger
                    id="pref-currency"
                    className="h-9 w-full dark:bg-card"
                  >
                    <SelectValue placeholder="Choose a currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Every amount in Spendly uses this currency.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                {NOTIFICATION_OPTIONS.map((option) => (
                  <div
                    key={option.key}
                    className="flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <Label htmlFor={option.id}>{option.label}</Label>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {option.description}
                      </p>
                    </div>
                    <Switch
                      id={option.id}
                      checked={preferences[option.key]}
                      disabled={savingPrefs}
                      onCheckedChange={(checked) => {
                        if (checked === preferences[option.key]) return
                        void updatePreferences(
                          { [option.key]: checked },
                          `${option.label} ${checked ? "turned on" : "turned off"}`
                        )
                      }}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </FinanceGate>
    </div>
  )
}
