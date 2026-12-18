// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

/*
 * Migration 0024 (Phase 21, Task 6) in PGlite: owner_returns counts the new devices of each week and how
 * many of them came back on day 1, in days 7 to 13 and in days 30 to 36. It reads only the daily counts.
 * A value stays null until its days have passed for every device of the week.
 */

const MIGRATIONS = [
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
  '0022_leaderboard_optin.sql',
  '0023_address_caps.sql',
  '0024_owner_returns.sql',
];
const OWNER = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';
const INSTALL = (name: string) => name.padEnd(22, '0');
let db: PGlite;

interface Week {
  week: string;
  new: number;
  wrote: number;
  day1: number | null;
  day7: number | null;
  day30: number | null;
}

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
  for (const file of MIGRATIONS) await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
  await db.query(
    "insert into auth.users (id, email) values ($1, 'owner@example.com'), ($2, 'b@example.com')",
    [OWNER, OTHER],
  );
  await db.query('insert into app_owners (user_id) values ($1)', [OWNER]);
}, 60_000);

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.exec('delete from app_pings');
});

/** Runs SQL as the anon role, or as an account of the authenticated role. */
async function as<R>(who: string, sql: string, params: unknown[] = []): Promise<R[]> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [who === 'anon' ? '' : who]);
  await db.exec(`set role ${who === 'anon' ? 'anon' : 'authenticated'}`);
  try {
    return (await db.query<R>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

/** Daily counts of one install, on days given in SQL from `base`, such as `base + 7`. */
async function pings(install: string, days: string[], words = 0) {
  for (const [i, day] of days.entries())
    await db.query(
      `insert into app_pings (install, day, app_version, device, words)
       select $1, ${day}, '0.1.0', 'phone', $2
       from (select date_trunc('week', vlo_today())::date - 70 as base, vlo_today() as today) d`,
      [INSTALL(install), i === 0 ? words : 0],
    );
}

const returns = (weeks: number) =>
  as<Week>(
    OWNER,
    "select to_char(week, 'YYYY-MM-DD') as week, new, wrote, day1, day7, day30 from public.owner_returns($1)",
    [weeks],
  );

/** The Monday of the week of a day given in SQL, as text. */
const monday = async (day: string) =>
  (
    await db.query<{ d: string }>(
      `select to_char(date_trunc('week', ${day})::date, 'YYYY-MM-DD') as d
       from (select date_trunc('week', vlo_today())::date - 70 as base, vlo_today() as today) x`,
    )
  ).rows[0]?.d;

describe('owner_returns', () => {
  test('counts the new devices of a week, the writers and the returns in each window', async () => {
    // a: words on its first day, back on day 1, on day 6 (no window) and on day 36 (the last day 30 day).
    await pings('a', ['base', 'base + 1', 'base + 6', 'base + 36'], 120);
    // b: no words, back on day 7 (the first day of its window) and on day 29 (before the day 30 window).
    await pings('b', ['base + 2', 'base + 9', 'base + 31']);
    // c: words, back on day 13 (the last day of the day 7 window) and on day 37 (after the day 30 window).
    await pings('c', ['base + 3', 'base + 16', 'base + 40'], 5);
    // d: the Sunday of the week, never back.
    await pings('d', ['base + 6']);
    // e: an older device that comes back in the week is not new.
    await pings('e', ['base - 20', 'base + 1'], 50);
    const rows = await returns(12);
    expect(rows).toHaveLength(12);
    const week = rows[10];
    expect(week?.week).toBe(await monday('base'));
    expect(week).toMatchObject({ new: 4, wrote: 2, day1: 1, day7: 2, day30: 1 });
    // The next week has returns but no new device. The week of e (base - 20) is outside the 12 weeks.
    expect(rows[9]).toMatchObject({ new: 0, wrote: 0, day1: 0, day7: 0, day30: 0 });
  });

  test('gives the weeks newest first, one Monday apart, up to this week', async () => {
    const rows = await returns(5);
    expect(rows.map((r) => r.week)).toEqual([
      await monday('today'),
      await monday('today - 7'),
      await monday('today - 14'),
      await monday('today - 21'),
      await monday('today - 28'),
    ]);
    expect(rows.every((r) => r.new === 0)).toBe(true);
  });

  test('a value is null until its window has passed for every device of the week', async () => {
    // A device that started today, and one that started yesterday and came back today.
    await pings('today', ['today']);
    await pings('yesterday', ['today - 1', 'today']);
    // A device of 10 days ago, back the next day: day 1 has passed, day 7 has not.
    await pings('ten', ['today - 10', 'today - 9']);
    // A device of 20 days ago, back on day 8: day 7 has passed, day 30 has not.
    await pings('twenty', ['today - 20', 'today - 12']);
    const rows = await returns(5);
    const at = async (day: string) => {
      const week = await monday(day);
      return rows.find((r) => r.week === week);
    };
    const now = await at('today');
    expect(now?.new).toBeGreaterThanOrEqual(1);
    expect(now).toMatchObject({ day1: null, day7: null, day30: null });
    expect((await at('today - 1'))?.day1).toBeNull();
    expect(await at('today - 10')).toMatchObject({ new: 1, day1: 1, day7: null, day30: null });
    expect(await at('today - 20')).toMatchObject({ new: 1, day1: 0, day7: 1, day30: null });
  });

  test('only the owner may call it, with 1 to 52 weeks', async () => {
    await expect(as(OTHER, 'select * from public.owner_returns(4)')).rejects.toThrow('not owner');
    await expect(as('anon', 'select * from public.owner_returns(4)')).rejects.toThrow(/permission denied/);
    for (const weeks of [0, 53, null])
      await expect(as(OWNER, 'select * from public.owner_returns($1)', [weeks])).rejects.toThrow('bad weeks');
    expect(await returns(52)).toHaveLength(52);
  });
});
