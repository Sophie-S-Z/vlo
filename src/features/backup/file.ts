import JSZip from 'jszip';
import * as Y from 'yjs';
import { isPoemForm } from '@/features/craft/forms';
import { isDate } from '@/features/timeline/dates';
import { cleanShared, isEmptyBuddy, type SharedBuddy } from '@/features/buddy/shared';
import { DOC_SCHEMA, docSchema } from '@/features/editor/docSchema';
import { cleanAnchor, cleanItemId } from '@/features/editor/format/itemLink';
import { cleanParagraphStyles } from '@/features/editor/format/paragraphStyles';
import { cleanPageSetup } from '@/features/editor/format/pageSetup';
import { BOOK_TEXTS } from '@/features/book/book';
import { buildExportDoc, exportFileName } from '@/features/export/build';
import { toMarkdown } from '@/features/export/markdown';
import { imagesOf } from '@/features/export/model';
import { holdsText, TEMPLATE_ORDER } from '@/features/library/templates';
import { IMAGE_TYPES } from '@/features/images/resize';
import {
  BackupError,
  checkOrder,
  checkRows,
  count,
  DAMAGED,
  fail,
  id,
  ID,
  isObject,
  list,
  optionalText,
  text,
  type Json,
} from './check';
import { checkCodex, checkViews, ids } from './views';
import {
  CHAPTER_STYLES,
  CITE_STYLES,
  MAX_BOOK_TEXT,
  MAX_ITEM_TARGET,
  MAX_LABELS,
  MAX_PACKET_TEXT,
  MAX_NOTE,
  MAX_VERSION_NAME,
  SCENE_BREAKS,
  SCRIPT_STYLES,
  TRIMS,
} from '@/lib/db';
import type {
  AudioFile,
  AuthorshipEntry,
  CiteStyle,
  CodexEntry,
  ImageFile,
  ResearchFile,
  Item,
  ItemKind,
  ItemRole,
  ItemText,
  ItemVersion,
  Project,
  ScriptStyle,
  Series,
  Session,
  Snapshot,
  Status,
  StyleRule,
  Template,
  ViewRows,
} from '@/lib/db';

/*
 * The full-project backup file (spec section 9, plan Task B8). One `.vlo.zip` holds:
 * - `project.json`: every Dexie row of the project, without the binary parts;
 * - `items/<id>.yjs`: each item's Yjs update, which is the text itself;
 * - `items/<id>.md`: a readable copy of each item, for a writer who has no Vlo at hand;
 * - `snapshots/<id>.yjs`: the Yjs update of each snapshot;
 * - `versions/<id>.yjs`: the Yjs state of each named version of an item;
 * - `music/<id>`: each of the writer's music files, only when the writer asks for them;
 * - `research/<id>`: each research file of the project. A clipping has no file: its text is in the row.
 * - `images/<id>`: each image in the text (Phase 16), as Vlo stores it.
 * Version 2 (Phase 3) adds the rows of the template views to `project.json`. Version 3 gives the project a
 * list of templates (`templates`) in place of one `template`. Version 4 (Phase 8) adds the Codex rows and
 * the research files, so an older build refuses the file and never drops them. Version 5 (Phase 11) adds the
 * named versions of items. Version 6 adds the authorship record. Version 7 adds the book's series (F59): its
 * row (`series`) and its shared Codex entries (`seriesCodex`). Version 8 adds the Script template, its
 * `script` items and their script lines (F63). Version 9 adds the sources (`sources`), the citations in the
 * text and the citation style (F64). Version 10 adds the changes of Codex entries at scenes (`changes`,
 * F65). Version 11 adds the continuity marks that the writer kept (`settings.continuity`, F66). Version 12 adds the story date of a scene (`storyDate`, F67). Version 13 adds the
 * images in the text (`images`, Phase 16). Version 14 adds the Essay, Article and Research paper templates
 * and the guide, the word range, the role and the working title switch of a section (Phase 17). A version 14
 * file can also hold the word target of an item (`target`, Phase 19); an older build keeps the row and skips
 * the target. Version 15 adds the Comedy template. Version 16 adds the paragraph styles of the project
 * (`settings.paragraphStyles`, Phase 19, Task E2). Version 17 adds the links between items in the text and
 * the `links` and `headings` of each text copy (Phase 19, Task F1). A version 17 file can also hold the
 * page setup (`settings.pageSetup`, Phase 19, Task F3); an older build keeps it and shows its own pages.
 * It can also hold the note and the date that the writer gave to a snapshot or a version, and the pin of a
 * snapshot (ADR 0017). An older build keeps them and shows the true save time.
 * It can also hold the words from writing pages (`settings.elsewhereByDay`, Phase 22); an older build keeps
 * them and counts only the words in Vlo.
 * Vlo still reads versions 1 to 16.
 * The reader trusts nothing in the file: it checks each row and each update before Vlo stores them.
 */

const BACKUP_FORMAT = 'vlo-backup';
/** Raise it when the file layout changes in a way that an older build cannot read. */
export const BACKUP_VERSION = 17;
export const BACKUP_EXTENSION = '.vlo.zip';

export type MusicInfo = Omit<AudioFile, 'data'>;

export interface BackupMusic {
  info: MusicInfo;
  data: ArrayBuffer;
}

export type ResearchInfo = Omit<ResearchFile, 'data'>;

export interface BackupResearch {
  info: ResearchInfo;
  /** The file. A clipping has none. */
  data?: ArrayBuffer;
}

export type ImageInfo = Omit<ImageFile, 'data'>;

export interface BackupImage {
  info: ImageInfo;
  data: ArrayBuffer;
}

/** A project, all its rows and all its text, as the backup file holds them. */
export interface Backup {
  createdAt: number;
  project: Project;
  items: Item[];
  snapshots: Snapshot[];
  /** The named versions of items that are not in the editor (F55). */
  versions: ItemVersion[];
  sessions: Session[];
  /** The authorship record of each device (F54). */
  authorship: AuthorshipEntry[];
  itemTexts: ItemText[];
  /** The Yjs update of each item that holds text, by item id. */
  updates: Map<string, Uint8Array>;
  music: BackupMusic[];
  research: BackupResearch[];
  /** The images in the text (Phase 16). */
  images: BackupImage[];
  /** Board cards, threads, life stages, poem orders, people and submissions (Phase 3), and the Codex. */
  views: ViewRows;
  /** The series of the book and its shared Codex entries (F59), when the book is in one. */
  series?: { row: Series; codex: CodexEntry[] };
  /** The writer's buddy (ADR 0027). An import joins it with the buddy on the device. */
  buddy?: SharedBuddy;
}

const KINDS: readonly ItemKind[] = ['part', 'chapter', 'scene', 'memory', 'poem', 'page', 'script', 'note'];
const STATUSES: readonly Status[] = ['idea', 'draft', 'revised', 'done'];
const TEMPLATE_IDS: readonly string[] = TEMPLATE_ORDER;
const AI_MODES = ['pen', 'reader', 'cowriter'];

/** The start of every backup file name of a project, before the date. */
export function backupNamePrefix(title: string): string {
  return `${exportFileName(title)} backup `;
}

/** The file name for a backup made on `date`, such as "Salt Year backup 2026-11-04.vlo.zip". */
export function backupFileName(title: string, date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${backupNamePrefix(title)}${day}${BACKUP_EXTENSION}`;
}

/** A snapshot or version row without its Yjs bytes, which go in their own file. */
function withoutState<T extends { state: Uint8Array }>(row: T): Omit<T, 'state'> {
  const copy: Partial<T> = { ...row };
  delete copy.state;
  return copy as Omit<T, 'state'>;
}

/** Writes the backup file. */
export async function writeBackup(backup: Backup): Promise<Uint8Array> {
  const zip = new JSZip();
  const manifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    docSchema: DOC_SCHEMA,
    createdAt: backup.createdAt,
    project: backup.project,
    items: backup.items,
    snapshots: backup.snapshots.map(withoutState),
    versions: backup.versions.map(withoutState),
    sessions: backup.sessions,
    authorship: backup.authorship,
    itemTexts: backup.itemTexts,
    music: backup.music.map((m) => m.info),
    research: backup.research.map((r) => r.info),
    images: backup.images.map((i) => i.info),
    ...backup.views,
    ...(backup.series ? { series: backup.series.row, seriesCodex: backup.series.codex } : {}),
    ...(backup.buddy ? { buddy: backup.buddy } : {}),
  };
  zip.file('project.json', JSON.stringify(manifest, null, 2));
  // The readable copy of an item points at each image file of the backup.
  const imageIds = new Set(backup.images.map((i) => i.info.id));
  for (const item of backup.items) {
    const update = backup.updates.get(item.id);
    if (!update) continue;
    zip.file(`items/${item.id}.yjs`, update);
    const readable = buildExportDoc({
      project: backup.project,
      items: backup.items,
      scope: { kind: 'item', itemId: item.id },
      updates: backup.updates,
    });
    const paths = new Map(
      readable.sections.flatMap((section) =>
        imagesOf(section.blocks)
          .filter((block) => imageIds.has(block.id))
          .map((block) => [block.id, `../images/${block.id}`] as const),
      ),
    );
    zip.file(`items/${item.id}.md`, toMarkdown(readable, paths));
  }
  for (const snapshot of backup.snapshots) zip.file(`snapshots/${snapshot.id}.yjs`, snapshot.state);
  for (const version of backup.versions) zip.file(`versions/${version.id}.yjs`, version.state);
  // Music is already compressed, so it goes in as it is.
  for (const { info, data } of backup.music) zip.file(`music/${info.id}`, data, { compression: 'STORE' });
  // Most research files are images, PDFs and audio, which are compressed already.
  for (const { info, data } of backup.research)
    if (data) zip.file(`research/${info.id}`, data, { compression: 'STORE' });
  // A JPEG or a PNG is compressed already.
  for (const { info, data } of backup.images) zip.file(`images/${info.id}`, data, { compression: 'STORE' });
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

// ---------------------------------------------------------------------------------------------------
// Reading. Each check names the part of the file that is wrong, so the writer can report it.

export { BackupError };

/**
 * Checks the project's templates. A backup of version 1 or 2 has one `template`; the check puts it in a
 * list, as the database upgrade to version 6 does.
 */
function checkTemplates(value: Json, what: string): void {
  if (value.templates === undefined) {
    const one = text(value, 'template', what);
    if (!TEMPLATE_IDS.includes(one)) fail(`${DAMAGED} ${what} has a wrong template.`);
    value.templates = [one];
    delete value.template;
  }
  const list = value.templates;
  if (
    !Array.isArray(list) ||
    list.length === 0 ||
    !list.every((t) => typeof t === 'string' && TEMPLATE_IDS.includes(t)) ||
    new Set(list).size !== list.length
  )
    fail(`${DAMAGED} ${what} has a wrong template.`);
  value.templates = TEMPLATE_ORDER.filter((t: Template) => (list as string[]).includes(t));
}

function checkProject(value: unknown): Project {
  if (!isObject(value)) fail(`${DAMAGED} It has no project.`);
  const what = 'The project';
  id(value, 'id', what);
  text(value, 'title', what);
  checkTemplates(value, what);
  if (!AI_MODES.includes(text(value, 'aiMode', what))) fail(`${DAMAGED} ${what} has a wrong aiMode.`);
  optionalText(value, 'authorName', what);
  count(value, 'createdAt', what);
  count(value, 'updatedAt', what);
  if (value.lastBackupAt !== undefined) count(value, 'lastBackupAt', what);
  const settings = value.settings;
  if (!isObject(settings)) fail(`${DAMAGED} ${what} has no settings.`);
  // At 0 minutes, a snapshot would follow each pause in the typing.
  if (count(settings, 'snapshotEveryMinutes', 'The project settings') < 1)
    fail(`${DAMAGED} The project settings are wrong.`);
  if (typeof settings.aliasAiRequests !== 'boolean' || typeof settings.streaksEnabled !== 'boolean')
    fail(`${DAMAGED} The project settings are wrong.`);
  if (!Array.isArray(settings.restDays) || !settings.restDays.every((d) => typeof d === 'number'))
    fail(`${DAMAGED} The project settings are wrong.`);
  for (const key of ['font', 'page', 'scene', 'language'])
    optionalText(settings, key, 'The project settings');
  // The net words and the net characters of each day.
  for (const byDay of [settings.wordsByDay, settings.charsByDay])
    if (
      byDay !== undefined &&
      !(
        isObject(byDay) &&
        Object.entries(byDay).every(
          ([day, n]) =>
            /^\d{4}-\d{2}-\d{2}$/.test(day) && typeof n === 'number' && Number.isInteger(n) && n !== 0,
        )
      )
    )
      fail(`${DAMAGED} The project settings are wrong.`);
  // The words from writing pages (Phase 22): whole and over 0, at most 25,000 on a day.
  const elsewhere = settings.elsewhereByDay;
  if (
    elsewhere !== undefined &&
    !(
      isObject(elsewhere) &&
      Object.entries(elsewhere).every(
        ([day, words]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(day) &&
          typeof words === 'number' &&
          Number.isInteger(words) &&
          words > 0 &&
          words <= 25_000,
      )
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  const labels = settings.labels;
  if (
    labels !== undefined &&
    !(
      Array.isArray(labels) &&
      labels.length <= MAX_LABELS &&
      labels.every(
        (l) =>
          isObject(l) &&
          typeof l.id === 'string' &&
          ID.test(l.id) &&
          typeof l.name === 'string' &&
          l.name.trim() !== '' &&
          typeof l.color === 'string',
      ) &&
      new Set(labels.map((l: Json) => l.id)).size === labels.length
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  const deadline = settings.deadline;
  if (
    deadline !== undefined &&
    !(
      isObject(deadline) &&
      typeof deadline.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(deadline.date) &&
      typeof deadline.words === 'number' &&
      Number.isInteger(deadline.words) &&
      deadline.words >= 1 &&
      (deadline.from === undefined ||
        (typeof deadline.from === 'number' && Number.isInteger(deadline.from) && deadline.from >= 0)) &&
      (deadline.since === undefined ||
        (typeof deadline.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(deadline.since)))
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  const challenge = settings.challenge;
  if (
    challenge !== undefined &&
    !(
      isObject(challenge) &&
      typeof challenge.month === 'string' &&
      /^\d{4}-\d{2}$/.test(challenge.month) &&
      typeof challenge.words === 'number' &&
      Number.isInteger(challenge.words) &&
      challenge.words >= 1
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  if (settings.scriptStyle !== undefined && !SCRIPT_STYLES.includes(settings.scriptStyle as ScriptStyle))
    fail(`${DAMAGED} The project settings are wrong.`);
  if (settings.citeStyle !== undefined && !CITE_STYLES.includes(settings.citeStyle as CiteStyle))
    fail(`${DAMAGED} The project settings are wrong.`);
  const continuity: unknown = settings.continuity;
  const texts = (value: unknown) => Array.isArray(value) && value.every((v) => typeof v === 'string');
  if (
    continuity !== undefined &&
    (typeof continuity !== 'object' ||
      continuity === null ||
      !texts((continuity as Json).words) ||
      !texts((continuity as Json).scenes))
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  const tracking = settings.tracking;
  if (
    tracking !== undefined &&
    !(
      isObject(tracking) &&
      typeof tracking.on === 'boolean' &&
      [1, 2, 3, 4, 5].includes(tracking.pass as number)
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  const packet = settings.packet;
  if (
    packet !== undefined &&
    !(
      isObject(packet) &&
      [packet.letter, packet.bio].every((t) => typeof t === 'string' && t.length <= MAX_PACKET_TEXT)
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  const book = settings.book;
  if (
    book !== undefined &&
    !(
      isObject(book) &&
      (TRIMS as readonly unknown[]).includes(book.trim) &&
      (CHAPTER_STYLES as readonly unknown[]).includes(book.chapter) &&
      (SCENE_BREAKS as readonly unknown[]).includes(book.sceneBreak) &&
      typeof book.dropCaps === 'boolean' &&
      typeof book.contents === 'boolean' &&
      BOOK_TEXTS.every((key) => typeof book[key] === 'string' && book[key].length <= MAX_BOOK_TEXT)
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  const styles: unknown = settings.paragraphStyles;
  if (
    styles !== undefined &&
    (!Array.isArray(styles) || cleanParagraphStyles(styles)?.length !== styles.length)
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  if (cleanPageSetup(settings.pageSetup) === null) fail(`${DAMAGED} The project settings are wrong.`);
  const followUp = settings.followUpDays;
  if (
    followUp !== undefined &&
    !(
      isObject(followUp) &&
      Object.values(followUp).every(
        (d) => typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 3650,
      )
    )
  )
    fail(`${DAMAGED} The project settings are wrong.`);
  return value as unknown as Project;
}

const ITEM_ROLES: readonly ItemRole[] = ['references'];

/** A word range: an object with a whole `min`, a whole `max`, or both, from 0. */
function isWordRange(value: unknown): boolean {
  if (!isObject(value)) return false;
  const ok = (n: unknown) => n === undefined || (typeof n === 'number' && Number.isInteger(n) && n >= 0);
  const range = value as Record<string, unknown>;
  return ok(range.min) && ok(range.max) && Object.keys(range).every((k) => k === 'min' || k === 'max');
}

/** The links of a text copy (Phase 19, Task F1): item ids, and headings with a text and an anchor. */
function isLinkIndex({ links, headings }: Json): boolean {
  const linksOk =
    links === undefined || (Array.isArray(links) && links.every((l) => cleanItemId(l) !== null));
  const headingsOk =
    headings === undefined ||
    (Array.isArray(headings) &&
      headings.every(
        (h) =>
          isObject(h) &&
          typeof h.text === 'string' &&
          (h.anchor === undefined || cleanAnchor(h.anchor) !== null),
      ));
  return linksOk && headingsOk;
}

function checkItems(rows: Json[], projectId: string): Item[] {
  const ids = new Set<string>();
  for (const row of rows) {
    const what = `The item “${typeof row.title === 'string' ? row.title : '?'}”`;
    const itemId = id(row, 'id', what);
    if (ids.has(itemId)) fail(`${DAMAGED} Two items share one id.`);
    ids.add(itemId);
    if (text(row, 'projectId', what) !== projectId) fail(`${DAMAGED} ${what} belongs to another project.`);
    if (row.parentId !== null) id(row, 'parentId', what);
    if (!KINDS.includes(text(row, 'kind', what) as ItemKind)) fail(`${DAMAGED} ${what} has a wrong kind.`);
    text(row, 'title', what);
    optionalText(row, 'synopsis', what);
    if (!STATUSES.includes(text(row, 'status', what) as Status))
      fail(`${DAMAGED} ${what} has a wrong status.`);
    checkOrder(text(row, 'order', what), what);
    count(row, 'wordCount', what);
    if (row.lineCount !== undefined) count(row, 'lineCount', what);
    if (row.craft !== undefined && typeof row.craft !== 'boolean')
      fail(`${DAMAGED} ${what} has a wrong Craft switch.`);
    if (row.form !== undefined && !isPoemForm(row.form)) fail(`${DAMAGED} ${what} has a wrong poem form.`);
    if (row.versionName !== undefined) {
      const versionName = text(row, 'versionName', what);
      if (versionName.trim() === '' || versionName.length > MAX_VERSION_NAME)
        fail(`${DAMAGED} ${what} has a wrong version name.`);
    }
    optionalText(row, 'labelId', what);
    if (row.storyDate !== undefined && !isDate(text(row, 'storyDate', what)))
      fail(`${DAMAGED} ${what} has a wrong story date.`);
    optionalText(row, 'guide', what);
    if (row.words !== undefined && !isWordRange(row.words))
      fail(`${DAMAGED} ${what} has a wrong word range.`);
    if (
      row.target !== undefined &&
      !(Number.isInteger(row.target) && Number(row.target) >= 1 && Number(row.target) <= MAX_ITEM_TARGET)
    )
      fail(`${DAMAGED} ${what} has a wrong word target.`);
    if (row.role !== undefined && !ITEM_ROLES.includes(row.role as ItemRole))
      fail(`${DAMAGED} ${what} has a wrong role.`);
    if (row.workingTitle !== undefined && row.workingTitle !== true)
      fail(`${DAMAGED} ${what} has a wrong working title switch.`);
    count(row, 'createdAt', what);
    count(row, 'updatedAt', what);
    if (row.memory !== undefined) {
      const memory = row.memory;
      if (!isObject(memory)) fail(`${DAMAGED} ${what} has a wrong memory.`);
      // An older backup can have no themes. The timeline reads them as a list.
      const themes = memory.themes;
      if (themes !== undefined && !(Array.isArray(themes) && themes.every((t) => typeof t === 'string')))
        fail(`${DAMAGED} ${what} has a wrong memory.`);
      for (const key of ['date', 'dateEnd', 'lifeStageId']) optionalText(memory, key, what);
    }
  }
  // Every parent is an item of the backup, and no item is its own ancestor.
  const parents = new Map(rows.map((row) => [row.id as string, row.parentId as string | null]));
  for (const [itemId, parentId] of parents) {
    if (parentId !== null && !parents.has(parentId))
      fail(`${DAMAGED} An item has a parent that is not in it.`);
    let step: string | null = parentId;
    for (let depth = 0; step !== null; depth += 1) {
      if (step === itemId || depth > parents.size) fail(`${DAMAGED} Its items form a loop.`);
      step = parents.get(step) ?? null;
    }
  }
  return rows as unknown as Item[];
}

/** Checks the note and the date that the writer gave to a snapshot or a version (ADR 0017). */
function checkEntry(row: Json, what: string): void {
  optionalText(row, 'note', what);
  if (typeof row.note === 'string' && row.note.length > MAX_NOTE)
    fail(`${DAMAGED} ${what} has a wrong note.`);
  if (row.shownAt !== undefined) count(row, 'shownAt', what);
}

/** Applies an update to a new document, and checks that this build can show it. */
function checkUpdate(update: Uint8Array, what: string): void {
  const doc = new Y.Doc();
  try {
    try {
      Y.applyUpdate(doc, update);
    } catch {
      fail(`${DAMAGED} Vlo cannot read the text of ${what}.`);
    }
    if (docSchema(doc) > DOC_SCHEMA)
      fail(
        'A newer version of Vlo made this backup. Reload Vlo to get the newest version, then import it again.',
      );
  } finally {
    doc.destroy();
  }
}

async function readEntry(zip: JSZip, path: string): Promise<Uint8Array | null> {
  const entry = zip.file(path);
  return entry ? entry.async('uint8array') : null;
}

/** Reads and checks a backup file. Throws a BackupError with words for the writer. */
export async function readBackup(bytes: Uint8Array): Promise<Backup> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    fail('This file is not a Vlo backup. A backup is a .vlo.zip file that Vlo made.');
  }
  const json = zip.file('project.json');
  if (!json) fail('This file is not a Vlo backup. A backup is a .vlo.zip file that Vlo made.');
  let manifest: unknown;
  try {
    manifest = JSON.parse(await json.async('string'));
  } catch {
    fail(DAMAGED);
  }
  if (!isObject(manifest) || manifest.format !== BACKUP_FORMAT)
    fail('This file is not a Vlo backup. A backup is a .vlo.zip file that Vlo made.');
  if (typeof manifest.version !== 'number' || manifest.version > BACKUP_VERSION)
    fail(
      'A newer version of Vlo made this backup. Reload Vlo to get the newest version, then import it again.',
    );

  const project = checkProject(manifest.project);
  const items = checkItems(list(manifest, 'items'), project.id);
  const itemIds = new Set(items.map((item) => item.id));

  const snapshotRows = checkRows<Omit<Snapshot, 'state'>>(
    list(manifest, 'snapshots'),
    project.id,
    'A snapshot',
    (row) => {
      id(row, 'id', 'A snapshot');
      if (!itemIds.has(id(row, 'itemId', 'A snapshot'))) fail(`${DAMAGED} A snapshot has no item.`);
      optionalText(row, 'label', 'A snapshot');
      count(row, 'createdAt', 'A snapshot');
      text(row, 'text', 'A snapshot');
      checkEntry(row, 'A snapshot');
      if (row.pinned !== undefined && row.pinned !== true) fail(`${DAMAGED} A snapshot has a wrong pin.`);
    },
  );
  const versionRows = checkRows<Omit<ItemVersion, 'state'>>(
    manifest.versions === undefined ? [] : list(manifest, 'versions'),
    project.id,
    'A version',
    (row) => {
      id(row, 'id', 'A version');
      if (!itemIds.has(id(row, 'itemId', 'A version'))) fail(`${DAMAGED} A version has no item.`);
      const name = text(row, 'name', 'A version');
      if (name.trim() === '' || name.length > MAX_VERSION_NAME)
        fail(`${DAMAGED} A version has a wrong name.`);
      count(row, 'createdAt', 'A version');
      count(row, 'updatedAt', 'A version');
      text(row, 'text', 'A version');
      checkEntry(row, 'A version');
    },
  );
  const sessions = checkRows<Session>(list(manifest, 'sessions'), project.id, 'A writing session', (row) => {
    id(row, 'id', 'A writing session');
    for (const key of ['startedAt', 'endedAt', 'wordsAdded', 'poemsAdded'])
      count(row, key, 'A writing session');
    if (row.target !== undefined) count(row, 'target', 'A writing session');
  });
  const authorship = checkRows<AuthorshipEntry>(
    manifest.authorship === undefined ? [] : list(manifest, 'authorship'),
    project.id,
    'An authorship entry',
    (row) => {
      const what = 'An authorship entry';
      id(row, 'id', what);
      for (const key of ['device', 'prev', 'hash', 'sig']) text(row, key, what);
      for (const key of ['seq', 'at', 'minutes', 'typed', 'pasted', 'dictated', 'ai', 'deleted', 'words'])
        count(row, key, what);
      if (row.key !== undefined && !isObject(row.key)) fail(`${DAMAGED} ${what} has a wrong device key.`);
    },
  );
  const itemTexts = checkRows<ItemText>(list(manifest, 'itemTexts'), project.id, 'A text copy', (row) => {
    if (!itemIds.has(id(row, 'itemId', 'A text copy'))) fail(`${DAMAGED} A text copy has no item.`);
    text(row, 'text', 'A text copy');
    count(row, 'updatedAt', 'A text copy');
    if (!isLinkIndex(row)) fail(`${DAMAGED} A text copy has wrong links.`);
  });
  const views = checkViews(manifest, project.id, itemIds);
  const stageIds = new Set(views.lifeStages.map((stage) => stage.id));
  for (const item of items) {
    const stage = item.memory?.lifeStageId;
    if (stage !== undefined && !stageIds.has(stage))
      fail(`${DAMAGED} A memory names a life stage that is not in it.`);
  }
  const musicRows = manifest.music === undefined ? [] : list(manifest, 'music');
  for (const row of musicRows) {
    id(row, 'id', 'A music file');
    text(row, 'name', 'A music file');
    text(row, 'type', 'A music file');
    for (const key of ['size', 'duration', 'addedAt']) count(row, key, 'A music file');
  }

  const researchRows = checkRows<ResearchInfo>(
    manifest.research === undefined ? [] : list(manifest, 'research'),
    project.id,
    'A research file',
    (row) => {
      id(row, 'id', 'A research file');
      text(row, 'name', 'A research file');
      text(row, 'type', 'A research file');
      for (const key of ['size', 'addedAt']) count(row, key, 'A research file');
      if (row.itemId !== undefined) id(row, 'itemId', 'A research file');
      const clip = row.clip;
      if (
        clip !== undefined &&
        (!isObject(clip) ||
          typeof clip.text !== 'string' ||
          (clip.url !== undefined && typeof clip.url !== 'string'))
      )
        fail(`${DAMAGED} A research clipping is wrong.`);
    },
  );

  const imageRows = checkRows<ImageInfo>(
    manifest.images === undefined ? [] : list(manifest, 'images'),
    project.id,
    'An image',
    (row) => {
      id(row, 'id', 'An image');
      if (!(IMAGE_TYPES as readonly unknown[]).includes(row.type))
        fail(`${DAMAGED} An image has a wrong type.`);
      for (const key of ['size', 'width', 'height', 'addedAt']) count(row, key, 'An image');
      if ((row.width as number) < 1 || (row.height as number) < 1)
        fail(`${DAMAGED} An image has a wrong size.`);
    },
  );

  const updates = new Map<string, Uint8Array>();
  for (const item of items) {
    const update = await readEntry(zip, `items/${item.id}.yjs`);
    if (update === null) {
      if (holdsText(project.templates, item.kind)) fail(`${DAMAGED} The text of “${item.title}” is missing.`);
      continue;
    }
    checkUpdate(update, `“${item.title}”`);
    updates.set(item.id, update);
  }
  const snapshots: Snapshot[] = [];
  for (const row of snapshotRows) {
    const state = await readEntry(zip, `snapshots/${row.id}.yjs`);
    if (state === null) fail(`${DAMAGED} A snapshot of an item is missing.`);
    checkUpdate(state, 'a snapshot');
    snapshots.push({ ...row, state });
  }
  const versions: ItemVersion[] = [];
  for (const row of versionRows) {
    const state = await readEntry(zip, `versions/${row.id}.yjs`);
    if (state === null) fail(`${DAMAGED} A version of an item is missing.`);
    checkUpdate(state, 'a version');
    versions.push({ ...row, state });
  }
  const music: BackupMusic[] = [];
  for (const row of musicRows) {
    const data = await readEntry(zip, `music/${row.id as string}`);
    if (data === null) fail(`${DAMAGED} The music file “${row.name as string}” is missing.`);
    // A copy that owns its whole buffer, because Vlo stores the ArrayBuffer itself.
    music.push({ info: row as unknown as MusicInfo, data: data.slice().buffer });
  }

  const research: BackupResearch[] = [];
  const researchIds = new Set<string>();
  for (const info of researchRows) {
    if (researchIds.has(info.id)) fail(`${DAMAGED} Two research files share one id.`);
    researchIds.add(info.id);
    if (info.clip) {
      research.push({ info });
      continue;
    }
    const data = await readEntry(zip, `research/${info.id}`);
    if (data === null) fail(`${DAMAGED} The research file “${info.name}” is missing.`);
    research.push({ info, data: data.slice().buffer });
  }

  const images: BackupImage[] = [];
  const imageIds = new Set<string>();
  for (const info of imageRows) {
    if (imageIds.has(info.id)) fail(`${DAMAGED} Two images share one id.`);
    imageIds.add(info.id);
    const data = await readEntry(zip, `images/${info.id}`);
    if (data === null) fail(`${DAMAGED} An image in the text is missing.`);
    if (data.byteLength !== info.size) fail(`${DAMAGED} An image in the text is damaged.`);
    images.push({ info, data: data.slice().buffer });
  }

  const buddy = manifest.buddy === undefined ? null : cleanShared(manifest.buddy);
  return {
    createdAt: typeof manifest.createdAt === 'number' ? manifest.createdAt : 0,
    project,
    items,
    snapshots,
    versions,
    sessions,
    authorship,
    itemTexts,
    updates,
    music,
    research,
    images,
    views,
    ...(manifest.series === undefined ? {} : { series: checkSeries(manifest, project.id) }),
    // A damaged buddy cleans to an empty one, which the import skips, so it never stops the writing.
    ...(buddy && !isEmptyBuddy(buddy) ? { buddy } : {}),
  };
}

function checkRule(rule: unknown): rule is StyleRule {
  return (
    isObject(rule) &&
    typeof rule.use === 'string' &&
    rule.use.trim() !== '' &&
    Array.isArray(rule.avoid) &&
    rule.avoid.every((a) => typeof a === 'string' && a.trim() !== '') &&
    (rule.note === undefined || typeof rule.note === 'string')
  );
}

/** The series of the book and its shared Codex entries (F59). */
function checkSeries(manifest: Json, projectId: string): { row: Series; codex: CodexEntry[] } {
  const row = manifest.series;
  const what = 'The series';
  if (!isObject(row)) fail(`${DAMAGED} ${what} is wrong.`);
  const seriesId = id(row, 'id', what);
  if (text(row, 'title', what).trim() === '') fail(`${DAMAGED} ${what} has no title.`);
  const books = ids(row, 'projectIds', what);
  if (!books.includes(projectId) || new Set(books).size !== books.length)
    fail(`${DAMAGED} ${what} has a wrong list of books.`);
  if (!Array.isArray(row.styleSheet) || !row.styleSheet.every(checkRule))
    fail(`${DAMAGED} ${what} has a wrong style sheet.`);
  count(row, 'updatedAt', what);
  const codex = checkCodex(manifest.seriesCodex === undefined ? [] : list(manifest, 'seriesCodex'), seriesId);
  return { row: row as unknown as Series, codex };
}
