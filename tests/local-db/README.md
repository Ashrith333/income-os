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

The test creates its own database in an empty temporary directory. It chooses loopback ports, generates random per-run credentials, runs Auth's migrations, applies the checked-in SQL and synthetic seed, and launches PostgREST as a non-admin role. Auto-confirmed addresses use the reserved `.invalid` domain. The mail host is the local machine with no mail service. Two ordinary password sessions exercise each other's denied operations, their own CRUD operations, foreign keys, consent replay and role restrictions. The test stops the services and removes its temporary database on normal completion or handled failure.

Coverage excludes a hosted project, the Supabase gateway, Storage, external email delivery, OAuth, app sign-in and multi-device sync. No deployment or integration is implied. Keep all fixtures here until an isolated dev deployment target is separately approved.
