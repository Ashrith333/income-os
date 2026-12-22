# Income OS · engineering checkpoint

**Resume on `build/income-pilot` only.** Fetch and inspect the remote head before editing. The commit containing this note is the current checkpoint. Previous handoff was `d300c0a`. Never restart from main or overwrite newer work.

## Copy to the next agent

> Take over Income OS at https://github.com/Ashrith333/income-os on build/income-pilot. Fetch the current remote head. Read agent/HANDOFF.md, AGENTS.md, README.md and all agent files. Check git status, recent changes, node agent/queue.mjs check and next. Verify the last evidence before claiming credit. Resume unfinished P0 first. Test on an isolated authorized Android emulator only, never my Mac. Keep database tests disposable and local. Use synthetic or explicit manual inputs only. No live capture, automated bookings, outreach, paid CI, PR, release, Production changes or main merge. Push small tested commits to this branch. Update agent/HANDOFF.md and agent/progress.json at every checkpoint, including unresolved blockers, precise counts, commands, device evidence and APK SHA-256. Continue independent work until blocked or runtime ends.

## Current state · 22 December 2026

- **5/52 done**. P0 5/17 (R01, R03, R06, R07, R17). P1 0/17, P2 0/14, P3 0/4. Four running (R02, R04, R08, R18), R05 blocked, 42 unclaimed. R09 already has partial economics implementation. Its dependency R08 remains open. A ready P1 task from the queue does not supersede an unfinished P0.
- **b971697** fixed the stale timestamp, mixed demo/estimate comparison and double-counted appointment wait. First confirmed the failures on the previous branch. All 15 top-level test files passed with Node 24.24.0 and Chromium 143 on Linux, including 8 browser suites. The local browser is a separate test from Android.
- **24fc382** compiled the debug app and standalone sender. JDK 21, Node 24, Capacitor 8.7.1, Gradle 8.14.3, platform and Build Tools 36. Android lint had zero errors and 17 warnings. Generated JUnit sample is not feature evidence. `node scripts/check-debug-apk.mjs` rejected an older build and passed the resynced one, including signature, nine exact files, share/backup declarations and basic credential checks. Debug SHA-256 `d20da6f88392922af37dc973f307427358949e71eeff5bd64218744e569417b4`. Rebuilt APKs may use a different local debug key.
- **Runtime still pending at this checkpoint.** A disposable API 33 x86_64 AVD named pilot was started with software CPU emulation on Linux without KVM. ADB has reached package service startup. Wait for boot completion and run all [Android stages](../tests/android/README.md). A process or artifact from the previous host may no longer exist. Do not assume the emulator or overnight job persisted. No physical device test or verified external sources.
- **R17 in this checkpoint**. Real Supabase Auth 2.200.0, PostgreSQL 17.10 and PostgREST 16.8 on loopback in a disposable test process. Two synthetic accounts completed ordinary sign-in, isolated owner CRUD, negative cross-owner writes and reads, forged ownership, foreign key, role and consent tests. See [DB protocol](../tests/local-db/README.md). No linked migrations, hosted project, Storage, API gateway or app sync. The PGlite fallback uses simulated Auth only.
- **Restrictions**. Main is linked to Production. No PR is open at takeover. Do not open one without inspecting and clearing preview deployment settings first. No GitHub Actions or secret access required here. All external Android sources remain disabled pending separate consent and source rights. No gate is open for public distribution or finance.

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
3. R12–R15 require personal destination samples, comparable waits, two separate deadlines, conservative A to B check, protected commitments and actual shift earnings. R16 requires the three integrated driver journeys. Keep the private APK, screenshots and final evidence tied to the same code version.
4. Only after P0 or a concrete blocker, resume the eligibility engine in R18, source-checked signup paths and rental economics. R05 requires real, separately authorized field evidence. Never lift it from synthetic tests.

At every checkpoint replace the current state above, add the latest evidence and leave a specific restart step. Use the actual branch SHA from Git rather than a hardcoded checkout command.
