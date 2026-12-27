import type { Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Transform } from '@tiptap/pm/transform';
import { ySyncPluginKey, yXmlFragmentToProseMirrorRootNode } from '@tiptap/y-tiptap';
import type * as Y from 'yjs';
import { flattenTree } from '@/features/binder/tree';
import { editorSchemas } from '@/features/import/tree';
import { projectDef, type EditorForm } from '@/features/library/templates';
import { takeSnapshot } from '@/features/snapshots/snapshots';
import { db, type Item } from '@/lib/db';
import { docFromUpdate, inBatches, readItemUpdate, YFRAGMENT } from '@/lib/ydocs';
import {
  exactWords,
  findMatches,
  queryPattern,
  replaceAll,
  replaceMatches,
  type FindMatch,
  type FindQuery,
} from './extensions/findReplace';
import { withoutNotes } from './format/notes';
import { docText } from './itemText';
import { leafText } from './leafText';
import { changeStoredDoc } from './storedDoc';

/*
 * Find and replace in the whole project (Phase 19, Task B4). The plain-text copy of each item shows at
 * once which items can match. The list then counts in the stored document of those items, as Replace all
 * does, so the two agree. Replace all changes the stored document of each item, after a snapshot of it,
 * and each tab that has the item open gets the change. The item in this editor changes in the editor, so
 * Undo there puts it back.
 */

/** The matches of one item, in binder order, with a line of context for the first few. */
export interface ProjectHit {
  item: Item;
  form: EditorForm;
  count: number;
  /** `nth` is the place of the match among the same exact words in the item, for `findWords`. */
  lines: readonly { before: string; match: string; after: string; nth: number }[];
}

/** The lines of context for each item. */
const MAX_LINES = 3;
/** The characters of context on each side of a match. */
const CONTEXT = 40;
/** Items that change at the same time. */
const BATCH = 8;

export const snapshotLabel = (query: FindQuery) => `Before replacing “${query.text}”`;

/** The item in this editor. */
export interface OpenText {
  editor: Editor;
  itemId: string;
}

/** A match with the text on each side of it in its paragraph or poem line. */
function lineOf(doc: ProseMirrorNode, match: FindMatch): ProjectHit['lines'][number] {
  const $from = doc.resolve(match.from);
  const before = doc.textBetween(Math.max($from.start(), match.from - CONTEXT), match.from, '', leafText);
  const after = doc.textBetween(match.to, Math.min($from.end(), match.to + CONTEXT), '', leafText);
  const nth = findMatches(doc, exactWords(match.text)).filter((m) => m.from < match.from).length;
  return { before, match: match.text, after, nth };
}

/**
 * The matches of the query in each item of the project that holds text. The item in this editor gives its
 * text as it is now, because its plain-text copy waits for a pause in typing.
 */
export async function findInProject(
  projectId: string,
  query: FindQuery,
  open: OpenText | null = null,
): Promise<ProjectHit[]> {
  const pattern = queryPattern(query);
  if (!pattern) return [];
  const [project, items, texts] = await Promise.all([
    db.projects.get(projectId),
    db.items.where('projectId').equals(projectId).toArray(),
    db.itemTexts.where('projectId').equals(projectId).toArray(),
  ]);
  if (!project) return [];
  const textOf = new Map(texts.map((t) => [t.itemId, t.text]));
  const def = projectDef(project);
  const live = open && !open.editor.isDestroyed ? open : null;
  // The plain-text copy shows at once which items can match. Its notes at the end are not the writing.
  const candidates = flattenTree(items).flatMap(({ item }) => {
    const form = def.editorKind(item.kind);
    if (!form) return [];
    pattern.lastIndex = 0;
    const may = item.id === live?.itemId || pattern.test(withoutNotes(textOf.get(item.id) ?? ''));
    return may ? [{ item, form }] : [];
  });
  const hits = await inBatches(candidates, async ({ item, form }): Promise<ProjectHit | null> => {
    const doc =
      item.id === live?.itemId
        ? live.editor.state.doc
        : yXmlFragmentToProseMirrorRootNode(
            docFromUpdate(await readItemUpdate(item.id)).getXmlFragment(YFRAGMENT),
            editorSchemas[form],
          );
    const matches = findMatches(doc, query);
    if (matches.length === 0) return null;
    const lines = matches.slice(0, MAX_LINES).map((match) => lineOf(doc, match));
    return { item, form, count: matches.length, lines };
  });
  return hits.filter((hit) => hit !== null);
}

/** The Yjs document of an editor. */
function ydocOf(editor: Editor): Y.Doc | null {
  return (ySyncPluginKey.getState(editor.state) as { doc?: Y.Doc } | undefined)?.doc ?? null;
}

/**
 * Replaces every match in the items, after a snapshot of each item that changes. Returns the number of
 * items and of matches that changed. `open` is the item in this editor.
 */
export async function replaceInProject(
  hits: readonly ProjectHit[],
  query: FindQuery,
  replacement: string,
  language: string | undefined,
  open: OpenText | null,
): Promise<{ items: number; matches: number }> {
  let items = 0;
  let matches = 0;
  const one = async ({ item, form }: ProjectHit) => {
    if (open?.itemId === item.id) {
      const ydoc = ydocOf(open.editor);
      if (open.editor.isDestroyed || !ydoc) return;
      await takeSnapshot(item, ydoc, docText(open.editor.state.doc, form), snapshotLabel(query));
      const count = replaceAll(open.editor, replacement, query);
      if (count > 0) [items, matches] = [items + 1, matches + count];
      return;
    }
    let count = 0;
    const changed = await changeStoredDoc(
      { item, form, ...(language ? { language } : {}) },
      (doc) => {
        const found = findMatches(doc, query);
        count = found.length;
        const tr = new Transform(doc);
        replaceMatches(tr, found, replacement, query);
        return tr;
      },
      snapshotLabel(query),
    );
    if (changed) [items, matches] = [items + 1, matches + count];
  };
  for (let i = 0; i < hits.length; i += BATCH) await Promise.all(hits.slice(i, i + BATCH).map(one));
  return { items, matches };
}
