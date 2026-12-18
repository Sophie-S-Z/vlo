// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

/*
 * Migration 0022 (ADR 0021) in PGlite: a new profile starts off the leaderboard, and a writer who was on it
 * stays on it. The board ranks the writers by their days with words, then by their words. The setup is as
 * in accounts-migration.test.ts: a small `auth` schema stands in for Supabase Auth.
 */

const BEFORE = [
  '0001_shares.sql',
  '0002_usage.sql',
  '0003_cleanup.sql',
  '0004_limits.sql',
  '0005_sync.sql',
  '0006_rooms.sql',
  '0007_share_images.sql',
  '0008_accounts.sql',
  '0009_live_owner.sql',
  '0010_places.sql',
  '0011_profiles.sql',
  '0012_feedback_guards.sql',
  '0013_leaderboard.sql',
  '0014_comment_index.sql',
  '0015_writer_settings.sql',
  '0016_owner_accounts.sql',
  '0017_sync_scale.sql',
  '0018_sync_files.sql',
  '0019_sealed_bytes.sql',
  '0020_leaderboard_photos.sql',
  '0021_security_review.sql',
];
const ALICE = '00000000-0000-4000-8000-00000000000a';
const BOB = '00000000-0000-4000-8000-00000000000b';
const CAROL = '00000000-0000-4000-8000-00000000000c';
const DORA = '00000000-0000-4000-8000-00000000000d';
/** A Wednesday, so its week, month and year hold the Monday and the Tuesday before it. */
const TODAY = '2026-06-17';
let db: PGlite;

/** Runs SQL as an account of the authenticated role. */
async function as<T>(who: string, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [who]);
  await db.exec('set role authenticated');
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

const onBoard = async (who: string) =>
  (await as<{ on: boolean }>(who, 'select public.leaderboard_show() as on'))[0]?.on;

/** The words of an account on a day, written straight to the table. */
const ping = (user: string, words: number, day = TODAY) =>
  db.query(
    "insert into app_pings (install, day, user_id, app_version, device, words) values ($1, $2, $3, '0.1.0', 'computer', $4)",
    [user.slice(-22), day, user, words],
  );

const board = (period: string) =>
  as<{ place: number; name: string; days: number; words: number; me: boolean }>(
    ALICE,
    'select place, name, days, words, me from public.leaderboard($1, $2)',
    [period, TODAY],
  );

beforeAll(async () => {
  db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(`
    create schema extensions;
    create role anon;
    create role authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema auth;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text,
      created_at timestamptz not null default now(),
      last_sign_in_at timestamptz,
      raw_app_meta_data jsonb not null default '{}',
      instance_id uuid, aud text, role text, email_confirmed_at timestamptz, raw_user_meta_data jsonb,
      updated_at timestamptz, confirmation_token text, recovery_token text, email_change_token_new text,
      email_change text, email_change_token_current text default ''
    );
    create table auth.identities (
      id uuid primary key default gen_random_uuid(),
      provider_id text not null,
      user_id uuid not null references auth.users (id) on delete cascade,
      identity_data jsonb not null,
      provider text not null,
      created_at timestamptz,
      updated_at timestamptz,
      unique (provider_id, provider)
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid to anon, authenticated;
  `);
  for (const file of BEFORE) await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
  // A fixed day, so the periods of the tests do not depend on the day of the run.
  await db.exec(`create or replace function public.vlo_today() returns date
    language sql stable set search_path = public, pg_temp as $$ select '${TODAY}'::date $$;`);
  await db.exec(`insert into auth.users (id, email) values
    ('${ALICE}', 'alice@example.com'), ('${BOB}', 'bob@example.com'),
    ('${CAROL}', 'carol@example.com'), ('${DORA}', 'dora@example.com');`);
  // Before the change: Alice is on the board by the old default, and Dora left it.
  await as(ALICE, "select public.profile_put('Alice', '', '', '', null)");
  await as(DORA, "select public.profile_put('Dora', '', '', '', null)");
  await as(DORA, 'select public.leaderboard_show(false)');
  await db.exec(readFileSync('supabase/migrations/0022_leaderboard_optin.sql', 'utf8'));
}, 60_000);

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.exec('reset role; delete from app_pings;');
});

describe('0022_leaderboard_optin', () => {
  test('a writer on the board stays on it, a writer who left stays off, and a new profile starts off', async () => {
    expect(await onBoard(ALICE)).toBe(true);
    expect(await onBoard(DORA)).toBe(false);
    await as(BOB, "select public.profile_put('Bob', '', '', '', null)");
    expect(await onBoard(BOB)).toBe(false);
    await ping(BOB, 900);
    expect((await board('week')).map((r) => r.name)).not.toContain('Bob');
    // The writer turns it on.
    await as(BOB, 'select public.leaderboard_show(true)');
    expect((await board('week')).map((r) => r.name)).toContain('Bob');
    await as(BOB, 'select public.leaderboard_show(false)');
  });

  test('more days with words beat more words on fewer days, and the words break a tie of days', async () => {
    await as(CAROL, "select public.profile_put('Carol', '', '', '', null)");
    await as(CAROL, 'select public.leaderboard_show(true)');
    // Alice: 3 days, 300 words. Carol: 3 days, 600 words. Dora is off the board. Bob: 1 day, 9,000 words.
    await as(BOB, 'select public.leaderboard_show(true)');
    for (const day of ['2026-06-15', '2026-06-16', TODAY]) {
      await ping(ALICE, 100, day);
      await ping(CAROL, 200, day);
      await ping(DORA, 500, day);
    }
    await ping(BOB, 9000);
    // A day with no words does not count.
    await ping(BOB, 0, '2026-06-16');
    expect(await board('week')).toEqual([
      { place: 1, name: 'Carol', days: 3, words: 600, me: false },
      { place: 2, name: 'Alice', days: 3, words: 300, me: true },
      { place: 3, name: 'Bob', days: 1, words: 9000, me: false },
    ]);
    // The same days and words share a place. The Sunday before is in the month, not in the week.
    await ping(ALICE, 301, '2026-06-14');
    await ping(CAROL, 1, '2026-06-14');
    expect((await board('month')).map((r) => [r.place, r.days, r.words])).toEqual([
      [1, 4, 601],
      [1, 4, 601],
      [3, 1, 9000],
    ]);
    await as(BOB, 'select public.leaderboard_show(false)');
    await as(CAROL, 'select public.leaderboard_show(false)');
  });

  test('a writer counts at most 25,000 words on one day', async () => {
    await ping(ALICE, 1_000_000);
    expect(await board('year')).toEqual([{ place: 1, name: 'Alice', days: 1, words: 25_000, me: true }]);
  });

  test('an older app still gets its columns, and the day as a period', async () => {
    await ping(ALICE, 40);
    const [row] = await as<Record<string, unknown>>(
      ALICE,
      "select * from public.leaderboard('day', $1, null)",
      [TODAY],
    );
    expect(row).toMatchObject({ place: 1, name: 'Alice', photo: null, photo_id: null, words: 40, me: true });
    await expect(board('decade')).rejects.toThrow('bad period');
  });

  test('the anon role cannot call the board', async () => {
    await db.exec('set role anon');
    try {
      await expect(db.query("select * from public.leaderboard('week')")).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec('reset role');
    }
  });
});
