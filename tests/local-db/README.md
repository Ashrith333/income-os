# Disposable database checks

All services and schemas here are test-only. The SQL files live outside the Supabase deployment directory. Neither command consumes a project reference, a hosted URL, credentials, nor an existing database.

## SQL-only fallback

```sh
npm ci --prefix tests/local-db --ignore-scripts --no-audit --no-fund
node tests/local-db/check.mjs
```

PGlite runs the SQL and negative tests using synthetic roles and an auth function. This alone cannot verify login or HTTP isolation.

## Real local Auth and API

Use a disposable Linux workspace as a non-root user. Provide **absolute paths** for `PILOT_PG_BIN` (folder with initdb, postgres and pg_ctl), `PILOT_AUTH_BIN` (Supabase Auth executable) and `PILOT_REST_BIN` (PostgREST executable). Use trusted binaries and verify release digests before running them. Keep all downloaded binaries outside this repository. No Docker, hosted API key, SMTP provider or project link is needed.

Tested with PostgreSQL 17.10, Supabase Auth [v2.200.0](https://github.com/supabase/auth/releases/tag/v2.200.0), PostgREST [v16.8](https://github.com/PostgREST/postgrest/releases/tag/v16.8) and Node 24.24.0. Install the local test dependencies above first.

```sh
node tests/local-db/auth-api.mjs
```

The test creates its own database in an empty temporary directory. It chooses loopback ports, generates random per-run credentials, runs Auth's migrations, applies the checked-in SQL and synthetic seed, and launches PostgREST as a non-admin role. Auto-confirmed addresses use the reserved `.invalid` domain. The mail host is a disposable loopback SMTP sink that accepts only .invalid addresses, retains short-lived messages in memory, and never forwards email. Two ordinary password sessions exercise each other's denied operations, their own CRUD operations, foreign keys, consent replay and role restrictions. The test stops the services and removes its temporary database on normal completion or handled failure.

Coverage excludes a hosted project, the Supabase gateway, Storage, external email delivery, OAuth and automatic/background sync. Multi-device local sync is tested below. App sign-in requires the additional browser check below. No deployment or integration is implied. Keep all fixtures here until an isolated dev deployment target is separately approved.

## Disposable app account and import acceptance

Set PILOT_ACCOUNT_BROWSER=1 and CHROMIUM_PATH to an installed Chromium binary, NODE_PATH to Playwright if needed, and the same verified local Auth/PostgREST/PostgreSQL binaries described above. Run `node tests/local-db/auth-api.mjs`. The test starts a restricted SAME-ORIGIN loopback proxy and serves the actual app under HTTP. Only synthetic .invalid email accounts are accepted. It injects an explicit disposable configuration into the browser; no configuration is bundled into native or hosted builds. Browser passwords/recovery tokens remain transient, actual app session held in memory, guest state remains separate. The import preview covers only actual ledger income/expense (coarse category, work date, amount); no payment receipts, private description, profile, offers, recovery snapshot or documents. An explicit consent journal entry precedes import. Consent-gated server RPCs, epoch checks, deterministic mutation IDs and tombstones ensure lost-response retries cannot duplicate items; conflicts are surfaced and the server copy is retained explicitly. The SMTP sink handles synthetic recovery; no actual external email/phone OTP. Sign-out, expiry and account switching must not expose previous account or draft data. The test tears down every local service on completion.

## Disposable moderation and employer console (R26)

The local harness now applies the second **synthetic-only** migration `20261222071100_pilot_moderation.sql`. Organizations are pre-assigned in the database and constrained to fictional `.invalid` hostnames. An ordinary account cannot mutate its membership or directly access moderation tables. Flags default off. Separate employer, independent reviewer, other-employer and worker sessions test submission, source verification, publication, fee/scam/invalid-link/expiry/duplicate quarantine, report/block, takedown audit, appeal and support review. Employers see only their own organization's consented application interests, which expose an opaque ID and application-interest purpose, never identity, income, route or documents. Each consent receipt binds the specific organization **and listing**, and revocation, blocking, expiry, source revocation or disabled sharing removes employer visibility. No external services or messages.

With `PILOT_ACCOUNT_BROWSER=1`, the actual local UI additionally tests employer submission → reviewer publish → worker explicit consent → employer visibility → unrelated employer denied → worker revocation. Console is available only through explicitly configured local account; default APK and guest mode have no connection. Do not apply to hosted environments, create real employers or use actual applicant details. The PGlite fallback validates migration syntax and foundation role assertions, not real Auth/API moderation. Full moderation acceptance uses real local Auth and PostgREST.

## R35 synthetic import boundary

`server/fixture-feed.mjs` accepts only an explicitly disposable-local mode and preconfigured fictional .invalid sources. No network listener, actual provider credential, live polling or scheduled service is launched. Signed raw fixture input is verified before normalization; source toggles default disabled, per-source limits and cursor checkpoints are persisted atomically. Replays, conflicting duplicate event IDs, stale status events, malformed payloads, foreign hosts and embedded action fields are rejected or treated as inert data. Failed refresh leaves the prior cursor; TTL/expiry hides stale opportunities; disabling a source does not erase sent or received history. Signup paths remain separate from unreviewed synthetic supply. Use `node tests/fixture-feed.cjs` for persistence, replay, cursor retry, rate limit and expiry tests.

The migration `20261222072200_fixture_import_receipts.sql` stores an idempotent import receipt scoped to employer organization, source code and external record ID. An explicit synthetic adapter test submits a normalized fixture to the actual local review queue; identical retries return the same listing; conflicts, unrelated employer and absent fee proof are rejected. Published availability is never inferred; a separate independent reviewer is still required. Application-status fixtures are inert historical records, never automatic application submissions. Full proof uses the same real local Auth/PostgREST harness. No production or live source implementation is enabled.

### R25 local-only consent-gated sync
`node tests/local-db/auth-api.mjs` applies the sync migration after legacy foundation CRUD and moderation/referral assertions. It checks real disposable two-session consent, epoch invalidation, direct mutation denial, idempotency, conflict, tombstones and deletion status. The browser importer uses only the checked RPCs. With PILOT_ACCOUNT_BROWSER=1, two independent mobile browser contexts verify selection, conflict retention, export, pause/revoke, lost responses, stale retries, individual deletion, offline history erasure vs confirmed deletion, pending account deletion, and preservation of guest data. Explicit privacy intents persist locally as action and random receipt/request identifiers (no tokens or ledger payload); they never send automatically. The standard PGlite check compiles the migration after legacy foundation assertions. No hosted database, automatic sync or confirmed account destruction.

### R47 fictional recipient-scoped work passport

Offline PDF is generated entirely on the guest device, with explicitly selected date period and fields; no account or recipient required. Self-reported earnings/expenses, selected CSV coverage, declared skills, shift recap and local correction counts remain labeled unverified. Actual local mobile browser PDF bytes are tested using Poppler; the file contains no source/provider label, name, address, contact, bank or raw document.

The disposable-only migration `20261222101900_sandbox_passport.sql` adds a default-off reviewer feature flag and owner/recipient scoped aggregate view. A current explicit version-2 share receipt for the chosen fictional .invalid organization plus current sync consent is required. Only selected aggregate finance/evidence from owner ledger period, no raw ledger rows or skills/documents transmitted. Views expire within 24 hours; revoke, changed consent, disabled flag, sync epoch or history deletion block subsequent lookup. Explicit revoke, flag disable and sync epoch change purge stored summary immediately; other inactive rows are purged on next local list access. Existing downloaded copies cannot be recalled. Actual Auth/PostgREST and independent mobile browser recipient isolation and revoke tested. No public link, hosted data, lender, external contact or real financial offer.

### R48 fictional recruitment/training attribution

The disposable-only migration `20261222102600_sandbox_attribution.sql` is tested in the real local harness. A click, lead or employer-only assertion cannot create attribution; only an existing worker-confirmed fictional first-paid transition within seven days qualifies. Separate named organization/referral scope, version-2 consent, sponsor disclosure and reviewer flag are required. The recipient sees only opaque attribution ID, organization, status, expiry and fixed **fictional** journal values; the worker sees their own referral reference. Independent reviewer actions require explicit confirmation; changed event replay is denied, identical replay cannot credit twice, and dispute/reversal is reconciled by unique journal rows. Flag disable permanently expires old views, and consent revoke or expiry blocks partner reads and additional credit. Retain private fictional dispute history. No actual payout, fee, lender, recruitment contact or live partner pipeline. The browser tests role switching, decline, approval, settlement, dispute, revoke, reversal and no guest change. Separate ranking regression verifies changing/removing commission metadata cannot change organic ordering. The PGlite suite compiles only; use real local Auth/API and browser test for full evidence.
