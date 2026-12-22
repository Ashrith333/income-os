# Income OS · engineering checkpoint

**Resume on `build/income-pilot` only.** Fetch and inspect the remote head before editing. The commit containing this note is the current checkpoint. Previous handoff was `d300c0a`. Never restart from main or overwrite newer work.

## Copy to the next agent

> Take over Income OS at https://github.com/Ashrith333/income-os on build/income-pilot. Fetch the current remote head. Read agent/HANDOFF.md, AGENTS.md, README.md and all agent files. Check git status, recent changes, node agent/queue.mjs check and next. Verify the last evidence before claiming credit. Resume unfinished P0 first. Test on an isolated authorized Android emulator only, never my Mac. Keep database tests disposable and local. Use synthetic or explicit manual inputs only. No live capture, automated bookings, outreach, paid CI, PR, release, Production changes or main merge. Push small tested commits to this branch. Update agent/HANDOFF.md and agent/progress.json at every checkpoint, including unresolved blockers, precise counts, commands, device evidence and APK SHA-256. Continue independent work until blocked or runtime ends.

## Current state · 22 December 2026

- **5/52 done**. P0 5/17 (R01, R03, R06, R07, R17). P1 0/17, P2 0/14, P3 0/4. Four running (R02, R04, R08, R18), R05 blocked, 42 unclaimed. R09 already has partial economics implementation. Its dependency R08 remains open. A ready P1 task from the queue does not supersede an unfinished P0.
- **b971697** fixed the stale timestamp, mixed demo/estimate comparison and double-counted appointment wait. First confirmed the failures on the previous branch. All 15 top-level test files passed with Node 24.24.0 and Chromium 143 on Linux, including 8 browser suites. The local browser is a separate test from Android.
- **24fc382** compiled the debug app and standalone sender. JDK 21, Node 24, Capacitor 8.7.1, Gradle 8.14.3, platform and Build Tools 36. Android lint had zero errors and 17 warnings. Generated JUnit sample is not feature evidence. `node scripts/check-debug-apk.mjs` rejected an older build and passed the resynced one, including signature, nine exact files, share/backup declarations and basic credential checks. Debug SHA-256 `d20da6f88392922af37dc973f307427358949e71eeff5bd64218744e569417b4`. Rebuilt APKs may use a different local debug key.
- **Android runtime update**. Linux software emulation, Android 13 API 33 x86_64, AVD pilot, WebView 101. Boot reached sys.boot_completed=1. Installed 24fc382 and verified the installed APK digest on the AVD. The first launch timed out, grant and UI stages still require assertions. Separate synthetic sender installed. Run [Android stages](../tests/android/README.md) in a disposable AVD. Do not assume an existing emulator or process persisted.
- **Comparison at df62fed**. 17 top-level .cjs suites pass, including 9 browser tests and C05–11. Disposable PGlite checks also pass. Trip-only comparison on a common basis if any wait is missing, explicit floor and runner-up, approved online platform checks, optional personal waits grouped by area, job, vehicle, day type and two-hour window. Five completed waits across three dates needed for a median. Censored observations stay separate. Test the switch and erase flow in tests/decision-flow-browser.cjs. Next test the new decisions stage on Android. Build and packaging passed with 10 exact assets. Debug SHA-256 `163aaedd102e07f6e835ff665de49f3e67abc29d28678b0b4cf6449488b461bf`. Device validation of this build pending. R09/R10/R12 depend on unfinished R08. Actual shift totals and background suggestions remain open.
- **Paired-ride checkpoint**. Build and signed asset check passed. SHA-256 `77e78ce1d723abd654e557325c5d4c5ff1975e8870de229441b5c9fd59f5e17b`. 19 top-level suites pass (10 Chromium), plus PGlite. Run tests/pairs.cjs and tests/pairs-browser.cjs. C14–24 verify the boundary, deadline, cancellation, delayed drop and ₹280 over 65 min. Set a vehicle and work type, add a timed manual offer with drop area, then choose Check a next pickup. Enter a scheduled B and review conservative times. B is a temporary projection. Leaving Compare removes it. No reservation API, automatic acceptance, confirmed booking lock or background recheck. R12–14 remain open.
- **Device retry**. The first 24fc382 activity reached Android top-resumed state but the WebView did not answer before Android system processes restarted. Do not count this as a working launch. Retrying on df62fed with system animations disabled and an increased watchdog timeout on the disposable software AVD. Reinstall the intended version and match its installed hash before crediting any stage.
- **R17 at a625c90**. Real Supabase Auth 2.200.0, PostgreSQL 17.10 and PostgREST 16.8 on loopback in a disposable test process. Two synthetic accounts completed ordinary sign-in, isolated owner CRUD, negative cross-owner writes and reads, forged ownership, foreign key, role and consent tests. See [DB protocol](../tests/local-db/README.md). No linked migrations, hosted project, Storage, API gateway or app sync. The PGlite fallback uses simulated Auth only.
- **Restrictions**. Main is linked to Production. No PR is open at takeover. Do not open one without inspecting and clearing preview deployment settings first. No GitHub Actions or secret access required here. All external Android sources remain disabled pending separate consent and source rights. No gate is open for public distribution or finance.

## Toxxy checkpoint · 22 December 2026, 11:33 IST

- Resumed from remote head `68b4c5e34c4860a453c37983b8fb0d00155e47be`. All tracked file hashes matched before changing source. Independent rerun of Astra's 19 suites and disposable PGlite passed. Prior real Auth/API receipt retained; not re-run in this VM.
- R15 partial local implementation: actual earned/payable versus cash/UPI received; linked partial and later payouts do not increase earnings; rejects overpayment; unmatched imported payouts excluded; self-reported expense payment status and unresolved costs. Date-scoped shift recap records one elapsed window (including waiting), empty km, wait minutes, permits overnight shifts and prevents overlap; correct transactions without linked payouts or remove linked records together. Persist and export via existing local data. Date is IST. No estimate enters earnings. Tests: `node tests/shift-accounting.cjs`, `node tests/shift-accounting-browser.cjs`. All **21** top-level suites (11 Chromium) and SQL-only PGlite passed. R15 remains pre-acceptance while R09 is open; overall **5/52 (5/17 P0)** stays unchanged.
- Build: `npm run android:sync`, offline Gradle `:app:assembleDebug`, `node scripts/check-debug-apk.mjs` all succeeded. Latest signed APK SHA-256 **0e44d0371f027ef9f4327b5d597983395f6d41b6e372823009938c7e02f5cde4**; 10 exact web assets, manifest and selected secret-pattern checks passed. No Android runtime assertion for this APK. SDK system image is absent in this VM (Astra's AVD was in another environment); official sdkmanager retry failed fetching manifests, no KVM/device. Don't weaken TLS, count a build as a device test, or use Mac. Retry with authorized isolated software emulator and available trusted system image.
- Next: actual device gates R02/R04/R08; if unavailable, strengthen unblocked local commitment/recap flows and verified readiness from R18 (all intake unknown unless evidence), R24/R27. Test linked payouts, full deletion/CSV and shift end on real Android. No Production/PR/merge/release.

## Second Toxxy checkpoint · 22 December 2026, 11:36 IST

- Parent checkpoint `8b511ff7a519317577287fcd74852b3de74e2f63`. Unblocked P1 R18 now has a local readiness page, reachable from Discover, the no-platform setup guide and Earnings. Four source-checked paths: Uber owner-driver and partner-owned vehicle ([provider requirements](https://www.uber.com/in/en/drive/requirements/)); Urban Company AC service ([provider training description](https://www.urbancompany.com/blog/setting-up-service-partners-for-success-upskilling-at-urban-company)); National Career Service ([government portal](https://ncs.gov.in/)). Only NCS fee for search/application is known to be zero. No actual open slot, location eligibility, duration, earnings or payout promised. Checklist is self-declared, local only, no sensitive evidence upload. Stale source evidence is marked unknown. Test `tests/readiness-browser.cjs`, `tests/work-readiness.cjs`.
- **22 top-level suites including 12 Chromium, plus disposable PGlite, passed**; APK build + checker passed (10 exact web files; signed debug SHA-256 **260cb1bdfd837f3eb099bdce79e2dee3045a9221e1b5694aaac113a5dc721a75**). Latest native launch still unverified. **5/52 accepted** stays unchanged because full source/city and Android gates remain open.
- Next priority: obtain supported isolated emulator, test all five Android stages, otherwise advance P0 single commitment/recheck with explicit worker confirmation and no auto booking. Expand R18's real verified pathways only with official source evidence. No hosted write, live source capture, PR or release.

## Resume checks and order

```sh
git status --short --branch
git log -4 --oneline
node agent/queue.mjs check
node agent/queue.mjs next
npm ci
node tests/logic-test.cjs
node tests/decision-boundaries.cjs
npm ci --prefix tests/local-db --ignore-scripts --no-audit --no-fund
node tests/local-db/check.mjs
# After provisioning the isolated tools in tests/local-db/README.md
node tests/local-db/auth-api.mjs
```

Serve `www/` on loopback, set TEST_URL, CHROMIUM_PATH and provide Playwright. Run every `tests/*.cjs` from the root. Inspect test failures and the exact commit before updating the tracker.

1. Finish R02 and R04 with Android install, permission denial, count once, unrelated notification ignored, turning the test off, revocation and offline relaunch. Verify direct sharing and the actual Share sheet separately for R08. Recheck the three regression cases on Android. Only mark tests that actually ran. Record failures with the build digest.
2. R08 must keep edits, expiry, unknowns and source labeling honest. Review the saved-platform and eligibility boundaries. R09–R10 need decision-fixture coverage, costs and clear reasoning for a single offer or runner-up. R11 requires a background result on an authorized Android build. Do not use the self-notification count as evidence.
3. R12–R15 still need confirmed commitment protection, recheck after completing A, and actual shift earnings. Keep sample thresholds, deadlines and conservative travel coverage passing. R16 requires the three integrated driver journeys. Keep the private APK, screenshots and final evidence tied to the same code version.
4. Only after P0 or a concrete blocker, resume the eligibility engine in R18, source-checked signup paths and rental economics. R05 requires real, separately authorized field evidence. Never lift it from synthetic tests.

At every checkpoint replace the current state above, add the latest evidence and leave a specific restart step. Use the actual branch SHA from Git rather than a hardcoded checkout command.
