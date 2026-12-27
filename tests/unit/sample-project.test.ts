import { yXmlFragmentToProseMirrorRootNode } from '@tiptap/y-tiptap';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { poemDataFromDoc, poemDataToText } from '@/features/editor/poemText';
import { editorSchemas } from '@/features/import/tree';
import { createSampleProject, SAMPLE_POEM } from '@/features/onboarding/sample';
import { db } from '@/lib/db';
import { docFromUpdate, readItemUpdate, YFRAGMENT } from '@/lib/ydocs';

/* Phase 21 Task 3: a sample project to look around in. */

beforeEach(async () => {
  await db.open();
});
afterEach(async () => {
  await db.delete();
  for (const d of await indexedDB.databases())
    if (d.name?.startsWith('vlo-item-')) indexedDB.deleteDatabase(d.name);
});

test('the sample has a chapter of about 300 words, a poem and two board cards', async () => {
  const { projectId, firstItemId } = await createSampleProject();
  expect((await db.projects.get(projectId))?.title).toBe('Sample: The Lighthouse');
  const items = await db.items.where('projectId').equals(projectId).toArray();
  const scene = items.find((i) => i.id === firstItemId);
  expect(scene?.kind).toBe('scene');
  expect(scene?.wordCount).toBeGreaterThanOrEqual(250);
  expect(scene?.wordCount).toBeLessThanOrEqual(350);
  expect(items.filter((i) => i.kind === 'poem')).toHaveLength(1);
  const cards = await db.cards.where('projectId').equals(projectId).toArray();
  expect(cards).toHaveLength(2);
  expect(cards.some((c) => c.itemId === firstItemId)).toBe(true);
});

test('the poem keeps every space, indent and stanza break after a load', async () => {
  expect(SAMPLE_POEM).toMatch(/^ {4}\S/m);
  expect(SAMPLE_POEM).toContain('\n\n');
  const { projectId } = await createSampleProject();
  const poem = (await db.items.where('projectId').equals(projectId).toArray()).find((i) => i.kind === 'poem');
  if (!poem) throw new Error('The sample has no poem.');
  const doc = docFromUpdate(await readItemUpdate(poem.id));
  const node = yXmlFragmentToProseMirrorRootNode(doc.getXmlFragment(YFRAGMENT), editorSchemas.poem);
  expect(poemDataToText(poemDataFromDoc(node))).toBe(SAMPLE_POEM);
  expect((await db.itemTexts.get(poem.id))?.text).toBe(SAMPLE_POEM);
});

test('the sample adds no words to the writing of today', async () => {
  const { projectId } = await createSampleProject();
  expect((await db.projects.get(projectId))?.settings.wordsByDay ?? {}).toEqual({});
});
