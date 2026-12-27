import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isHello, readBatch, takeBatch, type Batch } from '@/features/buddy/relay';
import { createProject } from '@/features/library/projects';
import { db } from '@/lib/db';

/* Design 8.5: the buddy page takes the counts that the extension gives, and nothing else. */

const ORIGIN = 'https://vlo-eight.vercel.app';
const batch: Batch = {
  id: 'b1',
  words: { '2026-12-26': 12, '2026-12-27': 30 },
  chars: { '2026-12-26': 60, '2026-12-27': 170 },
  keys: 240,
};
const message = (data: unknown, origin = ORIGIN) => new MessageEvent('message', { data, origin });

describe('readBatch', () => {
  it('takes a batch of the extension from the page origin', () => {
    expect(readBatch(message({ source: 'vlo-extension', type: 'batch', ...batch }), ORIGIN)).toEqual(batch);
    // The first version of the extension sends no characters.
    const first = { id: batch.id, words: batch.words, keys: batch.keys };
    expect(readBatch(message({ source: 'vlo-extension', type: 'batch', ...first }), ORIGIN)).toEqual({
      ...batch,
      chars: {},
    });
  });

  it('hears the hello of the extension, from the page origin only', () => {
    const hello = { source: 'vlo-extension', type: 'hello' };
    expect(isHello(message(hello), ORIGIN)).toBe(true);
    expect(isHello(message(hello, 'https://example.com'), ORIGIN)).toBe(false);
    expect(isHello(message({ ...hello, source: 'vlo-page' }), ORIGIN)).toBe(false);
    expect(isHello(message(null), ORIGIN)).toBe(false);
  });

  it('refuses another origin, another source and a wrong shape', () => {
    const data = { source: 'vlo-extension', type: 'batch', ...batch };
    expect(readBatch(message(data, 'https://example.com'), ORIGIN)).toBeNull();
    expect(readBatch(message({ ...data, source: 'vlo-page' }), ORIGIN)).toBeNull();
    expect(readBatch(message({ ...data, words: { yesterday: 4 } }), ORIGIN)).toBeNull();
    expect(readBatch(message({ ...data, words: { '2026-12-27': 1.5 } }), ORIGIN)).toBeNull();
    expect(readBatch(message({ ...data, chars: { '2026-12-27': -1 } }), ORIGIN)).toBeNull();
    expect(readBatch(message({ ...data, keys: -1 }), ORIGIN)).toBeNull();
    expect(readBatch(message({ ...data, id: '' }), ORIGIN)).toBeNull();
    expect(readBatch(message('hello'), ORIGIN)).toBeNull();
  });

  it('cuts counts that are too large, so a batch that waited many days still goes through', () => {
    const data = { source: 'vlo-extension', type: 'batch', ...batch, words: { '2026-12-27': 25_001 } };
    expect(readBatch(message({ ...data, keys: 500_000 }), ORIGIN)).toEqual({
      id: 'b1',
      words: { '2026-12-27': 25_000 },
      chars: batch.chars,
      keys: 100_000,
    });
  });
});

describe('takeBatch', () => {
  beforeEach(async () => {
    await db.open();
  });
  afterEach(async () => {
    await db.delete();
    localStorage.clear();
  });

  it('writes each day once, by the day of the keys, even when the batch comes twice', async () => {
    const { project } = await createProject({ title: 'Salt', templates: ['novel'] });
    expect(await takeBatch(batch, project.id)).toBe(true);
    expect(await takeBatch(batch, project.id)).toBe(true);
    const settings = (await db.projects.get(project.id))?.settings;
    expect(settings?.elsewhereByDay).toEqual(batch.words);
    expect(settings?.charsByDay).toEqual(batch.chars);
  });

  it('writes a batch once also when a second buddy tab gets it', async () => {
    const { project } = await createProject({ title: 'Salt', templates: ['novel'] });
    expect(await takeBatch(batch, project.id)).toBe(true);
    // A second tab has the same localStorage: it finds the id there.
    expect(localStorage.getItem('vlo:buddy-batches')).toContain('b1');
    expect(await takeBatch({ ...batch }, project.id)).toBe(true);
    expect((await db.projects.get(project.id))?.settings.elsewhereByDay).toEqual(batch.words);
  });

  it('keeps the batch for later when there is no home project', async () => {
    expect(await takeBatch(batch, null)).toBe(false);
    expect(await takeBatch(batch, 'gone')).toBe(false);
    expect(localStorage.getItem('vlo:buddy-batches')).toBeNull();
  });
});
