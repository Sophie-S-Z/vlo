import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as Y from 'yjs';
import { collectBackup, importBackup } from '@/features/backup/backup';
import { DOC_SCHEMA } from '@/features/editor/docSchema';
import { writeItemText } from '@/features/editor/itemText';
import {
  blobKey,
  MAX_SYNC_FILE,
  openBlob,
  sealBlob,
  syncKeys,
  type RowsBlob,
  type SyncKeys,
  type TextBlob,
} from '@/features/sync/blobs';
import { BEFORE_SYNC } from '@/features/snapshots/snapshots';
import { cleanShared } from '@/features/buddy/shared';
import { cleanCareer } from '@/features/buddy/works';
import { syncOnce } from '@/features/sync/engine';
import type { Version } from '@/features/sync/merge';
import { readSpace, SYNC_META, type SyncSpace } from '@/features/sync/space';
import { clock } from '@/lib/clock';
import { fromBase64, newShareKey, toBase64 } from '@/lib/crypto';
import { db, type Project } from '@/lib/db';
import { itemDocName } from '@/lib/itemDocName';
import { docFromUpdate, encodeDoc, readItemUpdate, writeItemUpdate, YFRAGMENT } from '@/lib/ydocs';
import { FakeSyncRelay } from '../fixtures/syncRelay';
import { item, project, proseUpdate, updateOf } from './export-fixtures';

/* Plan Task I6 (roadmap F49, decisions R5 and R6, ADR 0008): a sync round on one device, against a fake relay. */

const relay = vi.hoisted(() => ({ fake: null as FakeSyncRelay | null }));
vi.mock('@/features/share/rpc', async (original) => ({
  ...(await original<typeof import('@/features/share/rpc')>()),
  rpc: (name: string, args: Record<string, unknown>) =>
    Promise.resolve().then(() => relay.fake?.call(name, args)),
}));

/** The file store (scaling fix 5): off unless a test turns it on, and full when a test says so. */
const store = vi.hoisted(() => ({ on: false, full: false }));
vi.mock('@/features/sync/files', async (original) => {
  const real = await original<typeof import('@/features/sync/files')>();
  const { ShareError } = await import('@/features/share/rpc');
  return {
    ...real,
    filesReady: () => store.on,
    putFile: (space: SyncSpace, key: string, sealed: { payload: string; iv: string }) =>
      Promise.resolve().then(() => {
        if (store.full) throw new ShareError('limit');
        relay.fake?.putFile({
          p_space: space.spaceId,
          p_token: space.token,
          p_device: space.deviceId,
          p_key: key,
          ...sealed,
        });
      }),
    getFile: (_space: SyncSpace, id: string) => Promise.resolve(relay.fake?.files.get(id) ?? null),
  };
});

const OTHER = 'device-other-0000000';
const TOKEN = 'space-token'.padEnd(43, '0');
let now = 1000;
let keys: SyncKeys;
let fake: FakeSyncRelay;
let spaceId: string;

const novel = (id = 'p1'): Project => ({
  ...project('novel'),
  id,
  aiMode: 'pen',
  createdAt: 0,
  updatedAt: 0,
});
const card = (id: string, title: string, projectId = 'p1') => ({
  id,
  projectId,
  title,
  x: 0,
  y: 0,
  color: 'sky',
});
async function space(): Promise<SyncSpace> {
  const record = await readSpace();
  if (!record) throw new Error('No sync record.');
  return record;
}

/** Puts a blob on the relay as the other device does. */
async function fromOther(name: string, blob: RowsBlob | TextBlob) {
  const sealed = await sealBlob(blob, keys);
  fake.call('sync_put', {
    p_space: spaceId,
    p_token: TOKEN,
    p_device: OTHER,
    p_key: await blobKey(keys, name),
    p_payload: sealed.payload,
    p_iv: sealed.iv,
  });
}
const rows = (versions: Version[], projectId = 'p1', schema = DOC_SCHEMA): RowsBlob => ({
  v: 1,
  schema,
  from: 'Phone',
  projectId,
  rows: versions,
});
const text = (itemId: string, doc: Y.Doc): TextBlob => ({
  v: 1,
  schema: DOC_SCHEMA,
  from: 'Phone',
  projectId: 'p1',
  itemId,
  update: toBase64(encodeDoc(doc)),
});

/** This device's blob of `name` on the relay, opened. */
async function mine(name: string) {
  const key = await blobKey(keys, name);
  const found = [...fake.spaces.values()][0]?.blobs.find((b) => b.key === key && b.device !== OTHER);
  return found ? openBlob(found, keys) : undefined;
}

const textOf = async (itemId: string) => (await db.itemTexts.get(itemId))?.text;

/** Adds words to the first paragraph of an item's Yjs text. */
function insert(doc: Y.Doc, at: number, words: string) {
  const paragraph = doc.getXmlFragment(YFRAGMENT).get(0) as Y.XmlElement;
  (paragraph.get(0) as Y.XmlText).insert(at, words);
}

beforeEach(async () => {
  await db.open();
  now = 1000;
  vi.spyOn(clock, 'now').mockImplementation(() => now);
  fake = new FakeSyncRelay();
  relay.fake = fake;
  spaceId = String(fake.call('create_sync_space', { p_token: TOKEN }));
  const { text: key } = await newShareKey();
  keys = await syncKeys(key);
  const record: SyncSpace = {
    spaceId,
    key,
    token: TOKEN,
    deviceId: 'device-this-00000000',
    deviceName: 'Laptop',
    cursor: '',
    pushedAt: 0,
    syncedAt: 0,
    blocked: false,
    names: {},
    resend: [],
  };
  await db.appMeta.put({ key: SYNC_META, value: record });
  await db.projects.add(novel());
  await db.items.bulkAdd([item('ch', 'chapter', 'One'), item('s1', 'scene', 'Harbour', 'ch')]);
  await writeItemUpdate('s1', proseUpdate(['The harbour.']), 0);
});

afterEach(async () => {
  store.on = false;
  store.full = false;
  await db.delete();
  for (const d of await indexedDB.databases())
    if (d.name?.startsWith('vlo-item-')) indexedDB.deleteDatabase(d.name);
});

describe('push', () => {
  test('the first push sends each project, each text and each research file up to 2 MB but no recording, then only changes', async () => {
    await db.cards.add(card('c1', 'Storm'));
    await db.research.bulkAdd([
      {
        id: 'r1',
        projectId: 'p1',
        name: 'Map',
        type: 'text/plain',
        size: 4,
        addedAt: 0,
        data: new Blob(['tide']),
      },
      {
        id: 'r2',
        projectId: 'p1',
        name: 'Film',
        type: 'video/mp4',
        size: MAX_SYNC_FILE + 1,
        addedAt: 0,
        data: new Blob(['x']),
      },
      {
        id: 'r3',
        projectId: 'p1',
        itemId: 's1',
        name: 'Where did you grow up?',
        type: 'audio/webm',
        size: 3,
        addedAt: 0,
        data: new Blob(['abc']),
      },
    ]);
    now = 2000;
    expect(await syncOnce()).toEqual({ pushed: 3, pulled: 0 });
    const blob = (await mine('rows:p1')) as RowsBlob;
    expect(blob.rows.map((v) => `${v.table}:${v.id}`).sort()).toEqual([
      'cards:c1',
      'items:ch',
      'items:s1',
      'projects:p1',
    ]);
    // A folder has no text. The large file and the recording of a memory stay on this device.
    expect(await mine('text:ch')).toBeUndefined();
    expect(await mine('file:r2')).toBeUndefined();
    expect(await mine('file:r3')).toBeUndefined();
    expect(
      docFromUpdate(fromBase64(((await mine('text:s1')) as TextBlob).update))
        .getXmlFragment(YFRAGMENT)
        .toJSON(),
    ).toContain('The harbour.');
    const file = (await mine('file:r1')) as RowsBlob;
    expect(new TextDecoder().decode(file.rows[0]?.row?.data as ArrayBuffer)).toBe('tide');
    expect((await space()).pushedAt).toBe(2000);

    now = 3000;
    expect((await syncOnce()).pushed).toBe(0);
    await db.cards.update('c1', { title: 'Calm' });
    await db.research.delete('r1');
    expect((await syncOnce()).pushed).toBe(1);
    const next = (await mine('rows:p1')) as RowsBlob;
    expect(next.rows.find((v) => v.id === 'c1')).toMatchObject({ at: 3000, row: { title: 'Calm' } });
    expect(next.rows.find((v) => v.id === 'r1')).toEqual({
      table: 'research',
      id: 'r1',
      at: 3000,
      seen: 1000,
    });
    // The file of a deleted research row leaves the relay.
    expect(await mine('file:r1')).toBeUndefined();
  });

  test('a device that joins again with its old id sends the deletes it made while it was away', async () => {
    // Before the sign-out, this device put project p2 on the relay.
    await db.projects.add(novel('p2'));
    await db.items.add({ ...item('s2', 'scene', 'Gulls'), projectId: 'p2' });
    await writeItemUpdate('s2', proseUpdate(['The gulls.']), 0);
    now = 2000;
    await syncOnce();
    expect(((await mine('rows:p2')) as RowsBlob).rows.some((v) => v.table === 'projects' && v.row)).toBe(
      true,
    );
    // Signed out, it deletes p2. On the next sign-in it joins with the same id and a new record.
    now = 3000;
    await db.transaction('rw', db.projects, db.items, async () => {
      await db.items.delete('s2');
      await db.projects.delete('p2');
    });
    await db.appMeta.put({ key: SYNC_META, value: { ...(await space()), pushedAt: 0, cursor: '' } });
    now = 4000;
    await syncOnce();
    const blob = (await mine('rows:p2')) as RowsBlob;
    expect(blob.rows.find((v) => v.table === 'projects' && v.id === 'p2')).toMatchObject({ at: 3000 });
    expect(blob.rows.find((v) => v.table === 'projects' && v.id === 'p2')?.row).toBeUndefined();
    expect(await mine('text:s2')).toBeUndefined();
  });

  test('a text too large for the relay stays here, but a rows blob too large stops the round', async () => {
    const { ShareError } = await import('@/features/share/rpc');
    const call = fake.call.bind(fake);
    let refuse = await blobKey(keys, 'text:s1');
    vi.spyOn(fake, 'call').mockImplementation((name, args) => {
      if (name === 'sync_put' && args.p_key === refuse) throw new ShareError('too-large');
      return call(name, args);
    });
    now = 2000;
    expect(await syncOnce()).toEqual({ pushed: 1, pulled: 0 });
    refuse = await blobKey(keys, 'rows:p1');
    await db.items.update('ch', { title: 'Two' });
    now = 3000;
    await expect(syncOnce()).rejects.toMatchObject({ kind: 'too-large' });
  });

  // Review Focus 3: a memoir real name goes to the relay only in sealed blobs.
  test('a real name in a person, a deleted word and a comment reaches the relay only sealed', async () => {
    await db.people.add({
      id: 'rosa',
      projectId: 'p1',
      label: 'Aunt',
      variants: [{ real: 'Rosa', alias: 'Maria' }],
    });
    await db.items.add(item('m1', 'scene', 'Letters', 'ch'));
    const deleted = { type: 'suggestion', attrs: { id: 's1', kind: 'delete', pass: 1, at: 1, by: '' } };
    const comment = { type: 'comment', attrs: { id: 'c1', text: 'Ask Teo first.', at: 1, by: '' } };
    await writeItemUpdate(
      'm1',
      updateOf(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Rosa', marks: [deleted] },
                { type: 'text', text: ' wrote.', marks: [comment] },
              ],
            },
          ],
        },
        'prose',
      ),
      0,
    );
    now = 2000;
    await syncOnce();
    const blobs = [...fake.spaces.values()].flatMap((s) => s.blobs);
    expect(blobs.length).toBeGreaterThan(0);
    // The bytes of each payload, since its base64 text can hold any three letters by chance.
    for (const b of blobs) expect(new TextDecoder().decode(fromBase64(b.payload))).not.toMatch(/Rosa|Teo/);
    // The sealed blobs hold both names, so the other devices get the whole memoir.
    expect(JSON.stringify(await mine('rows:p1'))).toContain('Rosa');
    const update = new TextDecoder().decode(fromBase64(((await mine('text:m1')) as TextBlob).update));
    expect(update).toContain('Rosa');
    expect(update).toContain('Ask Teo first.');
  });
});

describe('the authorship record (F54)', () => {
  test('each entry goes in the rows blob and comes back as the same row', async () => {
    const entry = {
      id: 'a1',
      projectId: 'p1',
      device: 'd'.repeat(64),
      seq: 0,
      at: 1,
      minutes: 1,
      typed: 12,
      pasted: 0,
      dictated: 0,
      ai: 0,
      deleted: 0,
      words: 3,
      prev: '',
      hash: 'h'.repeat(64),
      sig: 's'.repeat(128),
      key: { crv: 'P-256' as const, kty: 'EC' as const, x: 'x', y: 'y' },
    };
    await db.authorship.add(entry);
    now = 2000;
    await syncOnce();
    const rowsBlob = (await mine('rows:p1')) as RowsBlob;
    expect(rowsBlob.rows.find((v) => v.table === 'authorship')?.row).toEqual(entry);

    await db.authorship.clear();
    await fromOther(
      'rows:p1',
      rows([{ table: 'authorship', id: 'a2', at: 5000, row: { ...entry, id: 'a2' } }]),
    );
    now = 6000;
    await syncOnce();
    expect(await db.authorship.get('a2')).toEqual({ ...entry, id: 'a2' });
  });
});

describe('series (F59)', () => {
  test('a series and its shared entries go in a rows blob of their own, and come back from the other device', async () => {
    const series = { id: 's-tides', title: 'Tides', projectIds: ['p1'], styleSheet: [], updatedAt: 1 };
    const shared = {
      id: 'c-mira',
      projectId: 's-tides',
      kind: 'character' as const,
      name: 'Mira',
      aliases: [],
      order: 'a0',
      // A change at a scene (F65) goes with its entry.
      changes: [{ id: 'c1', itemId: 'i2', text: 'Loses her left eye.', leaves: true as const }],
    };
    await db.series.add(series);
    await db.codex.add(shared);
    now = 2000;
    await syncOnce();
    const blob = (await mine('rows:s-tides')) as RowsBlob;
    expect(blob.rows.map((v) => [v.table, v.row])).toEqual([
      ['codex', shared],
      ['series', series],
    ]);
    expect(((await mine('rows:p1')) as RowsBlob).rows.some((v) => v.id === 'c-mira')).toBe(false);

    const sheet = [{ use: 'gray', avoid: ['grey'] }];
    await fromOther(
      'rows:s-tides',
      rows([{ table: 'series', id: 's-tides', at: 5000, row: { ...series, styleSheet: sheet } }], 's-tides'),
    );
    now = 6000;
    await syncOnce();
    expect((await db.series.get('s-tides'))?.styleSheet).toEqual(sheet);
    expect(await db.codex.get('c-mira')).toEqual(shared);
  });
});

describe('the buddy (ADR 0025)', () => {
  test('the buddy goes in a rows blob of its own, and joins the copy of the other device', async () => {
    const mineNow = cleanShared({
      buddy: 'bunny',
      name: 'Clover',
      namedAt: 1,
      career: { earned: { 'work:bunny:0': 30 } },
    });
    await db.buddy.put({ id: 'buddy', ...mineNow });
    now = 2000;
    await syncOnce();
    const blob = (await mine('rows:buddy')) as RowsBlob;
    expect(blob.rows.map((v) => [v.table, v.row])).toEqual([['buddy', { id: 'buddy', ...mineNow }]]);

    const theirs = { ...mineNow, career: cleanCareer({ earned: { 'work:bunny:0': 30, gift: 5 } }) };
    await fromOther(
      'rows:buddy',
      rows([{ table: 'buddy', id: 'buddy', at: 1500, row: { id: 'buddy', ...theirs } }], 'buddy'),
    );
    now = 6000;
    await syncOnce();
    expect((await db.buddy.get('buddy'))?.career.earned).toEqual({ 'work:bunny:0': 30, gift: 5 });
  });
});

describe('sources (F64)', () => {
  test('a source goes in the rows blob, and an edit from the other device comes back', async () => {
    const source = {
      id: 'src1',
      projectId: 'p1',
      key: 'marlow2019',
      type: 'book' as const,
      authors: [{ family: 'Marlow', given: 'Ada' }],
      title: 'Night Ferry',
      year: '2019',
    };
    await db.sources.add(source);
    now = 2000;
    await syncOnce();
    const blob = (await mine('rows:p1')) as RowsBlob;
    expect(blob.rows.find((v) => v.table === 'sources')?.row).toEqual(source);

    const edited = { ...source, pages: '12–14' };
    await fromOther('rows:p1', rows([{ table: 'sources', id: 'src1', at: 5000, row: edited }]));
    now = 6000;
    await syncOnce();
    expect(await db.sources.get('src1')).toEqual(edited);
  });
});

describe('item versions (F55)', () => {
  test('each version goes in a blob of its own, and comes back as the same row', async () => {
    const version = {
      id: 'v1',
      projectId: 'p1',
      itemId: 's1',
      name: 'Darker ending',
      createdAt: 1,
      updatedAt: 1,
      state: proseUpdate(['The storm wins.']),
      text: 'The storm wins.',
    };
    await db.itemVersions.add(version);
    now = 2000;
    await syncOnce();
    // The rows blob stays small: the version's state is only in its own blob.
    const rowsBlob = (await mine('rows:p1')) as RowsBlob;
    expect(rowsBlob.rows.some((v) => v.table === 'itemVersions')).toBe(false);
    const own = (await mine('version:v1')) as RowsBlob;
    expect([...(own.rows[0]?.row?.state as Uint8Array)]).toEqual([...version.state]);

    // The other device gets it, with its Yjs state as bytes.
    await db.itemVersions.clear();
    await fromOther(
      'version:v2',
      rows([{ table: 'itemVersions', id: 'v2', at: 5000, row: { ...version, id: 'v2' } }]),
    );
    now = 6000;
    await syncOnce();
    const got = await db.itemVersions.get('v2');
    expect(ArrayBuffer.isView(got?.state)).toBe(true);
    // The bytes can come from another realm in the test database, so they compare as a list.
    expect({ ...got, state: [...(got?.state ?? [])] }).toEqual({
      ...version,
      id: 'v2',
      state: [...version.state],
    });
  });

  test('a delete of the item there takes its versions and their blobs here, and revives none', async () => {
    const version = (id: string) => ({
      id,
      projectId: 'p1',
      itemId: 's1',
      name: id,
      createdAt: 1,
      updatedAt: 1,
      state: proseUpdate(['Calm.']),
      text: 'Calm.',
    });
    await db.itemVersions.bulkAdd([version('v1'), version('v2')]);
    now = 2000;
    await syncOnce();
    expect(await mine('version:v1')).not.toBeUndefined();

    // v2 changed here after the change that the other device's delete of it saw.
    now = 3000;
    await db.itemVersions.update('v2', { name: 'Renamed' });
    await fromOther(
      'rows:p1',
      rows([
        { table: 'items', id: 's1', at: 4000 },
        { table: 'itemVersions', id: 'v2', at: 4000, seen: 1000 },
      ]),
    );
    now = 5000;
    await syncOnce();
    expect(await db.itemVersions.count()).toBe(0);
    expect(await mine('version:v1')).toBeUndefined();
    expect(await mine('version:v2')).toBeUndefined();
  });
});

describe('images in the text (Phase 16, decision G7)', () => {
  const image = (id: string, size: number, bytes = 'jpeg') => ({
    id,
    projectId: 'p1',
    type: 'image/jpeg',
    size,
    width: 40,
    height: 30,
    addedAt: 0,
    data: new Blob([bytes], { type: 'image/jpeg' }),
  });

  test('each image up to 2 MB goes in a sealed blob of its own, and a larger one stays here', async () => {
    await db.images.bulkAdd([image('g1', 4), image('g2', MAX_SYNC_FILE + 1)]);
    now = 2000;
    await syncOnce();
    const rowsBlob = (await mine('rows:p1')) as RowsBlob;
    expect(rowsBlob.rows.some((v) => v.table === 'images')).toBe(false);
    const own = (await mine('image:g1')) as RowsBlob;
    expect(own.rows[0]).toMatchObject({ table: 'images', id: 'g1', row: { width: 40, height: 30 } });
    expect(new TextDecoder().decode(own.rows[0]?.row?.data as ArrayBuffer)).toBe('jpeg');
    expect(await mine('image:g2')).toBeUndefined();
    // The relay sees no image bytes.
    for (const b of [...fake.spaces.values()].flatMap((space) => space.blobs))
      expect(new TextDecoder().decode(fromBase64(b.payload))).not.toContain('jpeg');
  });

  test('the other device gets the image bytes, and a delete there removes it here', async () => {
    const { data, ...info } = image('g3', 4, 'bytes');
    await fromOther(
      'image:g3',
      rows([
        {
          table: 'images',
          id: 'g3',
          at: 5000,
          row: { ...info, data: toBase64(new TextEncoder().encode('bytes')) },
        },
      ]),
    );
    now = 6000;
    await syncOnce();
    const got = await db.images.get('g3');
    expect(got).toMatchObject(info);
    expect(new TextDecoder().decode(got?.data as ArrayBuffer)).toBe(await data.text());

    await fromOther('rows:p1', rows([{ table: 'images', id: 'g3', at: 7000, seen: 5000 }]));
    now = 8000;
    await syncOnce();
    expect(await db.images.get('g3')).toBeUndefined();
  });

  test("the daily sweep's deletes stay on this device, and its own copy leaves the relay", async () => {
    const { sweepImages } = await import('@/features/images/images');
    const DAY = 24 * 60 * 60 * 1000;
    await db.images.add(image('g4', 4));
    now = 2000;
    await syncOnce();
    expect(await mine('image:g4')).not.toBeUndefined();
    // No text holds g4. The first sweep notes it, and the sweep a day later removes it.
    now = 2000 + DAY;
    expect(await sweepImages('p1')).toBe(0);
    now = 2000 + 2 * DAY;
    expect(await sweepImages('p1')).toBe(1);
    // No delete entry: the other devices keep their copy, since their texts may still hold it.
    expect(await db.syncClock.get('images:g4')).toBeUndefined();
    await syncOnce();
    // This device's blob of the image leaves the relay, so the space keeps its room.
    expect(await mine('image:g4')).toBeUndefined();
  });

  test('the sweep keeps an image that came from another device', async () => {
    const { sweepImages } = await import('@/features/images/images');
    const DAY = 24 * 60 * 60 * 1000;
    const { data, ...info } = image('g5', 4, 'bytes');
    await fromOther(
      'image:g5',
      rows([
        {
          table: 'images',
          id: 'g5',
          at: 1500,
          row: { ...info, data: toBase64(new Uint8Array(await data.arrayBuffer())) },
        },
      ]),
    );
    now = 2000;
    await syncOnce();
    expect(await db.images.get('g5')).toBeDefined();
    // The snapshots of the other device may hold it, and they never come here.
    now = 2000 + DAY;
    await sweepImages('p1');
    now = 2000 + 2 * DAY;
    expect(await sweepImages('p1')).toBe(0);
    expect(await db.images.get('g5')).toBeDefined();
  });
});

describe('pull', () => {
  test('rows merge by time, and a delete there removes the item, its text and a whole project here', async () => {
    await db.projects.add(novel('p2'));
    await db.cards.bulkAdd([card('c1', 'Mine'), card('c2', 'Mine'), card('c9', 'Gone with p2', 'p2')]);
    await db.items.add(item('s2', 'scene', 'Gulls', 'ch'));
    await writeItemUpdate('s2', proseUpdate(['Gulls.']), 0);
    await db.itemTexts.put({ itemId: 's2', projectId: 'p1', text: 'Gulls.', updatedAt: 0 });
    now = 2000;
    await syncOnce();
    expect(await mine('text:s2')).not.toBeUndefined();

    await fromOther(
      'rows:p1',
      rows([
        { table: 'cards', id: 'c1', at: 2000, row: card('c1', 'Theirs') },
        { table: 'cards', id: 'c2', at: 500, row: card('c2', 'Old') },
        { table: 'cards', id: 'c3', at: 100, row: card('c3', 'New') },
        { table: 'items', id: 's2', at: 2000 },
      ]),
    );
    // The delete of a project names each row of it that the other device had.
    await fromOther(
      'rows:p2',
      rows(
        [
          { table: 'projects', id: 'p2', at: 2000, seen: 1000 },
          { table: 'cards', id: 'c9', at: 2000, seen: 1000 },
        ],
        'p2',
      ),
    );
    now = 3000;
    const result = await syncOnce();
    expect(result).toMatchObject({ pushed: 0 });
    expect(result.pulled).toBe(5);
    expect((await db.cards.toArray()).map((c) => `${c.id} ${c.title}`).sort()).toEqual([
      'c1 Theirs',
      'c2 Mine',
      'c3 New',
    ]);
    expect(await db.items.get('s2')).toBeUndefined();
    expect(await textOf('s2')).toBeUndefined();
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(itemDocName('s2'));
    expect(await db.projects.get('p2')).toBeUndefined();
    expect(await mine('text:s2')).toBeUndefined();
    // The changes keep the other device's times. This device sends its merged rows once, so the relay
    // keeps them when the other device leaves, and then nothing.
    expect(await db.syncClock.get('cards:c1')).toMatchObject({ at: 2000, remote: true });
    expect((await syncOnce()).pushed).toBe(1);
    const sent = (await mine('rows:p1')) as RowsBlob;
    expect(sent.rows.find((v) => v.id === 'c1')).toMatchObject({ at: 2000, row: { title: 'Theirs' } });
    expect((await syncOnce()).pushed).toBe(0);
  });

  test('two texts edited apart merge with both edits, after a "Before sync" snapshot of this one', async () => {
    const base = proseUpdate(['The harbour.']);
    await db.items.add(item('s3', 'scene', 'Night', 'ch'));
    const local = docFromUpdate(base);
    insert(local, 12, ' Gulls.');
    await writeItemUpdate('s3', encodeDoc(local), 0);
    const other = docFromUpdate(base);
    insert(other, 0, 'Night. ');
    await fromOther('text:s3', text('s3', other));
    expect(await syncOnce()).toMatchObject({ pulled: 1 });
    expect(await textOf('s3')).toBe('Night. The harbour. Gulls.');
    expect((await db.items.get('s3'))?.wordCount).toBe(4);
    const snapshots = await db.snapshots.where('itemId').equals('s3').toArray();
    expect(snapshots.map((s) => [s.label, s.text])).toEqual([[BEFORE_SYNC, 'The harbour. Gulls.']]);

    // A text that only adds to this device's text needs no snapshot.
    Y.applyUpdate(other, encodeDoc(local));
    insert(other, 0, 'Late. ');
    await fromOther('text:s3', text('s3', other));
    await syncOnce();
    expect(await textOf('s3')).toBe('Late. Night. The harbour. Gulls.');
    expect(await db.snapshots.where('itemId').equals('s3').count()).toBe(1);

    // This device then keeps its own blob of the merged text, so the text stays when the other device leaves.
    await syncOnce();
    const sent = (await mine('text:s3')) as TextBlob;
    expect(new TextDecoder().decode(fromBase64(sent.update))).toContain('Late. ');
  });

  test('a newer row from the other device keeps the counts here and the words typed while the round ran', async () => {
    now = 2000;
    await syncOnce();
    await fromOther(
      'rows:p1',
      rows([
        {
          table: 'items',
          id: 's1',
          at: 7000,
          row: { ...item('s1', 'scene', 'Renamed', 'ch'), wordCount: 0 },
        },
      ]),
    );
    // The writer types while the round reads the relay.
    const call = fake.call.bind(fake);
    let typing = true;
    vi.spyOn(fake, 'call').mockImplementation(async (name, args) => {
      if (name === 'sync_list' && typing) {
        typing = false;
        const doc = docFromUpdate(await readItemUpdate('s1'));
        insert(doc, 12, ' More.');
        await writeItemUpdate('s1', encodeDoc(doc), now);
        await writeItemText({ id: 's1', projectId: 'p1' }, { text: 'The harbour. More.' }, 'prose');
      }
      return call(name, args);
    });
    now = 6000;
    await syncOnce();
    expect(await db.items.get('s1')).toMatchObject({ title: 'Renamed', wordCount: 3 });
    now = 8000;
    await syncOnce();
    const sent = (await mine('text:s1')) as TextBlob;
    expect(new TextDecoder().decode(fromBase64(sent.update))).toContain(' More.');
  });

  test('a delete loses to an edit here that it never saw, and the item moves out of its deleted folder', async () => {
    now = 2000;
    await syncOnce();
    now = 3000;
    await writeItemText({ id: 's1', projectId: 'p1' }, { text: 'The harbour.' }, 'prose');
    // The other device deleted the folder and its scene after it saw their rows of time 1000.
    await fromOther(
      'rows:p1',
      rows([
        { table: 'items', id: 'ch', at: 4000, seen: 1000 },
        { table: 'items', id: 's1', at: 4000, seen: 1000 },
      ]),
    );
    now = 5000;
    await syncOnce();
    expect(await db.items.get('ch')).toBeUndefined();
    expect(await db.items.get('s1')).toMatchObject({ parentId: null });
    expect(await textOf('s1')).toBe('The harbour.');
    expect(await db.syncClock.get('items:s1')).toMatchObject({ at: 5000 });
    expect((await db.syncClock.get('items:s1'))?.remote).toBeUndefined();
    now = 6000;
    await syncOnce();
    expect(((await mine('rows:p1')) as RowsBlob).rows).toContainEqual(
      expect.objectContaining({ table: 'items', id: 's1', at: 5000 }),
    );
    expect(await mine('text:s1')).toBeDefined();
  });

  test('a blob of a newer Vlo blocks the sync, and this device applies nothing', async () => {
    await fromOther(
      'rows:p1',
      rows([{ table: 'cards', id: 'c1', at: 2000, row: card('c1', 'Theirs') }], 'p1', DOC_SCHEMA + 1),
    );
    expect(await syncOnce()).toEqual({ pushed: 2, pulled: 0, blocked: 'newer-schema' });
    expect(await db.cards.count()).toBe(0);
    expect((await space()).cursor).toBe('');
  });

  test('a check with nothing new brings no blob again, and a changed blob comes once', async () => {
    await fromOther('rows:p1', rows([{ table: 'cards', id: 'c1', at: 2000, row: card('c1', 'First') }]));
    await syncOnce();
    const call = fake.call.bind(fake);
    const read: unknown[][] = [];
    vi.spyOn(fake, 'call').mockImplementation(async (name, args) => {
      const out = await call(name, args);
      if (name === 'sync_list') read.push(out as unknown[]);
      return out;
    });
    await syncOnce();
    expect(read).toEqual([[]]);
    await fromOther('rows:p1', rows([{ table: 'cards', id: 'c1', at: 3000, row: card('c1', 'Second') }]));
    await syncOnce();
    expect(read.slice(1).map((page) => page.length)).toEqual([1]);
    expect(await db.cards.get('c1')).toMatchObject({ title: 'Second' });
  });

  test('a read starts 30 seconds before the cursor, so a put that commits late still arrives', async () => {
    await fromOther('rows:p1', rows([{ table: 'cards', id: 'c1', at: 2000, row: card('c1', 'First') }]));
    await syncOnce();
    const { cursor } = await space();
    expect(cursor).not.toBe('');
    // Two puts that commit after the read, with relay times from before it.
    const late = async (id: string, back: number) => {
      const sealed = await sealBlob(rows([{ table: 'cards', id, at: 2000, row: card(id, 'Late') }]), keys);
      [...fake.spaces.values()][0]?.blobs.push({
        device: OTHER,
        key: await blobKey(keys, `file:${id}`),
        ...sealed,
        updated_at: new Date(Date.parse(cursor) - back).toISOString(),
      });
    };
    await late('c2', 10_000);
    await late('c3', 40_000);
    await syncOnce();
    expect(await db.cards.get('c2')).toBeDefined();
    expect(await db.cards.get('c3')).toBeUndefined();
  });
});

describe('a backup with Replace', () => {
  test('the text of the backup wins over the newer text that the other device sends again', async () => {
    await db.itemTexts.put({ itemId: 's1', projectId: 'p1', text: 'The harbour.', updatedAt: 0 });
    const backup = await collectBackup('p1', { music: false });
    now = 2000;
    await syncOnce();
    // The other device adds words to the text of the backup, and this device takes them.
    const other = docFromUpdate(await readItemUpdate('s1'));
    insert(other, 12, ' Gulls.');
    await fromOther('text:s1', text('s1', other));
    now = 3000;
    await syncOnce();
    expect(await textOf('s1')).toBe('The harbour. Gulls.');

    now = 4000;
    await importBackup(backup, 'replace');
    expect(await textOf('s1')).toBe('The harbour.');
    // The other device sends its whole text again, as it does at its next edit.
    await fromOther('text:s1', text('s1', other));
    now = 5000;
    await syncOnce();
    expect(await textOf('s1')).toBe('The harbour.');
    expect(
      docFromUpdate(await readItemUpdate('s1'))
        .getXmlFragment(YFRAGMENT)
        .toJSON(),
    ).not.toContain('Gulls.');
    // The text that this device sent takes the restore to the other device too.
    Y.applyUpdate(other, fromBase64(((await mine('text:s1')) as TextBlob).update));
    expect(other.getXmlFragment(YFRAGMENT).toJSON()).not.toContain('Gulls.');
  });
});

describe('the file store (scaling fix 5, ADR 0014)', () => {
  const image = (id: string) => ({
    id,
    projectId: 'p1',
    type: 'image/jpeg',
    size: 4,
    width: 40,
    height: 30,
    addedAt: 0,
    data: new Blob(['jpeg'], { type: 'image/jpeg' }),
  });
  const relayBlob = async (name: string) => {
    const key = await blobKey(keys, name);
    return [...fake.spaces.values()][0]?.blobs.find((b) => b.key === key);
  };
  const imageFromOther = async () => {
    const { data, ...info } = image('g1');
    const sealed = await sealBlob(
      rows([
        {
          table: 'images',
          id: 'g1',
          at: 1500,
          row: { ...info, data: toBase64(new Uint8Array(await data.arrayBuffer())) },
        },
      ]),
      keys,
    );
    fake.putFile({
      p_space: spaceId,
      p_token: TOKEN,
      p_device: OTHER,
      p_key: await blobKey(keys, 'image:g1'),
      ...sealed,
    });
  };

  test('an image goes to the store, and the relay keeps only its id and the rows', async () => {
    store.on = true;
    await db.images.add(image('g1'));
    now = 2000;
    await syncOnce();
    const row = await relayBlob('image:g1');
    expect(row?.payload).toMatch(/^[0-9a-f-]{36}$/);
    const sealed = fake.files.get(row?.payload ?? '');
    expect(sealed).toBeDefined();
    const own = (await openBlob({ payload: sealed ?? '', iv: row?.iv ?? '' }, keys)) as RowsBlob;
    expect(own.rows[0]).toMatchObject({ table: 'images', id: 'g1' });
    expect(await mine('rows:p1')).toMatchObject({ projectId: 'p1' });
    expect(fake.files.size).toBe(1);
  });

  test('the other device gets a file from the store', async () => {
    store.on = true;
    await imageFromOther();
    now = 2000;
    await syncOnce();
    expect(new TextDecoder().decode((await db.images.get('g1'))?.data as ArrayBuffer)).toBe('jpeg');
  });

  test('a build with no store skips a file in the store, and the rest still syncs', async () => {
    await imageFromOther();
    await fromOther('rows:p1', rows([{ table: 'cards', id: 'c1', at: 1500, row: card('c1', 'Storm') }]));
    now = 2000;
    await syncOnce();
    expect(await db.images.get('g1')).toBeUndefined();
    expect(await db.cards.get('c1')).toBeDefined();
  });

  test('a device that gets the store reads from the start once, so a file that it skipped arrives', async () => {
    await imageFromOther();
    now = 2000;
    await syncOnce();
    expect(await db.images.get('g1')).toBeUndefined();
    store.on = true;
    now = 3000;
    await syncOnce();
    expect(new TextDecoder().decode((await db.images.get('g1'))?.data as ArrayBuffer)).toBe('jpeg');
    // After that one read, a check with nothing new brings no blob again.
    const call = fake.call.bind(fake);
    const read: unknown[][] = [];
    vi.spyOn(fake, 'call').mockImplementation(async (name, args) => {
      const out = await call(name, args);
      if (name === 'sync_list') read.push(out as unknown[]);
      return out;
    });
    now = 4000;
    await syncOnce();
    expect(read).toEqual([[]]);
  });

  test('a full store keeps the image on this device, and the text still syncs', async () => {
    store.on = true;
    store.full = true;
    await db.images.add(image('g1'));
    now = 2000;
    await expect(syncOnce()).resolves.toMatchObject({ pulled: 0 });
    expect(await relayBlob('image:g1')).toBeUndefined();
    expect(await mine('text:s1')).toMatchObject({ itemId: 's1' });
  });
});
