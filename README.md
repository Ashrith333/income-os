# Income OS — initial Android-first prototype (v0.1)

A local-first, mobile-responsive web application that can be wrapped using Capacitor for Android (first priority) and iOS (companion). This is a **functional interface prototype and uncompiled Android native scaffold**, not a production app, signed APK or real gig aggregator. No partnership, API access, validated fare data, login, backend or AI model is included.

Branding is intentionally provisional: Income OS is a working title; the temporary upward-arrow icon and palette use CareAhead's navy (#002855), orange (#f06437) and warm paper (#f7f4f0). No CareAhead logo or artwork is copied.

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

## Phase next
1. Compile scaffold on an actual Android phone and verify the self-generated test message increments count; revocation stops the test, disabling clears count.
2. Get platform-policy and source-access review before testing actual work app offers. Do not treat user consent alone as a source license. Build a source compatibility matrix (version, exposed fields, event expiry, data permissions, supported locations, precision/recall). Start with one mobility segment in Bengaluru.
3. Add production auth and vetted opportunity sources through approved APIs, then backend (e.g. PostgreSQL, REST). Keep live ranking on device. Add actual traffic, distance, and expected wait estimates only with validated inputs.
4. Validate outcomes and safety on device before charging. Keep finance, identity wallet and raw notification ingestion out of MVP.

## Data policy
The web prototype persists only voluntarily supplied profile, ledger, manually entered comparisons and saves in browser localStorage. Do not use it to hold sensitive IDs or bank records. The Android scaffold stores a boolean opt-in and synthetic count in private app preferences; no payload is read. Browser erasure and native disabling are independent of OS-level notification revocation; revoke access in Android Settings as well. No cloud connection, tracking, ads or remote parser updates.

## Implementation reference
- Capacitor v8 custom Android code: https://capacitorjs.com/docs/v8/android/custom-code
- NotificationListenerService: https://developer.android.com/reference/android/service/notification/NotificationListenerService
- Play Accessibility policy: https://support.google.com/googleplay/android-developer/answer/10964491

## Tests
Run `node tests/logic-test.cjs` for the local JavaScript logic and rendered-string checks. Browser interaction suite in `tests/browser-test.cjs` requires Playwright and a working Chromium install; run against the web server at port 8080. Neither browser rendering nor Android/iOS runtime has been validated in this workspace.
