# Spendly — Your Money. Your Rules.

Spendly is a personal finance and expense-splitting product with a desktop web
app and native Android and iOS apps. Track income and expenses, set daily,
monthly and category budgets, split shared bills in groups, and settle up with
a clear confirmation flow.

- **Web frontend (repo root):** React 19, TypeScript, Vite, Tailwind CSS, React Router, Recharts
- **Mobile apps (`mobile/`):** React Native, Expo, Expo Router, TypeScript, React Native Paper
- **Shared logic (`shared/`):** pure TypeScript used by both web and mobile
- **Backend:** Supabase (PostgreSQL, Auth, Row Level Security, Realtime, Edge Functions)
- **Hosting:** Vercel for the web app and deep-link files, Supabase for the backend, EAS for mobile builds

---

## Features

- **Dashboard** — overview cards, income vs expense, category breakdown, daily
  spending and recent transactions.
- **Transactions** — add, edit, delete, search, filter, sort, and export a
  one-page monthly PDF.
- **Budgets** — daily limit, monthly budget, category budgets, spending
  calendar, history and month comparison.
- **Analytics** — trends by day, week and month, category split, savings trend
  and insights, with a date filter.
- **Smart Split** — groups, members, email and link invitations, shared
  expenses (equal, exact, percentage, shares), settlement suggestions, and a
  one-page settlement PDF.
- **Settlement confirmation** — a payment marked by the payer stays `pending`
  until the receiver confirms it. Only the receiver can confirm, reject or
  dispute a pending payment.
- **Notifications** — budget warnings, group activity and settlement alerts.
  Preferences are respected, alerts are deduplicated per period, and the bell
  updates live via Supabase Realtime (polling is the fallback).
- **Dark UI** — the Spendly dark theme is the default.

---

## Project structure

```
spendly/
├── public/                  Web static files (favicon, sw.js, robots.txt, manifest,
│                            .well-known/assetlinks.json, apple-app-site-association)
├── scripts/                 Connection check and database tests
├── src-tauri/               Tauri desktop shell for Windows (macOS/Linux ready)
├── src/                     Web app (kept at the repo root)
│   ├── components/          UI, layout, auth, dashboard, budgets, notifications
│   ├── lib/                 Auth, data services, PDF, helpers; re-exports shared logic
│   ├── routes/              Page components (public, auth, app)
│   ├── App.tsx              Error boundary + lazy router
│   └── main.tsx             React entry point
├── shared/                  Business logic used by BOTH web and mobile
│   ├── types/               transactions, preferences
│   ├── utils/               money, transaction-query, validation
│   └── business-logic/      settlement engine, budgets
├── mobile/                  Android + iOS app (Expo / React Native)
│   ├── app/                 Expo Router routes: (auth), (tabs), transactions, budgets,
│   │                        analytics, split, join/[token], notifications, settings
│   ├── components/          UI kit, charts, transaction form, auth shell
│   ├── hooks/               network status, notifications
│   ├── services/            Supabase, auth, finance, split, push, PDF, cache, providers;
│   │                        offline/ (SQLite store, queue, sync engine, backend)
│   ├── utils/               error text, dates
│   ├── assets/              icon, splash, adaptive icon
│   ├── constants/           Spendly dark theme
│   ├── types/               database types (includes device_push_tokens)
│   ├── app.json, eas.json, metro.config.js, tsconfig.json, .env.example
│   └── package.json
├── supabase/
│   ├── migrations/          15 numbered SQL migrations (apply in order)
│   ├── functions/send-push/ Edge Function for privacy-safe Expo push delivery
│   └── verify-production.sql Read-only production verification queries
├── index.html               App metadata (title, description, Open Graph)
├── vercel.json              Vercel build, SPA rewrite and security headers
├── .env.example             Web environment template (no real keys)
└── README.md
```

---

## Requirements

- Node.js 20.19+ (22 LTS or 24 recommended) and npm
- A Supabase project (free tier is enough)
- A Vercel account
- A GitHub repository (for Vercel Git deploys)

---

## 1. Local setup

```bash
npm ci
cp .env.example .env.local
```

Open `.env.local` and fill in the two values from your Supabase project:
**Supabase Dashboard → Project Settings → API** (or the **Connect** button).

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_PUBLISHABLE_KEY
```

Then start the dev server and check the connection:

```bash
npm run dev       # http://localhost:5173
npm run db:check  # tests URL + anon key against Supabase
```

> Only variables that start with `VITE_` reach the browser bundle.
> **Never** put the `service_role` key in any `VITE_` variable. The browser uses
> the anon (publishable) key only; Row Level Security protects every row.

---

## 2. Environment variables

| Name | Where to find it | Used by | Notes |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | Browser app | Public. Required. |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon / publishable key | Browser app | Public but safe **only** with RLS enabled. Required. |

Rules:

- **Local:** put both values in `.env.local`. This file is ignored by git.
- **Vercel:** add both values in **Project → Settings → Environment Variables**
  for **Production** (and **Preview**). Vite reads them at build time, so
  **redeploy after any change**.
- **Never commit real keys.** `.gitignore` ignores `.env` and `.env.*` (except
  `.env.example`). `.vercelignore` also keeps local env files out of uploads.
- **Never use the `service_role` key in the frontend.** The app refuses to start
  Supabase if it detects a service role key, and `npm run db:check` fails on it.
  Keep server secrets in Supabase Edge Functions or your own server only.

---

## 3. Supabase setup (backend)

### 3.1 Create the project

Create a Supabase project and wait until it is ready.

### 3.2 Apply the database migrations

The schema, functions, grants and Row Level Security policies live in
`supabase/migrations/`. Apply **all 15 files in numeric order**.

**Option A — Supabase SQL Editor (manual):**

1. Open **SQL Editor → New query**.
2. Paste and run each file in order:
   `20261221090001_…` through `20261221090015_device_push_tokens.sql`.
3. Each file is safe to run once. Do not skip migration 13 (security and
   validation), migration 14 (group notification delivery) or migration 15
   (device push tokens for mobile).

**Option B — Supabase CLI:**

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

> The migration timestamps are fixed names. If you already applied some files
> manually, check the SQL Editor history before you run `db push` to avoid
> duplicates.

### 3.3 Verify the production database

1. Run `supabase/verify-production.sql` in the SQL Editor. It is read-only.
2. Confirm:
   - every table in `public` shows RLS = `PASS`;
   - every table has at least one policy;
   - `anon` has **no** table privileges;
   - `authenticated` can select/update/delete `notifications` but **cannot
     insert**;
   - `notify_group_members`, `create_shared_expense`, `create_notification` and
     the group helper functions exist;
   - `notifications` appears in the `supabase_realtime` publication;
   - `device_push_tokens` has owner-only RLS and no `anon` grants.

### 3.4 Auth settings (Dashboard → Authentication → URL Configuration)

Set these for production:

| Setting | Value |
| --- | --- |
| Site URL | `https://YOUR_VERCEL_DOMAIN` |
| Redirect URLs | `https://YOUR_VERCEL_DOMAIN/**` |
| | `https://YOUR_VERCEL_DOMAIN/reset-password` |

Also:

- **Email provider:** enable it if you want email/password sign-up.
- **Email confirmation:** turn it on for production (or off for quick tests).
- **Google sign-in (optional):** enable Google in **Providers**, then add the
  Supabase callback URL shown in the dashboard
  (`https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`) to your Google Cloud
  OAuth client.
- **Password reset:** set the redirect URL to
  `https://YOUR_VERCEL_DOMAIN/reset-password` in the email template.

### 3.5 Realtime (bell updates)

Migration 14 adds `public.notifications` to the `supabase_realtime`
publication. If realtime is off, the app still works: the bell falls back to a
30-second poll. You can check it in **Database → Publications →
`supabase_realtime`**.

### 3.6 Row Level Security summary

All 16 tables in `public` have RLS enabled:

| Area | Rule |
| --- | --- |
| `profiles` | Owner read/write; group co-members can read basic profile |
| `categories` | Built-in categories readable by all signed-in users; custom rows only by owner |
| `transactions`, `daily_budgets`, `monthly_budgets`, `category_budgets` | Owner only |
| `user_preferences` | Owner only |
| `split_groups` | Members read; admins update; owner deletes |
| `group_members`, `group_invitations`, `shared_expenses`, `expense_participants`, `settlements`, `settlement_events` | Group members only; writes checked against role and membership |
| `notifications` | Owner can read, mark read and delete; **no client insert** — alerts come from `security definer` functions |
| `device_push_tokens` | Owner only: a user reads, adds, changes and deletes only their own device tokens; the `send-push` Edge Function reads them with the service role |

Settlement updates: the receiver confirms, rejects or disputes a `pending`
payment; the payer can only cancel; admins have a narrow override. See
migration 13.

---

## 4. Vercel deployment (frontend)

`vercel.json` already contains the build command, output folder, SPA rewrite
for React Router, cache headers for hashed assets, no-cache for `sw.js` and
`index.html`, and security headers (CSP, frame denial, referrer policy).

### 4.1 Push to GitHub (no secrets)

Before the first push, make sure only safe files are staged:

```bash
git status
git check-ignore -v .env.local   # must show it is ignored
```

`.env.local` must **not** appear in `git status` as a new file. Only
`.env.example` (empty values) belongs in the repo.

### 4.2 Import the repo in Vercel

1. Go to **vercel.com → Add New → Project** and import your GitHub repo.
2. Framework preset: **Vite** (detected automatically).
3. Build command: `npm run build`; output directory: `dist`; install command:
   `npm ci`. These come from `vercel.json`.
4. Open **Settings → Environment Variables** and add:
   - `VITE_SUPABASE_URL` = your project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon/publishable key

   Apply both to **Production** and **Preview**.
5. Click **Deploy**.
6. After deploy, open the site and confirm the domain in Supabase Auth settings
   (section 3.4). If you add a custom domain later, add it to Site URL and
   Redirect URLs too.

### 4.3 Deploy from the CLI (optional)

```bash
npm i -g vercel
vercel link
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel --prod
```

Vite inlines environment values during the build. After you change an
environment variable, run a new deployment.

### 4.4 What `vercel.json` sets

- SPA rewrite: all routes (`/app/...`, `/join/...`, `/login`) serve
  `index.html`, so a page refresh never returns 404.
- `/assets/*`: one-year immutable cache (file names contain a content hash).
- `/sw.js`: no-cache, so browsers pick up a new service worker at once.
- Security headers: `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, and a Content Security Policy that
  allows Supabase over HTTPS/WSS and local fonts/styles.

---

## 5. Security checklist before launch

- [ ] `.env.local` is not in git. Run `git status --ignored` and look for it
      under ignored files, never staged.
- [ ] No `service_role` key in the browser bundle or in any `VITE_` variable.
- [ ] Vercel environment variables hold only the public URL and anon key.
- [ ] All 15 migrations applied to the production Supabase project (including migration 15 for push tokens).
- [ ] `supabase/verify-production.sql` shows RLS on for every table and no
      `anon` table grants.
- [ ] Supabase Site URL and Redirect URLs point to the Vercel domain.
- [ ] Google OAuth redirect (if used) points to the Supabase callback URL.
- [ ] If a secret was ever committed, rotate it in Supabase at once and remove
      it from git history.
- [ ] Test with two accounts: one cannot read or change the other's personal
      rows, and a non-member cannot read a group's rows.

---

## 6. Error handling and UI states

- **Global error boundary** (`src/components/shared/error-boundary.tsx`): a
  render error shows a clear message with **Reload page** and **Go to home**
  instead of a blank screen.
- **Route loading**: pages are lazy-loaded; a branded loader shows while a
  page bundle loads.
- **Data loading and errors** (`FinanceGate`): every personal finance page
  shows a loading note, then an error card with **Try again** when Supabase
  fails.
- **Split pages**: loading, empty and error states for groups, members,
  expenses and settlements; actions show toast errors with the reason.
- **Friendly database errors** (`finance-service.ts`, `split-service.ts`):
  permission, session, duplicate and network errors map to short user messages
  instead of raw database text.
- **Auth**: session check failures clear the loading screen instead of
  hanging; auth errors are mapped to clear sentences.
- **Empty states** (`EmptyState`): dashboard, transactions (no data and no
  filter matches), budgets, analytics (no data and empty date range),
  notifications, groups and expenses.
- **Notifications page**: loading, empty state, error card with **Try again**,
  and toast errors on actions.

---

## 7. Build optimisation

- **Route-based code splitting**: every page is loaded on demand with
  `React.lazy`. The entry bundle stays small; charts and PDF tools load only on
  the pages that use them.
- **Vendor chunks** (`vite.config.ts`): React, Supabase, Recharts, PDF tools
  and icons are split into separate long-cached chunks.
- **Production output**: minified, no source maps, CSS split per route, ES2020
  target.
- **Assets**: hashed file names with immutable caching on Vercel, no-cache for
  `index.html` and `sw.js`.

Run `npm run build` and check `dist/assets` sizes. Local dev is not minified.

---

## 8. Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | TypeScript check only |
| `npm run lint` | Oxlint |
| `npm test` | Unit tests for settlement maths |
| `npm run db:check` | Test Supabase URL + anon key (auth, REST, schema) |
| `npm run db:test` | Run all migrations in an in-memory Postgres (PGlite) and test RLS, validation and notification rules |
| `npm run check` | typecheck + lint + unit tests + build |

For the production database check, run `supabase/verify-production.sql` in the
Supabase SQL Editor.

---

## 9. Post-deploy verification

1. `npm run check` passes locally.
2. `npm run db:check` passes against the production Supabase project.
3. Open the Vercel URL: landing page loads, `/login` works, and a hard refresh
   on `/app/transactions` does not return 404.
4. Sign up or sign in with a test account. Add a transaction and a budget.
   Reload the page: the data stays.
5. Create a group, add a shared expense, mark a settlement paid as the payer.
   The receiver confirms it. Only then does it count as completed.
6. Open Notifications: the bell updates, alerts respect preferences, and no
   "unexpected application error" message appears.
7. Generate the transactions PDF and the settlement PDF: each is one page.
8. Open the browser console on each main page: no errors.
9. Run `supabase/verify-production.sql`: RLS is on and `anon` has no grants.

---

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| "Supabase is not configured" | Env vars missing at build time | Add them in Vercel, redeploy. Locally check `.env.local` and restart the dev server |
| Auth redirect goes to `localhost` | Site URL / Redirect URLs wrong | Update them in Supabase Auth settings to the Vercel domain |
| Blank page after deploy | Env vars missing or stale cache | Check the build logs, confirm env vars, redeploy, hard-refresh |
| 404 on refresh in `/app/...` | SPA rewrite missing | Keep `vercel.json` in the repo root and redeploy |
| "Could not load your data" after sign-in | Migrations not applied yet | Apply migrations 01–14, then rerun `supabase/verify-production.sql` |
| Group alerts ignore the "Shared activity" switch | Migration 14 not applied | Run migration 14 (adds `notify_group_members`) |
| Bell does not update live | Realtime publication missing | Run migration 14 or add `notifications` in Database → Publications. Polling still works every 30s |
| Invite link opens a blank/404 page | SPA rewrite missing | Confirm `vercel.json` rewrite is deployed |
| Email/password sign-up fails | Email provider off or confirmation required | Check Authentication → Providers and email confirmation settings |
| Browser alerts blocked | Browser permission denied | Allow notifications for the site in browser settings |
| Mobile push notifications do not arrive | No EAS project, Expo Go, migration 15 missing, or webhook not set | Run `eas init`, use a development/production build, apply migration 15, deploy `send-push` and add the notifications webhook (section 11.6) |
| Invitation link opens the browser, not the app | App Links / Universal Links placeholders not replaced, or app not rebuilt | Fill the real domain, SHA-256 fingerprint and Team ID, then rebuild with EAS (section 11.5) |
| Mobile app cannot save while offline | App not rebuilt after the offline update, or SQLite failed to open | Rebuild the app. Check Profile → Sync & offline data for failed changes. Sign out and in again clears the local database |

---

## 11. Mobile apps (Android and iOS)

The repository holds three parts that share one backend:

| Part | Folder | Stack |
| --- | --- | --- |
| Web app | repo root (`src/`, `index.html`) | React 19, Vite, Tailwind, React Router |
| Mobile apps | `mobile/` | React Native, Expo SDK 58, Expo Router, TypeScript, React Native Paper |
| Shared logic | `shared/` | Pure TypeScript: settlement engine, budgets, money, transaction query/validation, types |

Both apps use the same Supabase project, tables, Auth users and Row Level Security
policies. Web files in `src/lib/` re-export the `shared/` modules, so settlement
and budget maths have one source.

### 11.1 What the mobile app does

The app is a native React Native (Expo) client. It is not a WebView wrapper.
All finance maths, validation, types and settlement logic come from `shared/`,
the same code the web and desktop apps use.

- **Auth:** email sign in/register, password reset, Google where configured. The session is kept in Expo SecureStore. Sign out ends the session and deletes the local SQLite data and caches.
- **Bottom tabs:** Home, Transactions, Budgets, Smart Split, Profile.
- **Dashboard:** total balance, income, expenses, daily and monthly budget remaining, recent transactions, analytics, budget utilization, pull-to-refresh.
- **Transactions:** list, search, filters, add income/expense, edit, delete with numeric keyboard.
- **Budgets:** daily, monthly and category limits with progress bars, warnings and monthly history.
- **Analytics:** period filter, daily bars, category breakdown, budget use, savings insights.
- **Smart Split:** create groups, add shared expenses (equal, exact, percentage, shares), view balances and suggested payments, mark paid, receiver confirm/reject/dispute, cancel, settlement history, PDF preview/share. Shared expenses still need a connection; group data is cached for offline reading.
- **Invitations:** email invite, link invite (share on WhatsApp and other apps), deep link `/join/<token>` with a login redirect.
- **Notifications:** in-app list (read/all/delete), push token registration, alert switches, generic lock-screen text. Budget warnings are sent only when the device is online.
- **PDF reports:** the personal monthly report is built from the local SQLite records, so it works offline and uses the same categories and currency. The group settlement report uses fresh Supabase data and falls back to the last cached group copy. Preview uses expo-print; share uses expo-sharing.

#### Offline store and sync

The mobile app keeps personal finance records in a private SQLite database
(`spendly.db` in the app's sandbox folder), not in a WebView or a web cache.

| File | Purpose |
| --- | --- |
| `services/offline/db.ts` | SQLite schema and migrations (`PRAGMA user_version`), local reads/writes, server snapshot merge, queue store, sign-out cleanup |
| `services/offline/queue.ts` | Change queue; repeated edits merge into one item per record |
| `services/offline/sync-engine.ts` | Sends queued changes in order; duplicate and conflict rules |
| `services/offline/backend.ts` | Supabase calls used by the sync engine (anon key + user session only) |
| `services/offline/status.ts` | Sync status labels and priority |
| `app/sync.tsx` | Sync centre: pending, failed and conflicting changes |

What works offline (after one online visit while signed in):

- Open the app and see the saved dashboard, transactions, budgets, categories and settings.
- Add, edit and delete transactions, and change daily, monthly and category budgets and settings (currency, alert switches). Every change is written to SQLite first, so saving never waits for the network.
- Each changed record gets one queue item. Repeated edits to the same record replace the older queued change. An edit to a transaction that was created offline merges into its pending create; deleting an unsynced transaction removes the queued create.

What happens when the connection returns:

- NetInfo triggers a sync on reconnect. Sync also runs at sign-in, when the app returns to the foreground, after each online change, and from **Sync now**.
- New transactions use a UUID made on the device with expo-crypto. The Supabase insert is an upsert with `ignoreDuplicates` on the primary key, so a retry after a lost reply cannot create a second row.
- Edits and deletes send the `updated_at` value they were based on. If the server row changed in the meantime, the change becomes a conflict and the server row is left untouched. The **Sync & offline data** screen shows both copies and lets the user pick **Keep mine** or **Use server copy**. If the server row was deleted, **Keep mine** saves the local copy as a new row with the same id.
- Failed changes stay in the queue with the error text. The user can **Try again** or **Discard**. A network failure stops the run and the rest is tried on the next sync.
- A fresh Supabase copy is merged into SQLite after a sync. Rows with a queued change are never overwritten; other rows are replaced, so deletions from another device also appear here.

The top of the main personal finance screens shows the sync status: **Online**, **Offline**,
**Syncing**, **Changes pending** or **Sync failed**. Each transaction row that is
not yet synced shows a small badge (Waiting to sync, Sync failed or Sync
conflict). Tap the status bar to open **Sync & offline data**; it shows the last
sync time, the queue, conflicts and failed changes.

The SQLite database is in the app's private storage folder. Only the Supabase
anon key is in the app; Row Level Security still limits each user to their own
rows. Explicit sign out deletes the local database rows and caches. The SQLite
file itself is not encrypted beyond the operating system's app sandbox.

### 11.2 Local setup

```bash
cd mobile
npm install
cp .env.example .env.local
```

Fill `mobile/.env.local`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_PUBLISHABLE_KEY
EXPO_PUBLIC_WEB_URL=https://YOUR_VERCEL_DOMAIN
```

Then:

```bash
npx expo start -c        # Expo Go or a development build
npm run typecheck        # tsc --noEmit
npm test                 # offline queue and sync engine tests
npx expo export --platform android   # bundle check
npx expo export --platform ios       # bundle check
```

Push, App Links and Universal Links need a development or production build, not
Expo Go.

### 11.3 Apply migration 15

Run `supabase/migrations/20261221090015_device_push_tokens.sql` in the SQL
Editor (or `npx supabase db push`). It adds `device_push_tokens` with owner-only
RLS and revokes `anon`.

### 11.4 Production builds with EAS

`mobile/eas.json` has four profiles:

| Profile | Android output | Use |
| --- | --- | --- |
| `development` | APK (development client) | Local development with native modules and push |
| `preview` | APK (internal distribution) | Quick test builds on Android phones |
| `production-apk` | **APK** (signed release, direct download) | Website download and direct install; no Play Store |
| `production` | **AAB** (app bundle) | Google Play release; iOS build for TestFlight and the App Store |

One-time setup:

1. Install and sign in to EAS: `npm i -g eas-cli`, then `eas login`. You need an Expo account.
2. In `mobile/`: `eas init`. This writes the real `extra.eas.projectId` into `app.json` and links the project to your Expo account. Push notifications also need this project id.
3. Replace every `spendly.example.com` in `mobile/app.json` with your real web domain (`ios.associatedDomains`, `android.intentFilters` host, `extra.webUrl`). See section 11.5 for the App Links files.
4. Set the build environment variables in **Expo → your project → Environment variables** (or with the EAS CLI) for the `preview` and `production` environments:

   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_PUBLISHABLE_KEY
   EXPO_PUBLIC_WEB_URL=https://YOUR_VERCEL_DOMAIN
   ```

   CLI example (repeat for `preview` and `production`):

   ```bash
   eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://YOUR_PROJECT_REF.supabase.co" --environment preview --environment production --visibility plaintext
   eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "YOUR_ANON_PUBLISHABLE_KEY" --environment preview --environment production --visibility plaintext
   eas env:create --name EXPO_PUBLIC_WEB_URL --value "https://YOUR_VERCEL_DOMAIN" --environment preview --environment production --visibility plaintext
   ```

   `mobile/eas.json` no longer holds placeholder env values, so cloud builds use these EAS variables. For local builds, put the same values in `mobile/.env.local`. Never put the `service_role` key in the app.

#### 11.4.1 Android release APK (website download)

EAS cloud build (needs an Expo login and `eas init`):

```bash
cd mobile
eas login
eas init
eas build --platform android --profile production-apk
# same as: npm run build:android:apk
```

- The `production-apk` profile builds a signed **APK** with internal distribution, so no Play Store account is needed.
- When the build finishes, the CLI prints a build page link and a QR code. Open the link and click **Download** to get the `.apk` file. You can also list builds with `eas build:list --platform android --limit 1` and open the link.
- Install the APK on an Android phone (allow install from this source when the phone asks), or run `eas build:run --platform android --profile production-apk` on a connected device.
- For the preview profile, use `npm run build:android:preview`.

#### 11.4.1.1 Local release APK (Windows, no Expo account)

The release APK can also be built on this computer with Gradle. This is how the
current `public/downloads/Spendly-1.0.0.apk` was built.

You need:

- JDK 21 (`JAVA_HOME`)
- Android SDK with `platform-tools`, `platforms;android-37.0` and `build-tools;37.0.0` (`ANDROID_HOME`)
- The release key at `mobile/credentials/spendly-release.keystore` and its passwords in `mobile/credentials/keystore.properties`. **Back up this folder.** Future updates must use the same key, or Android will not install the update over the old app. Both files are gitignored.
- A short path for `node_modules`. On Windows, CMake fails in `react-native-worklets` when the build path is too long. Example: move `mobile/node_modules` to `C:\s\node_modules` and make a junction at `mobile/node_modules` that points there. Move the real folder back after the build.

Steps:

```bash
cd mobile
npx expo prebuild --platform android --no-install
# Add the release signing config (read mobile/credentials/keystore.properties)
# to android/app/build.gradle, then from mobile/android:
JAVA_HOME=/path/to/jdk21 ANDROID_HOME=/path/to/android-sdk ./gradlew assembleRelease
```

The APK is written to `mobile/android/app/build/outputs/apk/release/app-release.apk`.
Copy the `android/` signing changes back if you run `expo prebuild --clean`.

#### 11.4.1.2 Publish the APK to the website

The website serves the APK from `public/downloads/Spendly-<version>.apk`.
The landing navigation, the app top bar and the landing section `#android`
all link to it. They show the version, file size and install steps.

```bash
# Copies the APK, writes the size and SHA-256, updates src/lib/pwa/android-release.ts
npm run android:publish -- path/to/app-release.apk
npm run build
```

- `public/downloads/android-release.json` holds the same version, size and SHA-256 for checks.
- The download button is `src/components/layout/android-download-button.tsx`. The install steps are in `src/components/landing/android-download-section.tsx`.
- `vercel.json` sends `.apk` files with the Android package content type and `Content-Disposition: attachment`. Deploy the site again after publishing a new APK.

#### 11.4.2 Android AAB (Google Play)

```bash
cd mobile
eas build --platform android --profile production
# same as: npm run build:android:play
```

- The `production` profile builds an **AAB** and increases the version code automatically (`autoIncrement`).
- Download the `.aab` from the build page with **Download**.
- Submit it with `eas submit --platform android --profile production` (EAS asks for a Google Play service account JSON; see the EAS docs) or upload the AAB by hand in **Google Play Console → your app → Testing / Production → Create release**.
- The package name is `com.spendly.app`. Create the app in Play Console with that package name first.

#### 11.4.3 iOS (TestFlight and App Store)

```bash
cd mobile
eas build --platform ios --profile production
# same as: npm run build:ios
```

- This needs an active Apple Developer Program membership. EAS creates the distribution certificate and provisioning profile for `com.spendly.app` when you sign in with your Apple ID.
- Download the `.ipa` from the build page with **Download**, or upload it straight to App Store Connect:

  ```bash
  eas submit --platform ios --profile production
  ```

- In **App Store Connect**, create the app with bundle id `com.spendly.app`, then the build appears under **TestFlight** after processing. Add it to internal or external testing, or submit it for review.
- You can also upload the downloaded `.ipa` with the **Transporter** app.

Identifiers: `com.spendly.app` (Android package and iOS bundle), scheme `spendly`, version `1.0.0`. `appVersionSource` is `remote`, so EAS keeps the version and build number on its side for production builds.

### 11.5 App Links and Universal Links

The web route `/join/:token` already exists (`src/routes/public/join-page.tsx`).
On mobile the same URL opens the app route `app/join/[token].tsx`; a signed-out
user signs in and returns to the invitation. The token is validated by Supabase
RPC `get_invitation_details` and accepted by `accept_group_invitation`.

Before release, replace the placeholders in `public/.well-known/`:

- `assetlinks.json`: `sha256_cert_fingerprints` → your release SHA-256 from `eas credentials`. If you ship through Google Play, also add the Play App Signing fingerprint.
- `apple-app-site-association`: `REPLACE_WITH_APPLE_TEAM_ID` → your Apple Team ID.

`vercel.json` serves `/.well-known/*` as `application/json`. iOS also needs the
Associated Domains capability (declared in `app.json`; EAS applies it during the
build). Rebuild after these changes.

### 11.6 Push notifications

1. Deploy the Edge Function: `npx supabase functions deploy send-push`.
2. Set the shared secret: `npx supabase secrets set PUSH_WEBHOOK_SECRET=some-long-random-string`.
3. In Supabase Dashboard → Database → Webhooks, add a webhook on `public.notifications`, event `INSERT`, type Supabase Edge Function, function `send-push`, and add header `x-webhook-secret: <same string>`.
4. In the app: Profile → Settings → Enable push notifications. The Expo token is saved in `device_push_tokens`; turning push off sets `enabled = false`.
5. Push text is generic: no amounts, names, transaction titles or notes leave the server. Tapping a push opens the related group or the notification list.

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to Edge Functions by
Supabase. The service role key never goes into the app.

### 11.7 Shared logic map

| `shared/` module | Used by web | Used by mobile |
| --- | --- | --- |
| `business-logic/settlement.ts` | Split, settle pages, PDF | Group dashboard, settle up, add expense, PDF |
| `business-logic/budget.ts` | Dashboard, budgets, analytics | Dashboard, budgets, analytics, PDF |
| `utils/money.ts` | All money display | All money display, forms, PDFs |
| `utils/transaction-query.ts` | Transactions page | Transactions tab |
| `utils/validation.ts` | Transaction form | Mobile transaction form |
| `types/transactions.ts`, `types/preferences.ts` | Everywhere | Everywhere |

### 11.8 Test status

Verified in this workspace (no Android emulator, iOS simulator, physical device,
Expo account, Apple Developer account or Google Play account was available):

- `cd mobile && npx tsc --noEmit` passes (TypeScript strict).
- `cd mobile && npm test` passes 12/12: offline queue, reconnect sync, duplicate prevention after a lost reply, edit merging into an unsynced create, delete cancelling an unsynced create, conflict keeps the server row untouched, conflict with a deleted server row saved again, delete conflict, failed change retry, network error stops the run, budget merge, settings merge, and the five status labels.
- `npx expo export --platform android` and `npx expo export --platform ios` both bundle without errors (includes expo-sqlite, expo-crypto and the new sync screen).
- Web: root `npm run typecheck` and `npm test` (34/34) pass after the mobile changes. No web or desktop source file was changed for this mobile work.
- Earlier verification still applies: `npm run db:test` runs all 15 migrations in PGlite (112 passed, 0 failed).

Not verified here — test before release:

- Android emulator and physical Android device; iOS simulator and physical iPhone.
- SQLite database creation and migration on a device, data surviving an app restart, and the offline flows end to end: add/edit/delete offline, reconnect auto-sync, conflict screen choices, budget and setting changes offline.
- EAS cloud builds: the APK, AAB and iOS build were not generated here because there is no Expo login or Apple/Google credentials. The configuration and commands in section 11.4 are ready.
- Sign-in and sync against the real Supabase project with test accounts on two devices, including conflict and cross-platform checks (mobile ↔ web/desktop).
- Auth flows on device, Google sign-in, SecureStore session restore after restart.
- Push token registration and real push delivery through the webhook.
- App Links and Universal Links from the real domain and from WhatsApp.
- PDF look and share sheet on device; the personal PDF works offline from SQLite and the group PDF falls back to the cached group copy.
- The SQLite file is inside the app sandbox but is not separately encrypted.

---

## 12. PWA (installable web app)

The web app at the repo root is also an installable Progressive Web App.
It keeps the same screens, database, auth and features.

### 12.1 Install

- **Windows, macOS, Linux:** open Spendly in Chrome or Edge, then use the
  install icon in the address bar (or the browser menu → Install Spendly).
- **Android:** open Spendly in Chrome, then menu → Add to Home screen → Install.
- The installed app opens in standalone mode (no browser bars).
- The **Download App** menu in the app top bar and the landing header opens
  the install action, shows "Already Installed" when installed, and lists
  desktop and mobile apps. The current device is highlighted. Native apps
  show "Coming soon" until a real https URL is added in
  `src/lib/pwa/downloads.ts`. Inside the Tauri desktop app the menu shows
  "Spendly Desktop" and marks the current desktop platform as "Installed".
- Manifest: `public/site.webmanifest` — name `Spendly`, short name `Spendly`,
  `display: standalone`, `start_url: /app`, theme and background `#090909`.
- Icons: `public/icons/` — 192 and 512 PNG, maskable 192 and 512,
  `apple-touch-icon.png` 180. The SVG favicon is kept.

### 12.2 Service worker

- Source: `src/pwa/service-worker.js`. The Vite plugin in `vite.config.ts`
  builds `dist/sw.js` and writes the hashed bundle files into its precache list.
- Registered in `src/main.tsx` only in production builds.
- It caches the **app shell only** (HTML, JS, CSS, fonts, icons, manifest).
  Financial data is never put in Cache Storage; requests to Supabase and other
  origins go straight to the network.
- Page loads use network first and fall back to the cached shell when offline.
  The old `public/sw.js` notification-only worker was replaced by this file;
  the `notificationclick` handler is kept.

### 12.3 Offline data and sync

All offline code is in `src/lib/offline/`:

| File | Purpose |
| --- | --- |
| `idb.ts` | IndexedDB `spendly-offline` with stores `snapshots`, `queue`, `split` |
| `snapshot.ts` | One cached snapshot per user: transactions, budgets, categories, preferences |
| `queue.ts` | Change queue; repeated edits merge into one item per record |
| `sync-engine.ts` | Sends queued changes; conflict and network rules; testable without a browser |
| `backend.ts` | Supabase calls used by the sync engine |
| `idb-queue-store.ts` | IndexedDB queue store for the app |
| `split-cache.ts` | Cached Smart Split groups, members and expenses |
| `status.ts` | Sync status labels and priority |
| `use-online-status.ts` | Online/offline hook |
| `offline-sync.test.ts` | Unit tests for queue, sync, conflicts, duplicates and statuses |

What works offline (after one online visit while signed in):

- Open the installed app and see the saved dashboard, transactions, budgets
  and categories.
- Add income and expenses, edit and delete transactions that are on the device.
- Change daily, monthly and category budgets.
- Open cached Smart Split groups and add a shared expense for a cached group.
  It shows a "Waiting to sync" badge until Supabase confirms it.
- View previously loaded Smart Split groups and group expenses.

Behaviour when online again:

- The `online` event starts a sync. Pending changes are sent in order.
- New transactions use a UUID made on the device. The insert uses upsert with
  duplicate ignore, so a retry after a lost reply cannot make a second row.
  Shared expenses and their participants use the same client-id rule.
- Edited or deleted transactions send their `updated_at` base. If the server
  row changed in the meantime, the change is marked as a conflict and the
  server row is left untouched. The sync dialog shows both copies and lets the
  user pick "Keep mine" or "Use server copy".
- Failed changes stay in the queue with the error text. The user can retry or
  discard them. A network failure stops the run and the rest is tried later.
- The top bar shows the sync status: Online, Offline, Syncing,
  Changes pending or Sync failed. Click it to see queued items and conflicts.
- A transaction toast only says it is saved on the device when it is still
  pending or failed. Synced wording is used only after Supabase confirms it.

### 12.4 Offline security

- Only the Supabase anon key is in the browser bundle. No service-role key.
- Spendly stores no passwords. The session is managed by `supabase-js`.
- Cached data is keyed by user id and only shown inside `ProtectedRoute`,
  so a signed-in session is required. Without a session the app opens the
  sign-in screen, even offline.
- Explicit sign out deletes the IndexedDB database (`clearOfflineData` in
  `auth-provider.tsx`): snapshots, queue and cached groups are removed. The
  app shell cache stays so the app can still open to sign-in offline.

### 12.5 Test status

Verified in this workspace:

- `npm run typecheck`, `npm run lint` (0 errors) and `npm run build` pass.
- `npm test` passes 27/27: 12 new offline tests (offline queue, reconnect sync,
  duplicate prevention, conflict handling, delete conflicts, failed sync
  retry, network stop, budget merge, shared expense idempotency, status
  labels) plus 15 existing settlement tests.
- `npm run db:test` is unchanged (no migration was added for the PWA).
- Headless Chrome against `vite preview` of the production build:
  - service worker registered and controls the page; cache holds 72 shell
    files (HTML, JS, icons, manifest);
  - manifest parsed with no errors: name and short name `Spendly`, standalone,
    `start_url /app`, 192/512 any and maskable icons, theme/background `#090909`;
  - `Page.getInstallabilityErrors` returned `[]`;
  - offline navigation to `/app/transactions`, reload and navigation to
    `/app/budgets` all opened the cached app shell and reached the sign-in
    screen.

Not verified here — test before release:

- The actual install prompt and installed window on Windows, macOS and Linux.
- Install on an Android device or emulator.
- Offline data flows with a real signed-in Supabase account: dashboard and
  history from IndexedDB, adding/editing/deleting offline, reconnect auto-sync,
  conflict dialog, shared expense sync. Unit tests cover the sync engine, but
  the full browser flow against the live project was not run (no test account
  was used).
- Behaviour on iOS Safari (not requested, not tested).

---

## 13. Desktop app (Tauri)

The same React + Vite frontend also runs as a native desktop program with
Tauri 2. The website is not replaced: both use the same `src/` frontend and
the same Supabase project. The desktop app loads its files from disk, so it
opens without a browser and without the internet.

- Product name: **Spendly**
- Version: **1.0.0**
- Identifier: `com.spendly.desktop` (stable; keep it the same in all releases)
- Window: 1280 × 820, minimum 960 × 640, dark background `#090909`
- Icons: `src-tauri/icons/` generated from the Spendly brand mark
  (`mobile/assets/images/icon.png`) with `npx tauri icon`

### 13.1 Files

| File | Purpose |
| --- | --- |
| `src-tauri/tauri.conf.json` | Window, security policy, bundle and installer metadata |
| `src-tauri/Cargo.toml`, `src-tauri/src/` | Rust shell (`spendly_lib::run`) |
| `src-tauri/capabilities/default.json` | Tauri 2 permissions for the main window |
| `src-tauri/icons/` | App icons: `.ico` (Windows), `.icns` (macOS), PNG sizes |
| `src/lib/pwa/runtime.ts` | `isTauriRuntime()` check used by the frontend |

### 13.2 Build

Requirements:

- Node 20.19 or newer and npm
- Rust stable and Cargo
- Windows: Microsoft C++ Build Tools, Windows SDK and the WebView2 runtime
  (WebView2 is already present on Windows 11 and most Windows 10 machines)
- macOS (future): Xcode Command Line Tools
- Linux (future): `libwebkit2gtk-4.1-dev`, `build-essential`, `libssl-dev`,
  `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`

Commands from the repo root:

```bash
npm install
npm run desktop:dev      # Tauri window with Vite hot reload
npm run desktop:build    # release build + installers for this operating system
```

`npm run desktop:build` first runs `npm run build` (the normal web build) and
bundles `dist/` into the app. Tauri downloads its own NSIS and WiX tools on
the first Windows build.

Windows output (64-bit):

- NSIS installer: `src-tauri/target/release/bundle/nsis/Spendly_1.0.0_x64-setup.exe`
- MSI installer: `src-tauri/target/release/bundle/msi/Spendly_1.0.0_x64_en-US.msi`
- App binary: `src-tauri/target/release/spendly.exe`

The installers use per-user install mode (no administrator prompt) and
include the WebView2 bootstrapper, so setup still works when WebView2 is
missing and the PC is offline.

#### GNU toolchain on Windows (no MSVC)

Tauri recommends MSVC. If Visual Studio Build Tools are not installed, the
build also works with the Rust GNU toolchain (`stable-x86_64-pc-windows-gnu`)
and a GCC-based MinGW-w64 toolchain (for example WinLibs UCRT) on `PATH`
ahead of any 32-bit MinGW. `src-tauri/.cargo/config.toml` holds the one GNU
linker flag this needs and does not affect MSVC builds.

### 13.3 Offline data and authentication

The desktop app runs the same offline layer as the web app
(`src/lib/offline/`), so no offline code is duplicated:

- **Local data:** IndexedDB database `spendly-offline` inside the app's
  WebView2 profile. On Windows this is under the app data folder
  `com.spendly.desktop` in `%LOCALAPPDATA%`.
- **Offline writes:** adding, editing and deleting transactions and budgets
  works offline and goes into the sync queue. When the connection returns,
  the queue syncs automatically with Supabase (see section 12.3).
- **App files:** the frontend, fonts and icons are inside the app binary, so
  the window opens offline without a service worker. `src/main.tsx` skips
  service worker registration and the browser install prompt when
  `isTauriRuntime()` is true.
- **Auth:** the Supabase session is kept by `supabase-js` in the WebView2
  profile, so sign-in survives app restarts. Email/password sign-in, sign-up,
  password reset and row-level security are unchanged. Google OAuth is not
  configured for the `http://tauri.localhost` desktop origin; use email and
  password in the desktop app until an OAuth callback is set up.
- **Sign out:** removes the local offline data with `clearOfflineData`, the
  same as the web app.

### 13.4 Updates without data loss

- The identifier `com.spendly.desktop` is fixed, and the WebView2 data folder
  is keyed by it. A new installer updates the program files and leaves the
  IndexedDB data in place.
- Keep the database name and version stable (`spendly-offline`, version 1 in
  `src/lib/offline/idb.ts`). Future schema changes must only add stores or
  indexes inside `onupgradeneeded` and must never delete existing records.
- Install the new version over the old one (in-place update). The tested
  uninstaller removed the program files, shortcut and registry entry but kept
  `%LOCALAPPDATA%\com.spendly.desktop\EBWebView`, so local data survives both
  an update and a reinstall.
- Release steps: bump the version in `src-tauri/tauri.conf.json` and
  `src-tauri/Cargo.toml` (keep them equal), then run
  `npm run desktop:build`. The installer filename includes the new version.
- Signed automatic updates are not enabled yet. They need a Tauri updater
  signing key and a public update endpoint; add them before publishing an
  auto-update channel.

### 13.5 Future macOS and Linux builds

- `bundle.targets` is `all`, so Tauri builds the right formats on each
  system: NSIS + MSI on Windows, DMG + `.app` on macOS, `.deb` + AppImage on
  Linux.
- macOS icons (`icon.icns`) are already in `src-tauri/icons/`.
- Build macOS and Linux installers on those systems (or in CI). Tauri does not
  cross-compile signed desktop bundles reliably.
- `.github/workflows/desktop-build.yml` builds all three systems on a tag or
  manual run and uploads the installers as artifacts. macOS signing and
  notarization secrets are optional and only needed for public release.
- Code signing for Windows (Authenticode certificate) is not set up yet. The
  installer works unsigned but shows a SmartScreen warning until it is signed.

### 13.6 Test status

Verified in this workspace:

- `npm run typecheck`, `npm run lint` (0 errors) and `npm test` (34/34) pass.
- `npm run desktop:build` builds `spendly.exe` (21 MB), the NSIS setup
  (6.22 MB) and the MSI (8.25 MB). Both installers contain `WebView2Loader.dll`.
- The built app starts by itself and loads `http://tauri.localhost/` with no
  web server or browser. The landing page, sign-in page (`/login`) and the
  `/app` → `/login` guard work. All resources come from `tauri.localhost`.
- The Download App menu inside the app shows "Spendly Desktop" and marks
  Windows as "Installed". No web install prompt and no service worker run.
- With the network set to offline, a full reload still opens the app.
- IndexedDB works in the WebView2 profile: a test record and a test queue item
  survived a full app restart, then were removed.
- Silent NSIS install created `%LOCALAPPDATA%\Spendly` (`spendly.exe`,
  `WebView2Loader.dll`, `uninstall.exe`), a Start Menu shortcut and an
  uninstall entry with name Spendly, version 1.0.0 and publisher Spendly.
  The installed app launched and loaded the app. Silent uninstall removed the
  program, shortcut and registry entry; the data folder stayed.

Not verified here — test before release:

- Sign-in, offline transaction creation and sync against the real Supabase
  project inside the desktop app (no test account was used; the offline and
  sync code is the same code tested in the web app and unit tests).
- Google OAuth and other redirect-based auth flows in the desktop app.
- Installing from the MSI file (the NSIS setup was tested).
- macOS and Linux builds (the configuration, icons and CI workflow are ready).
- Code signing: the installers are unsigned and will show a SmartScreen
  warning on other computers until a certificate is added.

---

## License

Private project. All rights reserved.
