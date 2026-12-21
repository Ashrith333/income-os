# Income OS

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

The repository currently contains a responsive web prototype and a Capacitor Android scaffold. The ride assistant above is the build plan. Current comparisons use manual or demo offers. The Android notification test counts only the app's own test event. Live third-party feeds, hosted Supabase, Android device validation and a signed release are still pending.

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

## Android development on your Mac
Install Node.js with npm, Android Studio and its supported Android SDK/JDK according to Capacitor v8's documentation: https://capacitorjs.com/docs/v8/android. Run from the project folder:

    npm install
    npm run android:setup
    npm run android:open

This generates the Capacitor project, installs the supplied custom native Java plugin and service into its app module, and opens Android Studio. Connect an Android phone in developer mode and choose Run. After web or native edits: npm run android:sync. To produce a signed APK/AAB, use Android Studio's signing and build flows, then complete policy/security review before distribution.

**Important:** The Android SDK and dependencies were not available in the build workspace; these steps have not been executed or device-tested here. The native code is a scaffold that needs native compilation, notification-permission tests, manufacturer-specific testing and review. It is deliberately not a live third-party notification collector. Use the Android Agent tab to exercise the synthetic listener. Because this app is not an accessibility tool, do not add AccessibilityService-based automation or bypass protected content.

## iOS companion later
On a Mac with the required Xcode version, run npm install, npm run ios:setup, npm run ios:open. The shared UI works in browser and is designed for a future iOS wrapper, but no iOS native build has been tested. iOS does not provide generic cross-app notification reading; the Agent screen falls back to manual comparison. Use authorized integrations or explicit sharing for future availability.

## Data policy
The web prototype persists only voluntarily supplied profile, ledger, manually entered comparisons and saves in browser localStorage. Do not use it to hold sensitive IDs or bank records. The Android scaffold stores a boolean opt-in and synthetic count in private app preferences; no payload is read. Browser erasure and native disabling are independent of OS-level notification revocation; revoke access in Android Settings as well. No cloud connection, tracking, ads or remote parser updates.

## Implementation reference
- Capacitor v8 custom Android code: https://capacitorjs.com/docs/v8/android/custom-code
- NotificationListenerService: https://developer.android.com/reference/android/service/notification/NotificationListenerService
- Play Accessibility policy: https://support.google.com/googleplay/android-developer/answer/10964491

## Tests
Run `node tests/logic-test.cjs` for the local JavaScript logic and rendered-string checks. Browser interaction suite in `tests/browser-test.cjs` requires Playwright and a working Chromium install; run against the web server at port 8080. Neither browser rendering nor Android/iOS runtime has been validated in this workspace.
