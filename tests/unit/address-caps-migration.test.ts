// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

/*
 * Phase 21 Task 5: migration 0023 in PGlite. Share links, comments, sprint rooms and new sync spaces get a
 * cap for each internet address in an hour, and a wider cap for all addresses. The key of the address
 * comes from vlo_sender_key() (migration 0021): the last entry of X-Forwarded-For, which the Supabase edge
 * adds. The setup is the one of accounts-migration.test.ts: a small `auth` schema stands in for Supabase Auth.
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
];
const IV = 'AAAAAAAAAAAAAAAA';
const T = (name: string) => name.padEnd(43, '0');
let db: PGlite;
let share: string;
let made = 0;

/** Runs `sql` as the anon role, as a browser's call through PostgREST does, and gives the rows. */
async function asAnon<R>(sql: string, params: unknown[] = []): Promise<R[]> {
  await db.exec('set role anon');
  try {
    return (await db.query<R>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}

/** The internet address that PostgREST gives the next requests. The edge adds the true one at the end. */
const fromAddress = (ip: string) =>
  db.query("select set_config('request.headers', $1, false)", [
    JSON.stringify({ 'x-forwarded-for': `10.0.0.1, ${ip}` }),
  ]);

const newShare = () =>
  asAnon('select public.create_share($1, $2, $3, 7)', ['c2lnbmVk', IV, T(`owner-${String(made++)}`)]);

/** Each capped function, the kind of its rows in anon_hits, and its caps for one address and for all. */
const CAPPED = [
  { kind: 'share', each: 40, all: 600, call: newShare },
  {
    kind: 'comment',
    each: 100,
    all: 3000,
    call: () => asAnon('select public.add_comment($1, $2, $3)', [share, 'note', IV]),
  },
  { kind: 'room', each: 10, all: 300, call: () => asAnon('select public.room_create()') },
  {
    kind: 'space',
    each: 30,
    all: 100,
    call: () => asAnon('select public.create_sync_space($1)', [T(`space-${String(made++)}`)]),
  },
] as const;

/** Adds `n` rows of `kind` from other addresses, `minutes` ago. */
const hitsFromOthers = (kind: string, n: number, minutes = 1) =>
  db.query(
    `insert into anon_hits (key, kind, at)
     select 'other-' || i, $1, now() - make_interval(mins => $3) from generate_series(1, $2) i`,
    [kind, n, minutes],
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
  for (const file of MIGRATIONS) await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
}, 60_000);

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.exec(`
    reset role;
    delete from anon_hits; delete from share_comments; delete from shares; delete from sprint_rooms;
    delete from sync_spaces;
  `);
  await fromAddress('198.51.100.1');
  const [row] = await asAnon<{ id: string }>('select public.create_share($1, $2, $3, 7) as id', [
    'c2lnbmVk',
    IV,
    T('comment-host'),
  ]);
  share = row?.id ?? '';
  await db.exec('delete from anon_hits');
});

describe('0023_address_caps', () => {
  test.each(CAPPED)('$kind: one address stops at its cap, and another address goes on', async (c) => {
    await fromAddress('203.0.113.7');
    for (let i = 0; i < c.each; i++) await c.call();
    await expect(c.call()).rejects.toThrow('server busy');
    await fromAddress('203.0.113.8');
    await expect(c.call()).resolves.toHaveLength(1);
  });

  test.each(CAPPED)('$kind: the cap for all addresses still holds', async (c) => {
    await hitsFromOthers(c.kind, c.all - 1);
    await fromAddress('203.0.113.9');
    await expect(c.call()).resolves.toHaveLength(1);
    await fromAddress('203.0.113.10');
    await expect(c.call()).rejects.toThrow('server busy');
  });

  test('a class of 30 writers behind one school address all make a share link and set up sync', async () => {
    await fromAddress('192.0.2.30');
    for (let i = 0; i < 30; i++) {
      await newShare();
      await asAnon('select public.create_sync_space($1)', [T(`class-${String(i)}`)]);
    }
    const rows = (
      await db.query<{ kind: string; n: number }>(
        'select kind, count(*)::int as n from anon_hits group by kind order by kind',
      )
    ).rows;
    expect(rows).toEqual([
      { kind: 'share', n: 30 },
      { kind: 'space', n: 30 },
    ]);
  });

  test('hits older than one hour do not count', async () => {
    await fromAddress('203.0.113.7');
    for (let i = 0; i < 20; i++) await newShare();
    await db.exec("update anon_hits set at = at - interval '61 minutes'");
    await hitsFromOthers('share', 600, 61);
    await expect(newShare()).resolves.toHaveLength(1);
  });

  test('a refused call adds no hit, and a call that fails later keeps no hit', async () => {
    await fromAddress('203.0.113.7');
    for (let i = 0; i < 40; i++) await newShare();
    await expect(newShare()).rejects.toThrow('server busy');
    await fromAddress('203.0.113.8');
    await expect(
      asAnon('select public.add_comment($1, $2, $3)', ['00000000-0000-4000-8000-000000000000', 'x', IV]),
    ).rejects.toThrow('share unavailable');
    await expect(asAnon('select public.create_sync_space($1)', ['short'])).rejects.toThrow('bad token');
    const rows = (await db.query<{ n: number }>('select count(*)::int as n from anon_hits')).rows;
    expect(rows[0]?.n).toBe(40);
  });

  test('the key of the address is a hash, never the address', async () => {
    await fromAddress('203.0.113.7');
    await newShare();
    const keys = (await db.query<{ key: string }>('select key from anon_hits')).rows;
    expect(keys).toHaveLength(1);
    expect(keys[0]?.key).toMatch(/^[0-9a-f]{32}$/);
    expect(keys[0]?.key).not.toContain('203.0.113.7');
  });

  test('requests with no address share one cap', async () => {
    await db.query("select set_config('request.headers', '', false)");
    for (let i = 0; i < 30; i++)
      await asAnon('select public.create_sync_space($1)', [T(`none-${String(i)}`)]);
    await expect(asAnon('select public.create_sync_space($1)', [T('none-x')])).rejects.toThrow('server busy');
  });

  test('the grants of the capped functions stay', async () => {
    await db.exec('set role authenticated');
    try {
      await expect(db.query('select public.room_create()')).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec('reset role');
    }
  });

  test('the anon role cannot call the helper or the cleanup, or read the hits', async () => {
    await expect(asAnon("select public.vlo_hit('share', 1000, 1000)")).rejects.toThrow(/permission denied/);
    await expect(asAnon('select public.cleanup_hits()')).rejects.toThrow(/permission denied/);
    await expect(asAnon('select * from anon_hits')).rejects.toThrow(/permission denied/);
    const [rls] = (
      await db.query<{ on: boolean }>("select relrowsecurity as on from pg_class where relname = 'anon_hits'")
    ).rows;
    expect(rls?.on).toBe(true);
  });

  test('the daily cleanup deletes hits older than one day', async () => {
    await hitsFromOthers('room', 3, 25 * 60);
    await hitsFromOthers('room', 2, 23 * 60);
    const [row] = (await db.query<{ n: number }>('select public.cleanup_hits() as n')).rows;
    expect(row?.n).toBe(3);
    const left = (await db.query<{ n: number }>('select count(*)::int as n from anon_hits')).rows;
    expect(left[0]?.n).toBe(2);
  });
});
