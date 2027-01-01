# Investor Mindset

A calm, offline-first **personal investment journal and wealth-building companion** for Android.
Record what you own, why you bought it, how you felt, and what you learned. Then review your decisions with honesty.

> Investor Mindset is a personal journal and education tool. It is **not** a broker, trading app,
> signal service or financial adviser. It never connects to markets, never gives buy/sell advice,
> and every value it shows is based on prices **you** typed in.

![Home](screenshots/10-home.png)

---

## Features

| Area | What it does |
|---|---|
| **Home** | Greeting, total estimated value, invested capital, unrealized and realized P/L, dividends and interest, asset count, allocation bar, goals, recent activity, a daily mindset reminder ("My Investment Journey") and a welcoming empty state. A one-tap eye button hides every amount. |
| **Portfolio** | 10 categories (Stocks, Cryptocurrency, Mutual Funds, Gold, ETFs, Bonds, Silver, Real Estate, Cash, Other). Manual price updates with a "last updated" age label, average cost, partial sales and multiple currencies. |
| **Transactions** | Buy, sell, deposit, withdrawal, dividend, interest, fee and adjustment. Search, filters by asset, type and date range, and monthly summaries. The ledger is replayed on every save, so a sale or withdrawal that would make a quantity negative on any date is refused. Double taps never create duplicates. |
| **Investor Journal** | 8 categories (Investment Thesis, Market Observation, Financial Lesson, Investment Decision, Mistake and Reflection, Personal Strategy, Economic Observation, Long-Term Goals) with guided prompts, tags, asset link, favorites, search and date filter. |
| **Investment Decisions** | Buy, sell, hold or watch decisions with thesis, confidence 1–5, review date, guided review questions, and 5 statuses (Pending, Executed, Under Review, Completed, Cancelled). |
| **Learn** | 14 built-in Investor Mindset lessons across 10 themes, stored locally. You can mark lessons complete and favorite them. |
| **Knowledge Library** | 14 default topics plus your own notes. Built-in entries can be edited. |
| **Financial Goals** | Target amount and date, 8 goal types, progress updates with history. |
| **Insights** | Performance (realized vs unrealized, income, fees, net result, simple return, value-over-time charts), Allocation (donut, estimated value vs invested capital toggle, per asset contribution) and Snapshots (automatic daily and manual). |
| **Daily reflection** | One short check-in a day, with guided questions. |
| **My Investor Principles** | Your own rules, with suggestions, reordering and active/paused states. |
| **Extras** | Watchlist (ideas, not signals), passive income records, a reading list, and milestones. |
| **Data** | JSON backup export and import (validated, with an overwrite warning and a merge option), transactions CSV, journal export (Markdown), portfolio summary CSV, and erase all. |
| **Settings** | Name, base currency, manual exchange rates, number style (1.234,56 or 1,234.56), light/dark/system theme, text size, reduced motion, privacy, and "How calculations work". |

Onboarding is 3 skippable screens. The last screen shows the disclaimer.

## How the numbers are calculated

All money and quantity values are stored as **decimal strings** and calculated with `big.js` (20 decimal places, half-up rounding).
Floating-point numbers are only used to draw charts.

The app uses the **average-cost** method. Transactions are replayed in date order (ties broken by creation time):

- **Buy / deposit** adds quantity and cost (`quantity × price + fee`). That cost counts as contributed capital.
- **Sell** removes cost in proportion to the quantity sold. Realized P/L = `quantity × price − fee − cost removed`.
- **Withdrawal** removes quantity at cost with no P/L. Its fee is counted as an expense.
- **Dividend / interest** is income. A fee on it is an expense.
- **Fee** is an expense.
- **Adjustment** changes quantity (+/−) without changing cost. If quantity reaches zero, the remaining cost is written off as a realized loss.

Then:

- Unrealized P/L = `quantity × current price − remaining cost`.
- Net result = unrealized + realized + income − expenses.
- Simple return = net result ÷ contributed capital.

The app intentionally does **not** show time-weighted or money-weighted returns, because a manual journal cannot provide the data they need.

**Currencies.** Each asset keeps its own currency. Nothing is converted automatically. You can type an optional manual rate (1 USD = x IDR) in Settings → Exchange rates. Totals are then converted to your base currency and labelled as estimates. Without a rate, each currency is shown separately and the screen says which currencies were left out.

## Data, privacy and security

- **No backend, no accounts, no API calls, no analytics, no ads, no live prices.** The Android build removes the `INTERNET` permission.
- Data lives in **IndexedDB** (`investor-mindset`, version 2, 15 stores plus meta, with a migrations array). If IndexedDB is unavailable, it falls back to `localStorage` (`im:data`). Preferences are in `localStorage` (`im:prefs`).
- `android:allowBackup="false"` and data extraction rules exclude all app data from cloud backup and device transfer. Use the in-app JSON backup instead.
- Imported backups are size-limited, checked for the app id and version, cleaned field by field, and checked for relationships and ledger consistency before anything is written.
- CSV exports are protected against spreadsheet formula injection.

## Accessibility

Tabular numbers, P/L shown with an arrow and a sign (never color alone), screen-reader labels on amounts, a table view for every chart, 44 px touch targets, adjustable text size, reduced motion and a dark theme with its own palette.
Chart category colors come from a palette validated for colorblind separation.

## Tech stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · React Router 8 (HashRouter) · lucide-react · big.js · Inter + Source Serif 4 (bundled, no font CDN) · Capacitor 8 (App, Filesystem, Share, Keyboard, Splash Screen, SystemBars) · Vitest + happy-dom + fake-indexeddb · oxlint · Playwright (smoke test).

## Requirements

- Node.js 22+ and npm
- For Android: Android Studio (latest), Android SDK 36, JDK 21. App `minSdk` is 24 (Android 7.0).

## Commands

```bash
npm install            # install dependencies
npm run dev            # run in the browser at http://localhost:5173
npm test               # unit tests (Vitest)
npm run lint           # oxlint
npm run build          # type-check + production build into dist/
npm run android:sync   # build + copy web assets into the Android project
npm run android:open   # open the Android project in Android Studio
```

### Build an APK / AAB

```bash
npm run android:sync
cd android
./gradlew assembleDebug        # → app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease        # → app/build/outputs/bundle/release/app-release.aab (Play Store)
./gradlew assembleRelease      # → app/build/outputs/apk/release/app-release-unsigned.apk
```

On Windows use `gradlew.bat`.

**Signing for Google Play.** Create a keystore once:

```bash
keytool -genkey -v -keystore investor-mindset.jks -keyalg RSA -keysize 2048 -validity 10000 -alias investor-mindset
```

Then either use **Build → Generate Signed Bundle / APK** in Android Studio, or add a `signingConfigs` block to `android/app/build.gradle` that reads the passwords from `~/.gradle/gradle.properties`. Never commit the keystore or its passwords.

App id: `com.investormindset.app`. Version: `1.0.0` (versionCode 1). Raise both in `android/app/build.gradle` for every Play Store upload.

### Icons and splash

The sources are the PNGs in `resources/` (the previous SVGs are kept in `resources/old/`). The full-screen opening artwork is `public/splash.webp`, shown by `index.html` and faded out by `src/splash.ts` (Android 12+ only allows an icon in the system splash). To regenerate:

```bash
npx @capacitor/assets generate --android      # writes all Android densities
```

`screenshots/store-icon-1024.png` is the 1024 × 1024 store icon.

## Tests

- **Unit tests** (`npm test`, 30 tests): decimal parsing and formatting in both number styles, the average-cost ledger (partial sells, fees, withdrawals, adjustments, write-offs, negative quantity rejection), currency conversion and exclusions, allocation rounding, monthly summaries, goal progress, CSV safety, IndexedDB storage, migrations, backup round-trip, import validation and merge.
- **End-to-end smoke test** (`scripts/smoke-test.mjs`, 70 checks): drives the production build in headless Chromium with a fixed clock. It covers onboarding, assets, buys and sells, prices, rates, transactions, journal, decisions, goals, lessons, knowledge, reflection, extras, insights, snapshots, backup export and import, dark mode, no console errors and **no network requests**.

```bash
npm run build && npx vite preview --port 4173 &
CHROME_PATH=/path/to/chrome node scripts/smoke-test.mjs ./screenshots
```

## Project structure

```
src/
  types/models.ts          data models
  utils/                   decimal.ts, portfolio.ts (ledger replay), date, goals, csv
  database/                db.ts (IndexedDB + migrations), prefs, validate, backup
  services/                store (app state + saves), exporters, share, back button, toast
  components/              ui, finance (Money/PnL/DecimalField), charts, Logo
  constants/               labels and prompts, lessons, knowledge library
  features/                one folder per area (dashboard, portfolio, assets, transactions,
                           journal, decisions, education, knowledge, insights, allocation,
                           performance, goals, investment-rules, reflections, watchlist,
                           income, reading, milestones, settings)
  screens/Onboarding.tsx
android/                   Capacitor Android project
resources/                 icon and splash sources
scripts/                   render-assets.mjs, smoke-test.mjs
screenshots/               41 screenshots + store icon
```

## Known limitations

- **No live prices** by design. Values are only as current as the prices you enter, and every screen says so.
- Returns are **simple returns** on contributed capital, not TWR or MWR.
- Exchange rates are manual and apply to all dates (no historical rates).
- No reminders or notifications in this version.
- No tax calculations or tax reports.
- Single device. Moving data means exporting and importing a JSON backup.
- The APK/AAB was **not** built in the development sandbox, because Google's Maven repository was blocked there. The Android project is generated and synced. Run the Gradle commands above on your own machine.
