# Income OS

**Resuming this build?** Start from the latest remote head of `build/income-pilot`. Read the [current checkpoint](agent/HANDOFF.md) first. Every checkpoint must update that note and `agent/progress.json` with evidence, gaps and the next action.

An Android-first assistant for drivers who work across platforms. The first release should answer three questions while the driver is safely stopped. Is this offer worth taking? How long might I wait after drop-off? Can I reach a second pickup in time?

## Start here if you are the coding agent

**Read [the kickoff instructions](agent/START-HERE.md) and [the full build brief](agent/Income-OS-Agent-Brief.md) before changing code.** The handoff is already in this repository. No other download or prior conversation is needed.

1. Do a read-only inventory. Use section 1 of the brief to ask for all missing portal access and run limits in one message. Check GitHub, development Supabase, Android test access and the hosted worker. Use provider login screens. Keep credentials out of chat and Git.
2. Confirm what can continue after the owner signs off. On approval, use a development branch and draft pull request. Resume an existing checkpoint when present. Keep production, public releases and paid services outside this build.
3. Run the checks below from the repository root with Node.js 22 or newer. The tracker lists ready work. It does not run jobs or grant access.

```sh
node agent/preflight.mjs
node agent/queue.mjs check
node agent/queue.mjs next
node tests/logic-test.cjs
```

| Order | What to deliver |
| --- | --- |
| P0 · R01–R17 | Choose registered platforms, estimate net earnings for one offer, compare valid alternatives, estimate destination wait and check one follow-up ride. Recheck at drop and show actual shift earnings. Test Android offer visibility early and prepare local Supabase in parallel. |
| P1 · R18–R34 | Explain missing skills, licences or equipment, guide registration, and compare bike or EV rental costs against incremental earnings. Add optional accounts and sync. |
| P2 · R35–R48 | Expand to more kinds of work, demand evidence, skill development and iOS. |
| P3 · R49–R52 | Evaluate approved commercial integrations, coordination across more trips and optional financial services under separate gates. |

**First demo** — Select two platforms, enter costs, evaluate one ride, then compare a second offer before expiry. Use clearly labelled examples until each source is validated. A second ride must be available when the driver can confirm it and reachable within its pickup window. Keep acceptance in the original platform.

**Pilot proposal** — Start with passenger autos in one Bengaluru area and the two apps participating drivers most often use together. Measure realized net earnings per hour online. Count overlapping app time once.

See the [52 requirements and dependencies](agent/backlog.json), [32 synthetic decision cases](agent/decision-cases.json) and [repository instructions](AGENTS.md). Record test evidence and blockers in the work branch. A requirement is complete only when its acceptance test passes.

## Current prototype · v0.1

The repository currently contains a responsive web prototype and a Capacitor Android scaffold. The ride assistant above is the build plan. Current comparisons use manual, explicitly pasted or demo offers. The source label is never live. The Android notification test counts only the app's own test event. Live third-party feeds, hosted Supabase, Android device validation and a signed release are still pending.

The working title and arrow icon are temporary. Preserve CareAhead's navy `#002855`, orange `#F06437` and warm paper `#F7F4F0`.

## Features now
- Profile: multiple free-text skills, asset, city, work hours, monthly goal.
- Dashboard: real local ledger totals, daily income target and required net hourly rate.
- Discovery: curated official starting points, category filters and local saves; no live jobs, eligibility guarantees or affiliation.
- Manual offer comparison: effective net INR/hour = (gross - estimated incremental cost) × 60 / (pickup + work + expected idle minutes). Demo offers labeled and never posted to ledger.
- Income and expense ledger: manual self-reported entries, local history, CSV export and erasure.
- PWA shell: responsive layout and service worker cache on localhost/HTTPS.
- Android-specific synthetic listener permission test: explicitly opt in, grant OS notification access, send Income OS's own test notification, count only its posted event, disable and clear locally. Other apps' notifications are rejected by package before content access. No raw event bodies, third-party data, account credentials or uploads.

## Run the web interface
Open www/index.html in a current desktop/mobile browser, or from this folder run:

    python3 -m http.server 8080 --directory www

Then open http://localhost:8080. The PWA can be installed on supported browsers when served securely. Browser storage is local to origin and may be cleared by the browser. Demo file access may not support install/offline service worker; the server is recommended.

## Android development in an isolated workspace
Install Node.js with npm, Android Studio and its supported Android SDK/JDK according to Capacitor v8's documentation: https://capacitorjs.com/docs/v8/android. Run from the project folder:

    npm ci
    npm run android:setup
    npm run android:open

This generates the Capacitor project, installs the supplied custom native Java plugin and service into its app module, and opens Android Studio. Connect an Android phone in developer mode and choose Run. After web or native edits: npm run android:sync. To produce a signed APK/AAB, use Android Studio's signing and build flows, then complete policy/security review before distribution.

**Important:** An offline debug APK has compiled and passed APK signature and embedded-asset checks. Install, launch, permissions and notification behavior still need device testing. See the [Android verification protocol](tests/android/README.md) for the exact checks performed separately from compilation. It is deliberately not a live third-party notification collector. Use the Android Agent tab to exercise the synthetic listener. Because this app is not an accessibility tool, do not add AccessibilityService-based automation or bypass protected content.

## iOS companion later
On a Mac with the required Xcode version, run npm install, npm run ios:setup, npm run ios:open. The shared UI works in browser and is designed for a future iOS wrapper, but no iOS native build has been tested. iOS does not provide generic cross-app notification reading; the Agent screen falls back to manual comparison. Use authorized integrations or explicit sharing for future availability.

## Data policy
Guest mode keeps the profile, ledger, manual offers, saved opportunities and shift settings on this device. Profile includes JSON export, erasure and recovery of older malformed data. Do not use the pilot to store IDs or bank records. The Android scaffold stores a versioned opt-in and synthetic count in private app preferences; it reads no notification payload. Erasure and in-app disabling are independent of OS-level notification access, which users can revoke in Android Settings. No hosted accounts, telemetry or live offer source is enabled.

## Manual shift
Open **Compare → Edit shift**. Select an asset and work type, optionally set a pickup limit, take-home floor, shift end and next appointment. Appointment and end times use India time and include the full date. Enter travel from each offer to the appointment; a missing travel estimate stays unknown. Paused, busy, resting and driving states show no recommendations. Fuel and maintenance can be used in itemized quotes when all distances are provided. The simple total-cost path still works without them. No GPS or income floor is required.

## Implementation reference
- Capacitor v8 custom Android code: https://capacitorjs.com/docs/v8/android/custom-code
- NotificationListenerService: https://developer.android.com/reference/android/service/notification/NotificationListenerService
- Play Accessibility policy: https://support.google.com/googleplay/android-developer/answer/10964491

## Offer review
Open **Compare → Paste offer details for review** for explicit text with one labelled field per line, for example `Fare: 180`. Edit the extracted fields before saving. Missing payout, costs, travel or pay basis remain unknown and do not rank. User-entered deadlines remove expired offers from ranking; edit the row to correct it. The fictional replay exercises correction, withdrawal and expiry separately from the ledger. Manual quotes can optionally itemize remaining fees, tolls and travel costs, show net/km and compare with the take-home floor. Only an assured bonus outside the quoted pay is added. The Android debug build registers only a text/plain Share target; no content is read until Review text shared to Income OS is tapped. The bridge is compiled and mock-tested; actual Share-sheet launch remains unverified. Platform adapters are disabled.

## Tests
Run `node tests/logic-test.cjs`, `node tests/shift-model.cjs` `node tests/offer-events.cjs`, `node tests/ride-economics.cjs` and `node tests/public-shell-cache.cjs` without network or a database. For the mobile and desktop browser suites, serve `www/` locally, set `TEST_URL` to that origin and provide Playwright plus Chromium (`CHROMIUM_PATH` if installed separately). Run `browser-test.cjs`, `r03-onboarding-browser.cjs`, `local-data-browser.cjs` `shift-browser.cjs` `offer-review-browser.cjs` `itemized-browser.cjs` and `share-review-browser.cjs` from `tests/`. These are not substitutes for Android device or iOS runtime tests.

The non-deploying [worker database candidate](tests/local-db/README.md) can be rebuilt and checked locally without a Supabase login. Real local Auth and PostgREST tests use a separate disposable database. Hosted access remains unverified.
