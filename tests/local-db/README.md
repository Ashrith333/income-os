# Worker database candidate — disposable tests only

The SQL here is deliberately staged outside Supabase's deployment path. Production is not a target. No hosted integrations or credentials are needed for these tests.

Run `npm ci --prefix tests/local-db --ignore-scripts --no-audit --no-fund` then `node tests/local-db/check.mjs`. The pinned PGlite instance rebuilds an empty PostgreSQL database and checks ownership, role isolation, foreign keys, worker data and consent history using a synthetic auth-role/claim shim. This verifies SQL isolation, not actual Supabase Auth or PostgREST. No migrations are deployed, and there is no remote reset.

Once a separately approved disposable Supabase project is available, promote the candidate migration and seed under the CLI's documented local paths and run full Auth/PostgREST A/B tests, lint and generated types before any hosted use.
