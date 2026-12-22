import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

// PostgreSQL-only fallback. The disposable auth shim represents role and JWT-claim
// behavior for SQL tests; it is not Supabase Auth, token verification or PostgREST.
const paths = [
  'fixtures/20261221183000_worker_foundation.sql',
  'fixtures/20261222071100_pilot_moderation.sql',
  'fixtures/20261222072200_fixture_import_receipts.sql',
  'fixtures/20261222091500_sandbox_referrals.sql',
  'fixtures/seed.sql',
  'fixtures/worker_foundation.sql'
];
const files = await Promise.all(paths.map(path => readFile(new URL(path, import.meta.url), 'utf8')));
const db = await PGlite.create();
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (
      id uuid primary key, aud text, role text, email text,
      created_at timestamptz, updated_at timestamptz
    );
    create function auth.uid() returns uuid language sql stable set search_path = '' as
      'select nullif(pg_catalog.current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  const version = (await db.query('show server_version')).rows[0].server_version;
  await db.exec(files[0]);
  await db.exec(files[1]);
  await db.exec(files[2]);
  await db.exec(files[3]);
  await db.exec(files[4]);
  const result = await db.exec(files[5]);
  const tap = result.flatMap(row => row.rows.map(x => x.tap)).filter(Boolean);
  assert.deepEqual(tap,['1..1','ok 1 - worker foundation ownership, constraints and consent']);
  assert.equal((await db.query('select count(*)::int as n from public.consent_events')).rows[0].n,2);
  await db.exec(await readFile(new URL('fixtures/20261222092100_consent_ledger_sync.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('fixtures/20261222101900_sandbox_passport.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('fixtures/20261222102600_sandbox_attribution.sql', import.meta.url), 'utf8'));
  console.log('PASS consent sync, scoped fictional passport and staged attribution schema compilation');
  console.log('PostgreSQL',version,'— empty database migration and synthetic seed applied');
  console.log('SQL role, ownership, FK, ledger and consent assertions passed; writes rolled back.');
  console.log('Not tested here: Supabase Auth, PostgREST, hosted migrations, and real data.');
} finally {
  await db.close();
}
