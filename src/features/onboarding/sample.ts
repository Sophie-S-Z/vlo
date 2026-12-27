import type { JSONContent } from '@tiptap/core';
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap';
import * as Y from 'yjs';
import { updateItem } from '@/features/binder/items';
import { addCard } from '@/features/board/board';
import { gridPlaces } from '@/features/board/geometry';
import { docParts, writeItemText } from '@/features/editor/itemText';
import { parsePoemText, poemDataToJSON } from '@/features/editor/poemText';
import { editorSchemas } from '@/features/import/tree';
import { createProject, deleteProject, updateProjectSettings } from '@/features/library/projects';
import type { EditorForm } from '@/features/library/templates';
import { clock } from '@/lib/clock';
import { db, type Item } from '@/lib/db';
import { writeItemUpdate, YFRAGMENT } from '@/lib/ydocs';

/*
 * A sample project for a new writer to look around in (Phase 21 Task 3): a chapter, a poem and two board
 * cards. The welcome loads this file on first use, so it adds nothing to the main bundle. The writer
 * deletes the sample as any project.
 */

const SAMPLE_TITLE = 'Sample: The Lighthouse';

const CHAPTER = [
  'Mara climbed the hundred and twelve steps for the last time a little after four, when the light over the water had gone the color of weak tea. She counted them as she always had, under her breath, the way her father had taught her to count anything that mattered: slowly, and out loud only at the end.',
  'At the top, the lamp room smelled of brass polish and paraffin, though nobody had burned paraffin here in forty years. The lens sat in its cradle like a held breath. Tomorrow a van from the mainland would bring a man with a laptop. The man would teach the lens to wake by itself, and the island would not need her.',
  'She wound the clock anyway. She wrote the weather in the log in her small square hand: wind south-west, falling; sea moderate; visibility good. Under it, after a moment, she wrote: last entry. Then she crossed it out, because it was not true yet, and the log was not a place for things that were not true.',
  'The ferry passed at six. She watched its one green light slide along the dark edge of the bay and thought of all the boats she had never seen, the ones that went by in the night because the light was there and nothing happened. That was the job. Nothing happening, thousands of times, until it added up to a life.',
  'When the beam came on, she stood inside it for a second, as she had when she was a girl, and let it pass through her and out across the water. Somewhere a fisherman looked up and knew where he was.',
  'She went down the steps counting. At the bottom she said the number out loud.',
];

/** The sample poem. Its indents and its stanza break must come back unchanged in every format. */
export const SAMPLE_POEM = `The sea goes out
    and leaves its handwriting
        on the sand,
a line I almost read.

Stones, kelp, one blue rope,
    the gull's one word.
I keep the light
        for no one now,
    and still it turns.
`;

const CARDS = [
  { title: 'Mara keeps the light', note: 'The last night before the lens wakes by itself.' },
  { title: 'The man from the mainland', note: 'He comes tomorrow with a laptop. What does Mara show him?' },
];

/** Stores the text of an item as the editor does: its Yjs document, then its plain-text copy and counts. */
async function fill(item: Item, form: EditorForm, json: JSONContent): Promise<void> {
  const ydoc = prosemirrorJSONToYDoc(editorSchemas[form], json, YFRAGMENT);
  const update = Y.encodeStateAsUpdate(ydoc);
  ydoc.destroy();
  await writeItemUpdate(item.id, update, clock.now());
  await writeItemText(item, docParts(editorSchemas[form].nodeFromJSON(json), form), form);
}

/** Makes the sample project. Returns its id and the scene that opens first. */
export async function createSampleProject(): Promise<{ projectId: string; firstItemId: string }> {
  const { project, firstItemId } = await createProject({
    title: SAMPLE_TITLE,
    templates: ['novel', 'poetry'],
  });
  try {
    const items = await db.items.where('projectId').equals(project.id).toArray();
    const scene = items.find((i) => i.id === firstItemId);
    const poem = items.find((i) => i.kind === 'poem');
    if (!scene || !poem) throw new Error('The sample project has no scene or no poem.');
    await updateItem(scene.id, { title: 'The last night' });
    await updateItem(poem.id, { title: 'Low tide' });
    await fill(scene, 'prose', {
      type: 'doc',
      content: CHAPTER.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
    });
    await fill(poem, 'poem', poemDataToJSON(parsePoemText(SAMPLE_POEM)));
    // The sample is not the writer's work, so it adds no words to today's goal, streak or daily count.
    await updateProjectSettings(project.id, { wordsByDay: {}, charsByDay: {} });
    const places = gridPlaces(CARDS.length, 0);
    for (const [i, card] of CARDS.entries())
      await addCard(project.id, {
        ...card,
        x: places[i]?.x ?? 0,
        y: places[i]?.y ?? 0,
        ...(i === 0 ? { itemId: scene.id } : {}),
      });
  } catch (problem) {
    await deleteProject(project.id).catch(() => undefined);
    throw problem;
  }
  return { projectId: project.id, firstItemId };
}
