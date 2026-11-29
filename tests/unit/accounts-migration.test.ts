// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

/*
 * Phase 18 Task A1 (decisions A1 to A7): migrations 0008, 0009 (the live owner page), 0010 (places), 0011
 * (profiles), 0012 (feedback guards), 0013 (the leaderboard), 0014 (the comment index), 0015 (the writer's
 * settings), 0016 (the owner's accounts) and 0021 (the security review) in PGlite. The app calls each function through
 * PostgREST as the anon role, or as the authenticated role with the account in the JWT. Here a small
 * `auth` schema stands in for Supabase Auth: `auth.uid()` reads the `sub` claim, as Supabase does.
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
];
const T = (name: string) => name.padEnd(43, '0');
const INSTALL = (name: string) => name.padEnd(22, '0');
/** A sync key of the shape that Vlo makes: 32 bytes in base64url. */
const KEY = T('sync-key');
const ALICE = '00000000-0000-4000-8000-00000000000a';
const BOB = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;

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
    select set_config('request.jwt.claim.sub', '', false);
    select set_config('request.headers', '', false);
    delete from app_feedback_blocks; delete from app_feedback; delete from app_pings; delete from sync_vaults; delete from app_owners;
    delete from sync_spaces; delete from usage_reports; delete from auth.users;
    delete from shares; delete from sprint_rooms;
    insert into auth.users (id, email, raw_app_meta_data) values
      ('${ALICE}', 'alice@example.com', '{"provider":"email"}'),
      ('${BOB}', 'bob@example.com', '{"provider":"google"}');
  `);
});

/** Runs SQL as the anon role, or as an account of the authenticated role. */
async function as<T>(who: string, sql: string, params: unknown[] = []): Promise<T[]> {
  const role = who === 'anon' ? 'anon' : 'authenticated';
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [who === 'anon' ? '' : who]);
  await db.exec(`set role ${role}`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

async function newSpace(token = T('space')): Promise<string> {
  const [row] = await as<{ id: string }>('anon', 'select public.create_sync_space($1) as id', [token]);
  if (!row) throw new Error('No space.');
  return row.id;
}

const putVault = (who: string, space: string, token = T('space')) =>
  as(who, 'select public.vault_put($1, $2, $3)', [space, token, KEY]);

const count = (who: string, install: string, device = 'phone', installed = false) =>
  as(who, "select public.daily_count($1, '0.1.0', $2, $3)", [install, device, installed]);

const feedback = (who: string, install: string, message = 'More fonts, please.', kind = 'idea') =>
  as<{ id: string }>(
    who,
    "select public.send_feedback($1, $2, $3, 4, '', '0.1.0', 'computer', 'settings') as id",
    [install, kind, message],
  );

/** Makes each message older by a minute, so the next one passes the pause of 30 seconds. */
const later = () => db.exec("update app_feedback set created_at = created_at - interval '1 minute'");

/**
 * The internet address that PostgREST gives the next requests. The client can write the first entries of
 * X-Forwarded-For, and the Supabase edge adds the true address at the end (migration 0021).
 */
const fromAddress = (ip: string, claimed = '10.0.0.1') =>
  db.query("select set_config('request.headers', $1, false)", [
    JSON.stringify({ 'x-forwarded-for': `${claimed}, ${ip}` }),
  ]);

describe('sync vaults (decision A1)', () => {
  test('an account saves and reads its own vault, and another account sees none of it', async () => {
    const space = await newSpace();
    await putVault(ALICE, space);
    const [mine] = await as<{ space_id: string; key: string }>(ALICE, 'select * from public.vault_get()');
    expect(mine).toMatchObject({ space_id: space, key: KEY });
    expect(await as(BOB, 'select * from public.vault_get()')).toEqual([]);
  });

  test('a vault needs the space token, a sign-in, and a key of the right shape', async () => {
    const space = await newSpace();
    await expect(putVault(ALICE, space, T('wrong'))).rejects.toThrow('unknown space');
    await expect(putVault('anon', space)).rejects.toThrow(/permission denied/);
    await expect(
      as(ALICE, 'select public.vault_put($1, $2, $3)', [space, T('space'), 'short']),
    ).rejects.toThrow('bad key');
  });

  test('a vault goes with its space, and vault_delete keeps the space', async () => {
    const space = await newSpace();
    await putVault(ALICE, space);
    await as(ALICE, 'select public.vault_delete()');
    expect((await db.query('select 1 from sync_spaces')).rows).toHaveLength(1);
    await putVault(ALICE, space);
    await as('anon', 'select public.delete_sync_space($1, $2)', [space, T('space')]);
    expect(await as(ALICE, 'select * from public.vault_get()')).toEqual([]);
  });

  test('delete_my_account removes the account, its space, vault, counts and feedback, and keeps other rows', async () => {
    const space = await newSpace();
    await putVault(ALICE, space);
    await count(ALICE, INSTALL('a'));
    await feedback(ALICE, INSTALL('a'));
    await count('anon', INSTALL('x'));
    await feedback('anon', INSTALL('x'), 'From a signed-out device.');
    await as(ALICE, 'select public.delete_my_account()');
    expect((await db.query('select id from auth.users')).rows).toEqual([{ id: BOB }]);
    expect((await db.query('select 1 from sync_spaces')).rows).toHaveLength(0);
    expect((await db.query('select install from app_pings')).rows).toEqual([{ install: INSTALL('x') }]);
    expect((await db.query('select install from app_feedback')).rows).toEqual([{ install: INSTALL('x') }]);
  });
});

describe('the daily count (decision A3)', () => {
  test('one row for each install and day, with the account of a signed-in device', async () => {
    await count('anon', INSTALL('a'));
    await count('anon', INSTALL('a'), 'tablet');
    await count(ALICE, INSTALL('a'), 'tablet', true);
    await count('anon', INSTALL('a'));
    const rows = (await db.query('select install, user_id, device, installed from app_pings')).rows;
    expect(rows).toEqual([{ install: INSTALL('a'), user_id: ALICE, device: 'phone', installed: false }]);
  });

  test('refuses an install id, a version or a device of the wrong shape', async () => {
    await expect(count('anon', 'short')).rejects.toThrow('bad install');
    await expect(count('anon', INSTALL('a'), 'fridge')).rejects.toThrow('bad device');
    await expect(
      as('anon', "select public.daily_count($1, 'x y', 'phone', false)", [INSTALL('a')]),
    ).rejects.toThrow('bad version');
  });

  test('the anon role cannot read the counts', async () => {
    await count('anon', INSTALL('a'));
    await expect(as('anon', 'select * from app_pings')).rejects.toThrow(/permission denied/);
    await expect(as(ALICE, 'select * from app_pings')).rejects.toThrow(/permission denied/);
  });

  test('the cleanup removes counts older than 400 days', async () => {
    await count('anon', INSTALL('a'));
    await db.query(
      "insert into app_pings (install, day, app_version, device) values ($1, vlo_today() - 401, '0.1.0', 'phone')",
      [INSTALL('b')],
    );
    expect((await db.query<{ n: number }>('select public.cleanup_pings() as n')).rows[0]?.n).toBe(1);
    await expect(as('anon', 'select public.cleanup_pings()')).rejects.toThrow(/permission denied/);
  });
});

describe('feedback (decision A5)', () => {
  test('takes a message from anyone, with the account of a signed-in writer', async () => {
    await feedback('anon', INSTALL('a'));
    await feedback(BOB, INSTALL('b'), 'It froze on export.', 'problem');
    const rows = (await db.query('select kind, user_id, status, rating from app_feedback order by kind'))
      .rows;
    expect(rows).toEqual([
      { kind: 'idea', user_id: null, status: 'new', rating: 4 },
      { kind: 'problem', user_id: BOB, status: 'new', rating: 4 },
    ]);
  });

  test('refuses an empty or long message, a bad kind or rating, and an 11th message in a day', async () => {
    await expect(feedback('anon', INSTALL('a'), '   ')).rejects.toThrow('empty message');
    await expect(feedback('anon', INSTALL('a'), 'x'.repeat(4001))).rejects.toThrow('message too large');
    await expect(feedback('anon', INSTALL('a'), 'Hi', 'spam')).rejects.toThrow('bad kind');
    await expect(
      as('anon', "select public.send_feedback($1, 'idea', 'Hi', 9, '', '0.1.0', 'phone', '')", [
        INSTALL('a'),
      ]),
    ).rejects.toThrow('bad rating');
    for (let i = 0; i < 10; i++) {
      await feedback('anon', INSTALL('a'), `Idea ${String(i)}`);
      await later();
    }
    await expect(feedback('anon', INSTALL('a'), 'Idea 10')).rejects.toThrow('feedback limit');
    await feedback('anon', INSTALL('b'), 'Idea 10');
  });

  test('takes a note to Sophie, and refuses a fast or a repeated message', async () => {
    await feedback('anon', INSTALL('a'), 'Thank you for Vlo.', 'note');
    await expect(feedback('anon', INSTALL('a'), 'Another note.', 'note')).rejects.toThrow(
      'feedback too fast',
    );
    await later();
    await expect(feedback('anon', INSTALL('a'), ' Thank you for Vlo. ', 'note')).rejects.toThrow(
      'feedback duplicate',
    );
    await feedback('anon', INSTALL('a'), 'Another note.', 'note');
    expect((await db.query('select kind from app_feedback')).rows).toEqual([
      { kind: 'note' },
      { kind: 'note' },
    ]);
  });

  test('counts an account on each of its devices, and an address across installs', async () => {
    for (let i = 0; i < 10; i++) {
      await feedback(BOB, INSTALL(`b${String(i)}`), `Idea ${String(i)}`);
      await later();
    }
    await expect(feedback(BOB, INSTALL('b-new'), 'Idea 10')).rejects.toThrow('feedback limit');
    await fromAddress('203.0.113.7');
    for (let i = 0; i < 20; i++) {
      await feedback('anon', INSTALL(`ip${String(i)}`), `Spam ${String(i)}`);
      await later();
    }
    await expect(feedback('anon', INSTALL('ip-new'), 'Spam 20')).rejects.toThrow('feedback limit');
    // A new first entry does not hide the address (migration 0021).
    await fromAddress('203.0.113.7', '192.0.2.99');
    await expect(feedback('anon', INSTALL('ip-new'), 'Spam 20')).rejects.toThrow('feedback limit');
    await fromAddress('198.51.100.1');
    await feedback('anon', INSTALL('ip-new'), 'Spam 20');
    // The key of an address is md5, never the address itself, and the clean-up removes it after 2 days.
    const keys = (await db.query<{ k: string }>('select distinct sender_key as k from app_feedback')).rows;
    expect(keys.map((r) => r.k)).not.toContain('203.0.113.7');
    await db.exec("update app_feedback set created_at = created_at - interval '3 days'");
    await db.query('select public.cleanup_pings()');
    expect((await db.query('select sender_key from app_feedback where sender_key is not null')).rows).toEqual(
      [],
    );
  });
});

describe('the owner page (decision A6)', () => {
  beforeEach(async () => {
    await db.query('insert into app_owners (user_id) values ($1)', [ALICE]);
  });

  test('only an owner reads the reports', async () => {
    expect((await as<{ ok: boolean }>(ALICE, 'select public.is_owner() as ok'))[0]?.ok).toBe(true);
    expect((await as<{ ok: boolean }>(BOB, 'select public.is_owner() as ok'))[0]?.ok).toBe(false);
    for (const sql of [
      'select public.owner_summary()',
      'select * from public.owner_daily(30)',
      'select * from public.owner_accounts()',
      'select * from public.owner_feedback()',
    ]) {
      await expect(as(BOB, sql)).rejects.toThrow('not owner');
      await expect(as('anon', sql)).rejects.toThrow(/permission denied/);
    }
  });

  test('the summary counts accounts, active devices, sync, feedback and weekly reports', async () => {
    await count('anon', INSTALL('a'), 'phone', true);
    await count(BOB, INSTALL('b'), 'computer');
    await db.query(
      "insert into app_pings (install, day, app_version, device) values ($1, vlo_today() - 10, '0.0.9', 'tablet')",
      [INSTALL('c')],
    );
    await putVault(BOB, await newSpace());
    await feedback('anon', INSTALL('a'));
    await as('anon', "select public.submit_usage('2026-W45', '0.1.0', $1::jsonb)", [
      JSON.stringify({
        features_used: ['board', 'backup'],
        templates_used: ['poetry'],
        words_added_band: '1-249',
      }),
    ]);
    const [row] = await as<{ s: Record<string, unknown> }>(ALICE, 'select public.owner_summary() as s');
    expect(row?.s).toMatchObject({
      accounts: 2,
      active_1d: 2,
      active_7d: 2,
      active_30d: 3,
      accounts_active_30d: 1,
      syncing: 1,
      installed: 1,
      devices: { phone: 1, computer: 1, tablet: 1 },
      feedback: { new: 1 },
      feedback_kinds: { idea: 1 },
      ratings: 1,
      reports: 1,
      features: { board: 1, backup: 1 },
      templates: { poetry: 1 },
      words: { '1-249': 1 },
    });
  });

  test('daily rows, accounts and feedback, and the owner sets a status and a note', async () => {
    await count(BOB, INSTALL('b'));
    const [sent] = await feedback(BOB, INSTALL('b'));
    const days = await as<{ devices: number; accounts: number; new_accounts: number }>(
      ALICE,
      'select * from public.owner_daily(7)',
    );
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toMatchObject({ devices: 1, accounts: 1, new_accounts: 2 });
    const people = await as<{ email: string; devices: number; feedback: number; provider: string }>(
      ALICE,
      'select * from public.owner_accounts()',
    );
    expect(people[0]).toMatchObject({
      email: 'bob@example.com',
      name: null,
      devices: 1,
      feedback: 1,
      provider: 'google',
    });
    await as(ALICE, "select public.owner_set_feedback($1, 'planned', 'In the next phase.')", [sent?.id]);
    await expect(as(ALICE, "select public.owner_set_feedback($1, 'lost', null)", [sent?.id])).rejects.toThrow(
      'bad status',
    );
    const [item] = await as<{ status: string; note: string; email: string }>(
      ALICE,
      'select * from public.owner_feedback()',
    );
    expect(item).toMatchObject({ status: 'planned', note: 'In the next phase.', email: 'bob@example.com' });
  });

  test('the owner blocks the sender of a message on each device and address, and unblocks it', async () => {
    await fromAddress('203.0.113.7');
    const [sent] = await feedback('anon', INSTALL('a'), 'Spam.');
    await later();
    await expect(as(BOB, 'select public.owner_block_sender($1, true)', [sent?.id])).rejects.toThrow(
      'not owner',
    );
    await as(ALICE, 'select public.owner_block_sender($1, true)', [sent?.id]);
    const [item] = await as<{ blocked: boolean }>(ALICE, 'select * from public.owner_feedback()');
    expect(item?.blocked).toBe(true);
    await expect(feedback('anon', INSTALL('a'), 'More spam.')).rejects.toThrow('feedback blocked');
    await expect(feedback('anon', INSTALL('other'), 'More spam.')).rejects.toThrow('feedback blocked');
    await fromAddress('198.51.100.1');
    await feedback('anon', INSTALL('other'), 'A real idea.');
    await later();
    await as(ALICE, 'select public.owner_block_sender($1, false)', [sent?.id]);
    await fromAddress('203.0.113.7');
    await feedback('anon', INSTALL('a'), 'Sorry.');
  });
});

/** A data URL that starts with the bytes of a WebP file (migration 0021). */
const PHOTO = `data:image/webp;base64,${Buffer.from('RIFF\0\0\0\0WEBPVP8 \0\0').toString('base64')}${'A'.repeat(100)}==`;
const md5 = (text: string) => createHash('md5').update(text).digest('hex');
const putProfile = (who: string, name: string, photo: string | null = null, bio = '') =>
  as(who, "select public.profile_put($1, ' Ada ', '', $2, $3)", [name, bio, photo]);

describe('profiles (migration 0011)', () => {
  test('an account saves and reads its own profile, and another account sees none of it', async () => {
    await putProfile(ALICE, '  Alice Lovelace ', PHOTO, 'Line one.\nLine two.');
    const [mine] = await as(ALICE, 'select name, called, pen_name, bio, photo from public.profile_get()');
    expect(mine).toEqual({
      name: 'Alice Lovelace',
      called: 'Ada',
      pen_name: '',
      bio: 'Line one.\nLine two.',
      photo: PHOTO,
    });
    expect(await as(BOB, 'select * from public.profile_get()')).toEqual([]);
    // A second save replaces the whole profile, so a null photo removes it.
    await putProfile(ALICE, 'Alice');
    expect(await as(ALICE, 'select name, photo from public.profile_get()')).toEqual([
      { name: 'Alice', photo: null },
    ]);
  });

  test('refuses an empty or long name, a control character, a large photo and the anon role', async () => {
    await expect(putProfile(ALICE, '   ')).rejects.toThrow('bad name');
    await expect(putProfile(ALICE, 'x'.repeat(81))).rejects.toThrow('bad name');
    await expect(putProfile(ALICE, 'Al\u0007ice')).rejects.toThrow('bad name');
    await expect(putProfile(ALICE, 'Alice', null, 'x'.repeat(1001))).rejects.toThrow('bad bio');
    await expect(putProfile(ALICE, 'Alice', 'data:image/png;base64,AAAA')).rejects.toThrow('bad photo');
    // The bytes must be those of the kind in the data URL (migration 0021).
    const html = Buffer.from('<svg onload=alert(1)>').toString('base64');
    await expect(putProfile(ALICE, 'Alice', `data:image/jpeg;base64,${html}`)).rejects.toThrow('bad photo');
    const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString('base64')}`;
    await putProfile(ALICE, 'Alice', jpeg);
    await expect(putProfile(ALICE, 'Alice', jpeg.replace('jpeg', 'webp'))).rejects.toThrow('bad photo');
    await expect(putProfile(ALICE, 'Alice', `data:image/jpeg;base64,${'A'.repeat(60000)}`)).rejects.toThrow(
      'bad photo',
    );
    await expect(putProfile('anon', 'Alice')).rejects.toThrow(/permission denied/);
    await expect(as(ALICE, 'select public.vlo_check_text($1, 5, false, $2)', ['a', 'b'])).rejects.toThrow(
      /permission denied/,
    );
  });

  test('the profile goes with its account, and the owner page shows the name', async () => {
    await db.query('insert into app_owners (user_id) values ($1)', [ALICE]);
    await putProfile(BOB, 'Bob Byron');
    const people = await as<{ email: string; name: string | null }>(
      ALICE,
      'select email, name from public.owner_accounts() order by email',
    );
    expect(people).toEqual([
      { email: 'alice@example.com', name: null },
      { email: 'bob@example.com', name: 'Bob Byron' },
    ]);
    await as(BOB, 'select public.delete_my_account()');
    expect((await db.query('select 1 from profiles')).rows).toHaveLength(0);
  });
});

const putSettings = (who: string, settings: unknown, at: number) =>
  as<{ saved: boolean }>(who, 'select public.writer_settings_put($1::jsonb, $2) as saved', [
    JSON.stringify(settings),
    at,
  ]);

describe("the writer's settings (migration 0015)", () => {
  test('an account keeps its own settings, and an older copy never replaces a newer one', async () => {
    const toolbar = { toolbar: ['bold', 'italic'], keys: { bold: 'Mod-Shift-b' } };
    expect(await putSettings(ALICE, toolbar, 200)).toEqual([{ saved: true }]);
    expect(await as(ALICE, 'select settings, changed_at from public.writer_settings_get()')).toEqual([
      { settings: toolbar, changed_at: 200 },
    ]);
    expect(await as(BOB, 'select * from public.writer_settings_get()')).toEqual([]);
    expect(await putSettings(ALICE, { toolbar: null, keys: {} }, 100)).toEqual([{ saved: false }]);
    expect(await putSettings(ALICE, { toolbar: null, keys: {} }, 300)).toEqual([{ saved: true }]);
    expect(await as(ALICE, 'select settings from public.writer_settings_get()')).toEqual([
      { settings: { toolbar: null, keys: {} } },
    ]);
  });

  test('refuses a value that is not an object, a large value and the anon role, and goes with the account', async () => {
    await expect(putSettings(ALICE, ['bold'], 1)).rejects.toThrow('bad settings');
    await expect(putSettings(ALICE, { x: 'y'.repeat(16000) }, 1)).rejects.toThrow('bad settings');
    await expect(putSettings(ALICE, {}, -1)).rejects.toThrow('bad time');
    await expect(putSettings('anon', {}, 1)).rejects.toThrow(/permission denied/);
    await putSettings(BOB, {}, 1);
    await as(BOB, 'select public.delete_my_account()');
    expect((await db.query('select 1 from writer_settings')).rows).toHaveLength(0);
  });
});

/** The UTC day in SQL, which every role may read. */
const TODAY = "(now() at time zone 'utc')::date";

describe('live words on the owner page (migration 0009)', () => {
  beforeEach(async () => {
    await db.query('insert into app_owners (user_id) values ($1)', [ALICE]);
  });

  /** A count with the words of the device's local day, its total words and its projects. */
  const words = (who: string, install: string, added: number, total: number, offset = 0) =>
    as(
      who,
      `select public.daily_count($1, '0.1.0', 'computer', false, ${TODAY} + ${String(offset)}, $2, $3, 2)`,
      [install, added, total],
    );

  test('a new count replaces the numbers of the day, and an old app keeps them', async () => {
    await words('anon', INSTALL('a'), 100, 5000);
    await words('anon', INSTALL('a'), 340, 5240);
    await count('anon', INSTALL('a'));
    const rows = (await db.query('select words, words_total, projects from app_pings')).rows;
    expect(rows).toEqual([{ words: 340, words_total: 5240, projects: 2 }]);
  });

  test('refuses a day far from today and numbers out of range', async () => {
    await expect(words('anon', INSTALL('a'), 1, 1, 2)).rejects.toThrow('bad day');
    await expect(words('anon', INSTALL('a'), -1, 1)).rejects.toThrow('bad words');
    await expect(words('anon', INSTALL('a'), 1, 200_000_000)).rejects.toThrow('bad words');
  });

  test('two devices of one account count its words once, and each writer adds to the day', async () => {
    await words(BOB, INSTALL('b1'), 300, 9000);
    await words(BOB, INSTALL('b2'), 250, 9000);
    await words('anon', INSTALL('c'), 50, 700);
    const [today] = (
      await as<{ words: number; writers: number; devices: number }>(
        ALICE,
        'select * from public.owner_daily(3)',
      )
    ).slice(-1);
    expect(today).toMatchObject({ words: 350, writers: 2, devices: 3 });
    const [row] = await as<{ s: Record<string, unknown> }>(ALICE, 'select public.owner_summary() as s');
    expect(row?.s).toMatchObject({ now: 2, words_total: 9700, projects: 4 });
    const people = await as<{ email: string; words_30d: number; words_total: number; days_30d: number }>(
      ALICE,
      'select * from public.owner_accounts()',
    );
    expect(people.find((p) => p.email === 'bob@example.com')).toMatchObject({
      words_30d: 300,
      words_total: 9000,
      days_30d: 1,
    });
  });

  test("the owner's today sets the last day of the page", async () => {
    await words('anon', INSTALL('a'), 80, 80, 1);
    const days = await as<{ words: number }>(ALICE, `select * from public.owner_daily(2, ${TODAY} + 1)`);
    expect(days.map((d) => d.words)).toEqual([0, 80]);
    await expect(as(ALICE, `select * from public.owner_daily(2, ${TODAY} - 3)`)).rejects.toThrow('bad day');
  });
});

describe('places and signed-out visitors (migration 0010)', () => {
  beforeEach(async () => {
    await db.query('insert into app_owners (user_id) values ($1)', [ALICE]);
  });

  /** A count with a place, as the app sends it on the first count of a day. */
  const placed = (
    who: string,
    install: string,
    country: string,
    region: string | null,
    city: string | null,
  ) =>
    as(who, `select public.daily_count($1, '0.1.0', 'computer', false, ${TODAY}, 0, 0, 0, $2, $3, $4)`, [
      install,
      country,
      region,
      city,
    ]);
  const visitors = async () =>
    (await as<{ v: Record<string, unknown> }>(ALICE, 'select public.owner_visitors() as v'))[0]?.v;

  test('keeps the place of the day, and a value of the wrong shape becomes null', async () => {
    await placed('anon', INSTALL('a'), 'NZ', 'AUK', 'Auckland');
    await count('anon', INSTALL('a'));
    await placed('anon', INSTALL('b'), 'nz', 'AUK', 'Auckland');
    await placed('anon', INSTALL('c'), 'US', 'TOOLONG', 'San|Jose');
    const rows = (await db.query('select install, country, region, city from app_pings order by install'))
      .rows;
    expect(rows).toEqual([
      { install: INSTALL('a'), country: 'NZ', region: 'AUK', city: 'Auckland' },
      { install: INSTALL('b'), country: null, region: null, city: null },
      { install: INSTALL('c'), country: 'US', region: null, city: null },
    ]);
  });

  test('counts signed-out devices and the newest place of each device', async () => {
    await placed('anon', INSTALL('a'), 'NZ', 'AUK', 'Auckland');
    await placed('anon', INSTALL('b'), 'NZ', 'AUK', 'Auckland');
    await placed(BOB, INSTALL('c'), 'US', 'CA', 'San Jose');
    // A device that signed in on another day of the week is not signed out for the week. Its newest
    // place is from that day, because today's count has none.
    await count('anon', INSTALL('c'));
    await db.query(
      "insert into app_pings (install, day, user_id, app_version, device, country) values ($1, vlo_today() - 3, $2, '0.1.0', 'phone', 'FR')",
      [INSTALL('d'), BOB],
    );
    await count('anon', INSTALL('d'));
    expect(await visitors()).toEqual({
      signed_out_1d: 3,
      signed_out_7d: 2,
      signed_out_30d: 2,
      located: 4,
      countries: { FR: 1, NZ: 2, US: 1 },
      regions: { 'NZ-AUK': 2, 'US-CA': 1 },
      cities: { 'NZ|AUK|Auckland': 2, 'US|CA|San Jose': 1 },
    });
  });

  test('only an owner reads the visitors', async () => {
    await expect(as(BOB, 'select public.owner_visitors()')).rejects.toThrow('not owner');
    await expect(as('anon', 'select public.owner_visitors()')).rejects.toThrow(/permission denied/);
  });
});

test('each new function sets pg_temp last on its path, and no role reads a new table', async () => {
  const rows = (
    await db.query<{ name: string; config: string[] | null }>(
      "select p.proname as name, p.proconfig as config from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'",
    )
  ).rows;
  for (const row of rows) expect(row.config?.find((c) => c.startsWith('search_path='))).toMatch(/pg_temp$/);
  for (const table of [
    'app_owners',
    'sync_vaults',
    'app_pings',
    'app_feedback',
    'app_feedback_blocks',
    'profiles',
    'owner_log',
  ])
    for (const who of ['anon', ALICE])
      await expect(as(who, `select * from ${table}`)).rejects.toThrow(/permission denied/);
});

describe('the leaderboard (migration 0013)', () => {
  const CAROL = '00000000-0000-4000-8000-00000000000c';

  beforeEach(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'carol@example.com')", [CAROL]);
  });

  /** A count of words on a day, today in UTC unless the SQL of `day` says else, written straight to the table. */
  const ping = (user: string | null, install: string, words: number, day = TODAY) =>
    db.query(
      `insert into app_pings (install, day, user_id, app_version, device, words) values ($1, ${day}, $2, '0.1.0', 'computer', $3)`,
      [install, user, words],
    );

  const board = (who: string, period: string) =>
    as<{
      place: number;
      name: string;
      photo: string | null;
      photo_id: string | null;
      words: number;
      me: boolean;
    }>(who, `select * from public.leaderboard($1, ${TODAY})`, [period]);

  test('ranks the writers of a period by their words, and counts the devices of an account once', async () => {
    await as(ALICE, "select public.profile_put('Alice Lovelace', '', 'A. L. Quill', '', $1)", [PHOTO]);
    await as(BOB, "select public.profile_put('Bob Byron', 'Bobby', '', '', null)");
    await as(CAROL, "select public.profile_put('Carol Ann Duffy', '', '', '', null)");
    await ping(ALICE, INSTALL('a1'), 300);
    await ping(ALICE, INSTALL('a2'), 250);
    await ping(BOB, INSTALL('b'), 500);
    await ping(CAROL, INSTALL('c'), 0);
    // Last year, so no board of this year holds it.
    await ping(CAROL, INSTALL('c'), 9000, `date_trunc('year', ${TODAY})::date - 1`);
    // A device with no account is not on the board.
    await ping(null, INSTALL('d'), 800);

    expect(await board(ALICE, 'day')).toEqual([
      { place: 1, name: 'Bobby', photo: null, photo_id: null, words: 500, me: false },
      { place: 2, name: 'A. L. Quill', photo: PHOTO, photo_id: md5(PHOTO), words: 300, me: true },
    ]);
    expect((await board(BOB, 'year')).map((r) => [r.name, r.words, r.me])).toEqual([
      ['Bobby', 500, true],
      ['A. L. Quill', 300, false],
    ]);
  });

  test('a writer can leave the board and come back', async () => {
    await as(ALICE, "select public.profile_put('Alice', '', '', '', null)");
    await ping(ALICE, INSTALL('a'), 100);
    expect(await as(ALICE, 'select public.leaderboard_show() as on')).toEqual([{ on: true }]);
    expect(await as(ALICE, 'select public.leaderboard_show(false) as on')).toEqual([{ on: false }]);
    expect(await board(BOB, 'week')).toEqual([]);
    await as(ALICE, 'select public.leaderboard_show(true)');
    expect((await board(BOB, 'month')).map((r) => r.name)).toEqual(['Alice']);
    // An account with no profile is never on the board.
    expect(await as(CAROL, 'select public.leaderboard_show(true) as on')).toEqual([{ on: false }]);
  });

  test('a load brings a photo only when the device does not name its id (migration 0020)', async () => {
    await as(ALICE, "select public.profile_put('Alice', '', '', '', $1)", [PHOTO]);
    await ping(ALICE, INSTALL('a'), 100);
    const load = (have: string[]) =>
      as<{ photo: string | null; photo_id: string | null }>(
        BOB,
        `select photo, photo_id from public.leaderboard('day', ${TODAY}, $1)`,
        [have],
      );
    expect(await load([])).toEqual([{ photo: PHOTO, photo_id: md5(PHOTO) }]);
    expect(await load([md5(PHOTO)])).toEqual([{ photo: null, photo_id: md5(PHOTO) }]);
    await expect(load(Array.from({ length: 52 }, (_, i) => String(i)))).rejects.toThrow('bad photos');
  });

  test('counts at most 25,000 words for a writer on a day (migration 0021)', async () => {
    await as(ALICE, "select public.profile_put('Alice', '', '', '', null)");
    await ping(ALICE, INSTALL('a'), 1_000_000);
    await ping(ALICE, INSTALL('a'), 3000, `${TODAY} - 1`);
    expect((await board(BOB, 'day')).map((r) => r.words)).toEqual([25_000]);
    expect((await board(BOB, 'year')).map((r) => r.words)).toEqual([
      new Date().getUTCMonth() === 0 && new Date().getUTCDate() === 1 ? 25_000 : 28_000,
    ]);
  });

  test('refuses the anon role and a period that is not a day, a week, a month or a year', async () => {
    await expect(board(ALICE, 'decade')).rejects.toThrow('bad period');
    await expect(board('anon', 'day')).rejects.toThrow(/permission denied/);
  });
});

describe('the comment index (migration 0014)', () => {
  test('the comments of one link have an index by link and time', async () => {
    const rows = await db.query<{ indexdef: string }>(
      "select indexdef from pg_indexes where schemaname = 'public' and indexname = 'share_comments_share'",
    );
    expect(rows.rows[0]?.indexdef).toContain('(share_id, created_at)');
  });
});

describe("the owner's accounts (migration 0016)", () => {
  const add = (who: string, email: string, name = '') =>
    as<{ id: string }>(who, 'select public.owner_add_account($1, $2) as id', [email, name]);
  const edit = (who: string, id: string, email: string, name: string) =>
    as<{ ok: boolean }>(who, 'select public.owner_edit_account($1, $2, $3) as ok', [id, email, name]);
  const remove = (who: string, id: string) =>
    as<{ ok: boolean }>(who, 'select public.owner_delete_account($1) as ok', [id]);

  beforeEach(async () => {
    await db.query('insert into app_owners (user_id) values ($1)', [ALICE]);
    await db.exec(`insert into auth.identities (provider_id, user_id, identity_data, provider)
      values ('${ALICE}', '${ALICE}', '{"email":"alice@example.com"}', 'email'),
        ('g-bob', '${BOB}', '{"email":"bob@example.com"}', 'google')`);
  });

  test('only an owner adds, changes or deletes an account', async () => {
    await expect(add(BOB, 'carol@example.com')).rejects.toThrow('not owner');
    await expect(edit(BOB, ALICE, 'alice@example.com', '')).rejects.toThrow('not owner');
    await expect(remove(BOB, ALICE)).rejects.toThrow('not owner');
    await expect(add('anon', 'carol@example.com')).rejects.toThrow(/permission denied/);
    await expect(as(ALICE, "select public.vlo_check_email('a@b.co')")).rejects.toThrow(/permission denied/);
  });

  test('adds an account with an email sign-in and a profile, and refuses a bad or taken email', async () => {
    const [row] = await add(ALICE, '  Carol@Example.com ', 'Carol Ann');
    const carol = row?.id ?? '';
    const [user] = (
      await db.query<Record<string, unknown>>(
        'select email, aud, role, email_confirmed_at is not null as confirmed, raw_app_meta_data, confirmation_token from auth.users where id = $1',
        [carol],
      )
    ).rows;
    expect(user).toEqual({
      email: 'carol@example.com',
      aud: 'authenticated',
      role: 'authenticated',
      confirmed: true,
      raw_app_meta_data: { provider: 'email', providers: ['email'] },
      confirmation_token: '',
    });
    expect(
      (await db.query('select provider_id, provider from auth.identities where user_id = $1', [carol])).rows,
    ).toEqual([{ provider_id: carol, provider: 'email' }]);
    expect(
      (
        await as<{ name: string }>(ALICE, 'select name from public.owner_accounts() where id = $1', [carol])
      )[0]?.name,
    ).toBe('Carol Ann');
    await expect(add(ALICE, 'CAROL@example.com')).rejects.toThrow('email taken');
    await expect(add(ALICE, 'not an email')).rejects.toThrow('bad email');
    // With no name, the account has no profile.
    const [dan] = await add(ALICE, 'dan@example.com');
    expect((await db.query('select 1 from profiles where user_id = $1', [dan?.id])).rows).toHaveLength(0);
  });

  test('changes the email of an email sign-in and the name, and keeps the email of a Google account', async () => {
    await putProfile(ALICE, 'Alice');
    expect(await edit(ALICE, ALICE, 'ada@example.com', 'Ada')).toEqual([{ ok: true }]);
    expect(
      (
        await db.query("select email, raw_user_meta_data->>'email' as meta from auth.users where id = $1", [
          ALICE,
        ])
      ).rows,
    ).toEqual([{ email: 'ada@example.com', meta: 'ada@example.com' }]);
    expect(
      (
        await db.query("select identity_data->>'email' as email from auth.identities where user_id = $1", [
          ALICE,
        ])
      ).rows,
    ).toEqual([{ email: 'ada@example.com' }]);
    expect(await as(ALICE, 'select name from public.profile_get()')).toEqual([{ name: 'Ada' }]);
    await expect(edit(ALICE, ALICE, 'ada@example.com', '')).rejects.toThrow('bad name');
    await expect(edit(ALICE, BOB, 'robert@example.com', '')).rejects.toThrow('email locked');
    await expect(edit(ALICE, ALICE, 'bob@example.com', 'Ada')).rejects.toThrow('email taken');
    // A Google account gets a name with the same email.
    expect(await edit(ALICE, BOB, 'bob@example.com', 'Bob')).toEqual([{ ok: true }]);
    expect(await edit(ALICE, '00000000-0000-4000-8000-0000000000ff', 'x@example.com', '')).toEqual([
      { ok: false },
    ]);
  });

  test("deletes an account with its sign-ins, profile, sync, counts and feedback, but not the owner's own", async () => {
    const space = await newSpace();
    await putVault(BOB, space);
    await putProfile(BOB, 'Bob');
    await putSettings(BOB, {}, 1);
    await count(BOB, INSTALL('b'));
    await feedback(BOB, INSTALL('b'));
    await expect(remove(ALICE, ALICE)).rejects.toThrow('own account');
    expect(await remove(ALICE, BOB)).toEqual([{ ok: true }]);
    for (const table of [
      'auth.users where id = $1',
      'auth.identities where user_id = $1',
      'profiles where user_id = $1',
      'sync_vaults where user_id = $1',
      'writer_settings where user_id = $1',
    ])
      expect((await db.query(`select 1 from ${table}`, [BOB])).rows).toHaveLength(0);
    expect((await db.query('select 1 from sync_spaces where id = $1', [space])).rows).toHaveLength(0);
    expect((await db.query('select 1 from app_pings')).rows).toHaveLength(0);
    expect((await db.query('select 1 from app_feedback')).rows).toHaveLength(0);
    expect(await remove(ALICE, BOB)).toEqual([{ ok: false }]);
  });

  test('owner_log records each change of the owner by ids only (migration 0021)', async () => {
    await db.exec('delete from owner_log');
    const [carol] = await add(ALICE, 'carol@example.com', 'Carol');
    await edit(ALICE, carol?.id ?? '', 'cara@example.com', 'Carol');
    const [message] = await feedback(BOB, INSTALL('b'));
    await as(ALICE, 'select public.owner_block_sender($1, true)', [message?.id]);
    await remove(ALICE, carol?.id ?? '');
    await expect(remove(BOB, ALICE)).rejects.toThrow('not owner');
    const log = (
      await db.query<{ owner: string; action: string; target: string | null; detail: unknown }>(
        'select owner, action, target, detail from owner_log order by id',
      )
    ).rows;
    expect(log).toEqual([
      { owner: ALICE, action: 'add account', target: carol?.id, detail: {} },
      { owner: ALICE, action: 'edit account', target: carol?.id, detail: { email: true, name: false } },
      { owner: ALICE, action: 'block sender', target: BOB, detail: { feedback: message?.id } },
      { owner: ALICE, action: 'delete account', target: carol?.id, detail: {} },
    ]);
    await expect(as(ALICE, "select public.vlo_owner_log('x', null)")).rejects.toThrow(/permission denied/);
  });
});
