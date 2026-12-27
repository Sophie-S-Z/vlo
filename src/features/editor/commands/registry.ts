import type { Editor } from '@tiptap/core';
import {
  TextAlignCenter,
  TextAlignJustify,
  TextAlignStart,
  TextAlignEnd,
  ALargeSmall,
  ArrowRightToLine,
  AudioLines,
  Bot,
  BookA,
  BookMarked,
  BookUser,
  Asterisk,
  FilePenLine,
  Baseline,
  Bold,
  CheckCheck,
  CaseLower,
  CaseSensitive,
  CaseUpper,
  Clapperboard,
  CopyPlus,
  ClipboardType,
  Drum,
  Heading2,
  Heading3,
  Heading4,
  Highlighter,
  Hash,
  ScissorsLineDashed,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Keyboard,
  LetterText,
  Link,
  MessageSquareText,
  MessagesSquare,
  Mic,
  Palette,
  MoveDown,
  MoveUp,
  Music,
  Omega,
  Paintbrush,
  Parentheses,
  List,
  ListOrdered,
  ListTodo,
  Pilcrow,
  Printer,
  Quote,
  Replace,
  Redo2,
  RefreshCw,
  RemoveFormatting,
  Sigma,
  SlidersHorizontal,
  Speech,
  SpellCheck,
  SpellCheck2,
  ScanSearch,
  TextSearch,
  Blend,
  SquareSigma,
  Strikethrough,
  Subscript,
  Superscript,
  TextQuote,
  Type,
  Underline,
  Undo2,
  UnfoldVertical,
  UserRound,
  VenetianMask,
  type LucideIcon,
  WandSparkles,
  X,
  FileSymlink,
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Columns3,
  Grid2x2X,
  PanelTop,
  Rows3,
  Table,
  TableCellsMerge,
  TableCellsSplit,
} from 'lucide-react';
import type { Template } from '@/lib/db';
import { craftOf, setCraftLabels } from '@/features/craft/craftStore';
import { craftItemOf } from '@/features/craft/craftSwitch';
import { showsAliases } from '@/features/people/aliasPreview';
import { getNames, setShowAliases } from '@/features/people/nameStore';
import { getCodex, setShowCodexNames } from '@/features/codex/codexStore';
import { getLinks } from '@/features/links/linkStore';
import { getWritingPrefs, setWritingPrefs, SPACING, type SpacingKey } from '../writingPrefs';
import { MAX_HANGING_EM } from '../extensions/poem';
import { ROLE_LABELS, SCRIPT_LINE, SCRIPT_ROLES, type ScriptRole } from '../scriptRoles';
import { openFind, openPanel } from './editorBus';
import { isReading } from '../readAloud/reader';
import { canStyleCheck } from '../extensions/styleCheck';
import { canCheckGrammar } from '../extensions/grammar';
import { getGrammarPrefs, setGrammarOn } from '@/features/grammar/grammarPrefs';
import { canShowPartsOfSpeech } from '../extensions/partsOfSpeech';
import { getPosPrefs, setPosOn } from '@/features/pos/posPrefs';
import { rimshot } from '../rimshot';
import { getWriterTools } from '../writerTools';
import type { ParagraphStyle } from '../format/paragraphStyles';
import { findStyle, getParagraphStyles } from '../format/paragraphStyleStore';
import { styleAt, updateStyleToMatch } from '../paragraphStyleTools';
import { changesOf } from '../extensions/suggestion';
import { getTracking, saveTracking } from '../trackingStore';
import { swatchVar } from '../format/palette';
import { TEXT_CASES, type TextCase } from '../format/textCase';
import { paintKey } from '../extensions/paintFormat';
import { hasHeaderRow } from '../extensions/table';
import type { EditorForm } from '@/features/library/templates';

/*
 * Every editor tool, listed once. The toolbar, the selection menu, the / menu, the command menu (Mod-K)
 * and the shortcut sheet all read this list, so a tool has one name, one icon and one shortcut.
 */

export type { EditorForm };

/** Tools that open a small panel instead of acting at once. */
export type PanelId =
  | 'link'
  | 'font'
  | 'color'
  | 'highlight'
  | 'gradient'
  | 'type-play'
  | 'size'
  | 'spacing'
  | 'characters'
  | 'footnote'
  | 'math'
  | 'read-aloud'
  | 'speak'
  | 'memory'
  | 'person'
  | 'comment'
  | 'comments'
  | 'cite'
  | 'image'
  | 'table'
  | 'thesaurus'
  | 'style-new'
  | 'style-edit'
  | 'shortcuts';

export type CommandGroup =
  | 'history'
  | 'style'
  | 'color'
  | 'block'
  | 'align'
  | 'paragraph'
  | 'indent'
  | 'move'
  | 'insert'
  | 'table'
  | 'review'
  | 'names'
  | 'craft'
  | 'clear'
  | 'help';

export const GROUP_LABELS: Readonly<Record<CommandGroup, string>> = {
  history: 'Undo and redo',
  style: 'Text style',
  color: 'Font, color and size',
  block: 'Blocks',
  align: 'Alignment',
  paragraph: 'Paragraph',
  indent: 'Indent',
  move: 'Move',
  insert: 'Insert',
  table: 'Table',
  review: 'Find and read aloud',
  names: 'Private names',
  craft: 'Craft',
  clear: 'Clear',
  help: 'Help',
};

interface BaseCommand {
  id: string;
  label: string;
  icon: LucideIcon;
  group: CommandGroup;
  /** The forms that offer this tool. Poems get inline tools only, so line layout stays exact. */
  forms: readonly EditorForm[];
  /** Only these templates offer the tool. Every template offers a tool without this list. */
  templates?: readonly Template[];
  /** The shortcut in TipTap's form, such as "Mod-Shift-h". The editor extension owns the key itself. */
  keys?: string;
  /** More words that find the tool in the / menu and the command menu. */
  keywords?: readonly string[];
  /** Listed in the / menu. */
  slash?: boolean;
  /** Listed in the selection menu. */
  selection?: boolean;
  /** True when the tool's format is on at the cursor. */
  isActive?: (editor: Editor) => boolean;
  /** False when the tool cannot act now, such as Undo with nothing to undo. */
  isEnabled?: (editor: Editor) => boolean;
  /** A character to show in menus in place of the icon, for tools that insert that character. */
  glyph?: string;
}

export interface RunCommand extends BaseCommand {
  kind: 'run';
  /** Acts on the editor. The caller focuses the editor first. */
  run: (editor: Editor) => boolean;
}

export interface PanelCommand extends BaseCommand {
  kind: 'panel';
  panel: PanelId;
}

export type EditorCommand = RunCommand | PanelCommand;

const CASE_LABELS: Readonly<Record<TextCase, string>> = {
  upper: 'UPPERCASE',
  lower: 'lowercase',
  title: 'Title Case',
  sentence: 'Sentence case',
};
const CASE_ICONS: Readonly<Record<TextCase, LucideIcon>> = {
  upper: CaseUpper,
  lower: CaseLower,
  title: CaseSensitive,
  sentence: LetterText,
};

const BOTH: readonly EditorForm[] = ['prose', 'poem'];
const ALL: readonly EditorForm[] = ['prose', 'poem', 'script'];
const SCRIPT: readonly EditorForm[] = ['script'];
const PROSE: readonly EditorForm[] = ['prose'];
const POEM: readonly EditorForm[] = ['poem'];

/** Inserts text at the selection with the marks there, so a symbol typed in bold text is bold too. */
export function insertText(editor: Editor, text: string): boolean {
  return editor
    .chain()
    .command(({ tr }) => {
      tr.insertText(text);
      return true;
    })
    .run();
}

/** Quick inserts for the / menu and the command menu. The full set is in the special characters panel. */
const QUICK_CHARACTERS: readonly (readonly [string, string, string, readonly string[]])[] = [
  ['em-dash', '—', 'Em dash', ['long dash', 'mdash']],
  ['en-dash', '–', 'En dash', ['short dash', 'range', 'ndash']],
  ['ellipsis', '…', 'Ellipsis', ['dots', 'three dots']],
  ['section', '§', 'Section sign', ['paragraph', 'law']],
  ['pilcrow', '¶', 'Pilcrow', ['paragraph mark']],
  ['bullet', '•', 'Bullet', ['dot', 'middle']],
  ['degree', '°', 'Degree sign', ['temperature', 'angle']],
  ['copyright', '©', 'Copyright sign', ['rights']],
  ['nbsp', '\u00a0', 'Non-breaking space', ['space', 'nbsp', 'keep together']],
];

type TableCommand =
  | 'addRowBefore'
  | 'addRowAfter'
  | 'addColumnBefore'
  | 'addColumnAfter'
  | 'deleteRow'
  | 'deleteColumn'
  | 'toggleHeaderRow'
  | 'mergeCells'
  | 'splitCell'
  | 'deleteTable';

/** The tools of a table: the id, the label, the icon, the TipTap command and more search words. */
const TABLE_TOOLS: readonly (readonly [string, string, LucideIcon, TableCommand, readonly string[]])[] = [
  ['table-row-above', 'Add row above', BetweenHorizontalStart, 'addRowBefore', ['insert row']],
  ['table-row-below', 'Add row below', BetweenHorizontalEnd, 'addRowAfter', ['insert row']],
  ['table-column-left', 'Add column left', BetweenVerticalStart, 'addColumnBefore', ['insert column']],
  ['table-column-right', 'Add column right', BetweenVerticalEnd, 'addColumnAfter', ['insert column']],
  ['table-delete-row', 'Delete row', Rows3, 'deleteRow', ['remove row']],
  ['table-delete-column', 'Delete column', Columns3, 'deleteColumn', ['remove column']],
  ['table-header-row', 'Header row', PanelTop, 'toggleHeaderRow', ['heading row', 'title row']],
  ['table-merge', 'Merge cells', TableCellsMerge, 'mergeCells', ['join cells', 'combine']],
  ['table-split', 'Split cell', TableCellsSplit, 'splitCell', ['unmerge']],
  ['table-delete', 'Delete table', Grid2x2X, 'deleteTable', ['remove table']],
];

const ROLE_ICONS: Readonly<Record<ScriptRole, LucideIcon>> = {
  heading: Clapperboard,
  action: Pilcrow,
  character: UserRound,
  parenthetical: Parentheses,
  dialogue: MessageSquareText,
  transition: ArrowRightToLine,
  lyric: Music,
};

const ROLE_KEYWORDS: Readonly<Record<ScriptRole, readonly string[]>> = {
  heading: ['scene heading', 'slugline', 'int', 'ext', 'location'],
  action: ['description', 'stage direction'],
  character: ['speaker', 'name', 'cue'],
  parenthetical: ['wryly', 'aside'],
  dialogue: ['speech', 'lines'],
  transition: ['cut to', 'fade'],
  lyric: ['song', 'sung'],
};

function hanging(editor: Editor): number {
  return Number(editor.getAttributes('poemLine').hanging) || 0;
}

export const COMMANDS: readonly EditorCommand[] = [
  {
    kind: 'run',
    id: 'undo',
    label: 'Undo',
    icon: Undo2,
    group: 'history',
    forms: ALL,
    keys: 'Mod-z',
    run: (e) => e.commands.undo(),
    isEnabled: (e) => e.can().undo(),
  },
  {
    kind: 'run',
    id: 'redo',
    label: 'Redo',
    icon: Redo2,
    group: 'history',
    forms: ALL,
    keys: 'Mod-Shift-z',
    run: (e) => e.commands.redo(),
    isEnabled: (e) => e.can().redo(),
  },
  {
    kind: 'run',
    id: 'bold',
    label: 'Bold',
    icon: Bold,
    group: 'style',
    forms: ALL,
    keys: 'Mod-b',
    keywords: ['strong', 'heavy'],
    slash: true,
    selection: true,
    run: (e) => e.commands.toggleBold(),
    isActive: (e) => e.isActive('bold'),
  },
  {
    kind: 'run',
    id: 'italic',
    label: 'Italic',
    icon: Italic,
    group: 'style',
    forms: ALL,
    keys: 'Mod-i',
    keywords: ['emphasis', 'slant'],
    slash: true,
    selection: true,
    run: (e) => e.commands.toggleItalic(),
    isActive: (e) => e.isActive('italic'),
  },
  {
    kind: 'run',
    id: 'underline',
    label: 'Underline',
    icon: Underline,
    group: 'style',
    forms: ALL,
    keys: 'Mod-u',
    slash: true,
    selection: true,
    run: (e) => e.commands.toggleUnderline(),
    isActive: (e) => e.isActive('underline'),
  },
  {
    kind: 'run',
    id: 'strike',
    label: 'Strikethrough',
    icon: Strikethrough,
    group: 'style',
    forms: BOTH,
    keys: 'Mod-Shift-s',
    keywords: ['cross out', 'delete line'],
    slash: true,
    selection: true,
    run: (e) => e.commands.toggleStrike(),
    isActive: (e) => e.isActive('strike'),
  },
  {
    kind: 'run',
    id: 'superscript',
    label: 'Superscript',
    icon: Superscript,
    group: 'style',
    forms: BOTH,
    keys: 'Mod-.',
    keywords: ['raised', 'exponent', 'power'],
    slash: true,
    selection: true,
    run: (e) => e.commands.toggleSuperscript(),
    isActive: (e) => e.isActive('superscript'),
  },
  {
    kind: 'run',
    id: 'subscript',
    label: 'Subscript',
    icon: Subscript,
    group: 'style',
    forms: BOTH,
    keys: 'Mod-,',
    keywords: ['lowered', 'chemistry'],
    slash: true,
    selection: true,
    run: (e) => e.commands.toggleSubscript(),
    isActive: (e) => e.isActive('subscript'),
  },
  {
    kind: 'panel',
    id: 'font',
    label: 'Font',
    icon: Type,
    group: 'color',
    forms: BOTH,
    keywords: ['typeface', 'serif', 'sans', 'typewriter', 'handwriting', 'garamond', 'family'],
    panel: 'font',
    slash: true,
    selection: true,
    isActive: (e) => Boolean(e.getAttributes('textStyle').font),
  },
  {
    kind: 'panel',
    id: 'type-play',
    label: 'Type play',
    icon: WandSparkles,
    group: 'color',
    forms: BOTH,
    keywords: [
      'weight',
      'letter spacing',
      'tracking',
      'variable font',
      'softness',
      'casual',
      'outline',
      'engraved',
      'shadow',
      'echo',
      'breathe',
      'flicker',
      'animate',
      'effect',
    ],
    panel: 'type-play',
    slash: true,
    selection: true,
    isActive: (e) => e.isActive('typePlay'),
  },
  {
    kind: 'panel',
    id: 'color',
    label: 'Font color',
    icon: Baseline,
    group: 'color',
    forms: BOTH,
    keywords: ['text color', 'colour', 'ink'],
    panel: 'color',
    slash: true,
    selection: true,
    isActive: (e) => Boolean(e.getAttributes('textStyle').color),
  },
  {
    kind: 'panel',
    id: 'highlight',
    label: 'Highlight',
    icon: Highlighter,
    group: 'color',
    forms: BOTH,
    keywords: ['marker', 'background color'],
    panel: 'highlight',
    slash: true,
    selection: true,
    isActive: (e) => e.isActive('highlight'),
  },
  {
    kind: 'panel',
    id: 'gradient',
    label: 'Gradient and shimmer',
    icon: Blend,
    group: 'color',
    forms: BOTH,
    keywords: [
      'metallic',
      'gold',
      'chrome',
      'prismatic',
      'holographic',
      'rainbow',
      'glow',
      'mystical',
      'shimmer',
      'fill',
    ],
    panel: 'gradient',
    slash: true,
    selection: true,
    isActive: (e) => e.isActive('textFill'),
  },
  {
    kind: 'run',
    id: 'highlight-yellow',
    label: 'Yellow highlight',
    icon: Highlighter,
    group: 'color',
    forms: BOTH,
    keys: 'Mod-Shift-h',
    keywords: ['marker'],
    run: (e) => e.commands.toggleHighlight({ color: swatchVar('mark', 'yellow') }),
    isActive: (e) => e.isActive('highlight', { color: swatchVar('mark', 'yellow') }),
  },
  {
    kind: 'panel',
    id: 'size',
    label: 'Font size',
    icon: ALargeSmall,
    group: 'color',
    forms: BOTH,
    keywords: ['bigger', 'smaller', 'large', 'small'],
    panel: 'size',
    slash: true,
    selection: true,
    isActive: (e) => Boolean(e.getAttributes('textStyle').fontSize),
  },
  {
    kind: 'panel',
    id: 'link',
    label: 'Link',
    icon: Link,
    group: 'insert',
    forms: PROSE,
    keywords: ['url', 'web address'],
    panel: 'link',
    slash: true,
    selection: true,
    isActive: (e) => e.isActive('link'),
  },
  {
    kind: 'run',
    id: 'item-link',
    label: 'Link to an item',
    icon: FileSymlink,
    group: 'insert',
    forms: PROSE,
    keywords: ['internal link', 'wiki link', 'cross reference', 'backlink', '[['],
    slash: true,
    // Types "[[", which opens the list of items and headings.
    run: (e) => e.commands.openLinkList(),
    isEnabled: (e) => e.isEditable && getLinks().projectId !== null,
  },
  {
    kind: 'panel',
    id: 'table',
    label: 'Table',
    icon: Table,
    group: 'insert',
    forms: PROSE,
    keywords: ['grid', 'rows', 'columns', 'cells', 'spreadsheet'],
    slash: true,
    panel: 'table',
    isEnabled: (e) => e.can().insertTable(),
  },
  // The tools of the caret's table (Task F2). Format > Table shows them only in a table.
  ...TABLE_TOOLS.map(([id, label, icon, name, keywords]): RunCommand => ({
    kind: 'run',
    id,
    label,
    icon,
    group: 'table',
    forms: PROSE,
    keywords: ['table', ...keywords],
    run: (e) => e.commands[name](),
    isEnabled: (e) => e.can()[name](),
    ...(name === 'toggleHeaderRow' ? { isActive: (e: Editor) => hasHeaderRow(e.state) } : {}),
  })),
  // The elements of a script (F63). The toolbar's style menu, the / menu and the command menu list them.
  ...SCRIPT_ROLES.map((role): RunCommand => ({
    kind: 'run',
    id: `role-${role}`,
    label: ROLE_LABELS[role],
    icon: ROLE_ICONS[role],
    group: 'block',
    forms: SCRIPT,
    keywords: ['element', ...ROLE_KEYWORDS[role]],
    slash: true,
    run: (e) => e.commands.setScriptRole(role),
    isActive: (e) => e.isActive(SCRIPT_LINE, { role }),
  })),
  {
    kind: 'run',
    id: 'paragraph',
    label: 'Body text',
    icon: Pilcrow,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Alt-0',
    keywords: ['paragraph', 'normal', 'plain'],
    slash: true,
    // Body text has no paragraph style.
    run: (e) => e.chain().setParagraph().updateAttributes('paragraph', { styleId: null }).run(),
    isActive: (e) => e.isActive('paragraph') && findStyle(e.getAttributes('paragraph').styleId) === undefined,
  },
  {
    kind: 'run',
    id: 'heading-2',
    label: 'Heading 2',
    icon: Heading2,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Alt-2',
    keywords: ['title', 'h2', 'section'],
    slash: true,
    run: (e) => e.commands.toggleHeading({ level: 2 }),
    isActive: (e) => e.isActive('heading', { level: 2 }),
  },
  {
    kind: 'run',
    id: 'heading-3',
    label: 'Heading 3',
    icon: Heading3,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Alt-3',
    keywords: ['subtitle', 'h3', 'subsection'],
    slash: true,
    run: (e) => e.commands.toggleHeading({ level: 3 }),
    isActive: (e) => e.isActive('heading', { level: 3 }),
  },
  {
    kind: 'run',
    id: 'heading-4',
    label: 'Heading 4',
    icon: Heading4,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Alt-4',
    keywords: ['h4', 'minor heading'],
    slash: true,
    run: (e) => e.commands.toggleHeading({ level: 4 }),
    isActive: (e) => e.isActive('heading', { level: 4 }),
  },
  {
    kind: 'run',
    id: 'quote',
    label: 'Quote',
    icon: Quote,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Shift-b',
    keywords: ['blockquote', 'epigraph', 'citation'],
    slash: true,
    run: (e) => e.commands.toggleBlockquote(),
    isActive: (e) => e.isActive('blockquote'),
  },
  {
    kind: 'run',
    id: 'bullets',
    label: 'Bulleted list',
    icon: List,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Shift-8',
    keywords: ['unordered', 'points'],
    slash: true,
    run: (e) => e.commands.toggleBulletList(),
    isActive: (e) => e.isActive('bulletList'),
  },
  {
    kind: 'run',
    id: 'numbers',
    label: 'Numbered list',
    icon: ListOrdered,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Shift-7',
    keywords: ['ordered', 'steps'],
    slash: true,
    run: (e) => e.commands.toggleOrderedList(),
    isActive: (e) => e.isActive('orderedList'),
  },
  {
    kind: 'run',
    id: 'checklist',
    label: 'Checklist',
    icon: ListTodo,
    group: 'block',
    forms: PROSE,
    keys: 'Mod-Shift-9',
    keywords: ['task', 'todo', 'to-do', 'checkbox'],
    slash: true,
    run: (e) => e.commands.toggleTaskList(),
    isActive: (e) => e.isActive('taskList'),
  },
  {
    kind: 'run',
    id: 'scene-break',
    label: 'Scene break',
    icon: Hash,
    group: 'insert',
    forms: PROSE,
    keywords: ['separator', 'divider', 'asterism'],
    slash: true,
    run: (e) => e.commands.insertSceneBreak(),
  },
  {
    kind: 'run',
    id: 'page-break',
    label: 'Page break',
    icon: ScissorsLineDashed,
    group: 'insert',
    forms: PROSE,
    keys: 'Mod-Enter',
    keywords: ['new page', 'section break'],
    slash: true,
    run: (e) => e.commands.insertPageBreak(),
  },
  {
    kind: 'run',
    id: 'align-left',
    label: 'Align left',
    icon: TextAlignStart,
    group: 'align',
    forms: PROSE,
    keys: 'Mod-Shift-l',
    slash: true,
    run: (e) => e.commands.setTextAlign('left'),
    isActive: (e) => e.isActive({ textAlign: 'left' }),
  },
  {
    kind: 'run',
    id: 'align-center',
    label: 'Center',
    icon: TextAlignCenter,
    group: 'align',
    forms: PROSE,
    keys: 'Mod-Shift-e',
    keywords: ['align center', 'middle'],
    slash: true,
    run: (e) => e.commands.setTextAlign('center'),
    isActive: (e) => e.isActive({ textAlign: 'center' }),
  },
  {
    kind: 'run',
    id: 'align-right',
    label: 'Align right',
    icon: TextAlignEnd,
    group: 'align',
    forms: PROSE,
    keys: 'Mod-Shift-r',
    slash: true,
    run: (e) => e.commands.setTextAlign('right'),
    isActive: (e) => e.isActive({ textAlign: 'right' }),
  },
  {
    kind: 'run',
    id: 'align-justify',
    label: 'Justify',
    icon: TextAlignJustify,
    group: 'align',
    forms: PROSE,
    keys: 'Mod-Shift-j',
    keywords: ['align justify', 'block text'],
    slash: true,
    run: (e) => e.commands.setTextAlign('justify'),
    isActive: (e) => e.isActive({ textAlign: 'justify' }),
  },
  {
    kind: 'panel',
    id: 'spacing',
    label: 'Spacing',
    icon: UnfoldVertical,
    // With the font and its size, because the spacing of the screen is a look of the text. A poem gets it
    // too, as it never moves a line.
    group: 'color',
    forms: ALL,
    keywords: [
      'line spacing',
      'double spacing',
      'line height',
      'leading',
      'letter spacing',
      'tracking',
      'word spacing',
    ],
    panel: 'spacing',
    slash: true,
    isActive: (e) =>
      Boolean(e.getAttributes('paragraph').lineSpacing ?? e.getAttributes('heading').lineSpacing) ||
      (Object.keys(SPACING) as SpacingKey[]).some((key) => getWritingPrefs()[key] !== SPACING[key].normal),
  },
  {
    kind: 'run',
    id: 'first-line-indent',
    label: 'First-line indent',
    icon: TextQuote,
    group: 'paragraph',
    forms: PROSE,
    keywords: ['indent paragraph', 'tab'],
    slash: true,
    run: (e) => e.commands.toggleFirstLineIndent(),
    isActive: (e) => e.getAttributes('paragraph').firstLineIndent === true,
  },
  {
    kind: 'run',
    id: 'drop-cap',
    label: 'Drop cap',
    icon: LetterText,
    group: 'paragraph',
    forms: PROSE,
    keywords: ['initial', 'large first letter', 'chapter opening'],
    slash: true,
    run: (e) => e.commands.toggleDropCap(),
    isActive: (e) => e.getAttributes('paragraph').dropCap === true,
  },
  {
    kind: 'run',
    id: 'style-update',
    label: 'Update the style to match',
    icon: RefreshCw,
    group: 'paragraph',
    forms: PROSE,
    keywords: ['paragraph style', 'redefine style', 'match selection'],
    slash: true,
    run: updateStyleToMatch,
    isEnabled: (e) => styleAt(e) !== undefined,
  },
  {
    kind: 'panel',
    id: 'style-new',
    label: 'New style from this paragraph',
    icon: CopyPlus,
    group: 'paragraph',
    forms: PROSE,
    keywords: ['paragraph style', 'create style', 'save style'],
    slash: true,
    panel: 'style-new',
    isEnabled: (e) => e.isActive('paragraph') || e.isActive('heading'),
  },
  {
    kind: 'panel',
    id: 'style-edit',
    label: 'Change this style',
    icon: SlidersHorizontal,
    group: 'paragraph',
    forms: PROSE,
    keywords: ['paragraph style', 'modify style', 'rename style', 'delete style'],
    slash: true,
    panel: 'style-edit',
    isEnabled: (e) => styleAt(e) !== undefined,
  },
  {
    kind: 'run',
    id: 'hang-less',
    label: 'Less hanging indent',
    icon: IndentDecrease,
    group: 'indent',
    forms: POEM,
    keywords: ['outdent'],
    slash: true,
    run: (e) => e.commands.setHanging(hanging(e) - 1),
    isEnabled: (e) => hanging(e) > 0,
  },
  {
    kind: 'run',
    id: 'hang-more',
    label: 'More hanging indent',
    icon: IndentIncrease,
    group: 'indent',
    forms: POEM,
    keywords: ['indent', 'wrap'],
    slash: true,
    run: (e) => e.commands.setHanging(hanging(e) + 1),
    isEnabled: (e) => hanging(e) < MAX_HANGING_EM,
  },
  {
    kind: 'panel',
    id: 'characters',
    label: 'Special characters',
    icon: Omega,
    group: 'insert',
    forms: ALL,
    keywords: ['symbol', 'emoji', 'accent', 'greek', 'math', 'arrow', 'currency', 'fraction', 'dash'],
    panel: 'characters',
    slash: true,
  },
  {
    kind: 'run',
    id: 'footnote',
    label: 'Footnote',
    icon: Asterisk,
    group: 'insert',
    forms: BOTH,
    keys: 'Mod-Alt-f',
    keywords: ['note', 'endnote', 'citation', 'reference', 'source'],
    slash: true,
    // Inserts the reference, then opens its note, so the writer types the note at once.
    run: (e) => {
      if (!e.commands.insertFootnote()) return false;
      openPanel({ editor: e, panel: 'footnote', anchor: 'caret' });
      return true;
    },
    isEnabled: (e) => e.can().insertFootnote(),
  },
  {
    kind: 'panel',
    id: 'comment',
    label: 'Comment',
    icon: MessageSquareText,
    group: 'insert',
    forms: ALL,
    keys: 'Mod-Alt-m',
    keywords: ['note', 'annotation', 'remark', 'margin', 'review'],
    panel: 'comment',
    selection: true,
    isActive: (e) => e.isActive('comment'),
  },
  {
    kind: 'run',
    id: 'track-changes',
    label: 'Track changes',
    icon: FilePenLine,
    group: 'review',
    forms: ALL,
    keywords: ['revision', 'suggest', 'suggestions', 'redline', 'edit mode', 'pass', 'accept', 'reject'],
    run: () => {
      void saveTracking({ on: !getTracking().on }).catch(() => undefined);
      return true;
    },
    isActive: () => getTracking().on,
    isEnabled: () => getTracking().projectId !== null,
  },
  {
    kind: 'panel',
    id: 'all-comments',
    label: 'All comments',
    icon: MessagesSquare,
    group: 'review',
    forms: ALL,
    keys: 'Mod-Alt-Shift-a',
    keywords: ['comments', 'threads', 'replies', 'resolved', 'reopen', 'review'],
    panel: 'comments',
  },
  {
    kind: 'run',
    id: 'accept-all-changes',
    label: 'Accept all changes',
    icon: CheckCheck,
    group: 'review',
    forms: ALL,
    keywords: ['track changes', 'suggestions', 'revision', 'accept'],
    run: (e) => e.commands.acceptAll(),
    isEnabled: (e) => changesOf(e.state).length > 0,
  },
  {
    kind: 'run',
    id: 'reject-all-changes',
    label: 'Reject all changes',
    icon: X,
    group: 'review',
    forms: ALL,
    keywords: ['track changes', 'suggestions', 'revision', 'reject'],
    run: (e) => e.commands.rejectAll(),
    isEnabled: (e) => changesOf(e.state).length > 0,
  },
  {
    kind: 'run',
    id: 'math',
    label: 'Equation',
    icon: Sigma,
    group: 'insert',
    forms: BOTH,
    keywords: [
      'math',
      'formula',
      'latex',
      'fraction',
      'square root',
      'exponent',
      'integral',
      'sum',
      'matrix',
      'chemistry',
    ],
    slash: true,
    // Adds the equation, then opens it, so the writer builds it at once.
    run: (e) => {
      if (!e.commands.insertMath()) return false;
      openPanel({ editor: e, panel: 'math', anchor: 'caret' });
      return true;
    },
    isEnabled: (e) => e.can().insertMath(),
  },
  {
    kind: 'run',
    id: 'math-block',
    label: 'Equation on its own line',
    icon: SquareSigma,
    group: 'insert',
    forms: PROSE,
    keywords: ['math', 'formula', 'latex', 'display', 'centered equation', 'block'],
    slash: true,
    run: (e) => {
      if (!e.commands.insertMathBlock()) return false;
      openPanel({ editor: e, panel: 'math', anchor: 'caret' });
      return true;
    },
    isEnabled: (e) => e.can().insertMathBlock(),
  },
  {
    kind: 'panel',
    id: 'image',
    label: 'Image',
    icon: ImagePlus,
    group: 'insert',
    forms: BOTH,
    keywords: ['picture', 'photo', 'photograph', 'map', 'figure', 'illustration', 'insert image'],
    slash: true,
    panel: 'image',
  },
  ...QUICK_CHARACTERS.map(([id, char, label, keywords]): RunCommand => ({
    kind: 'run',
    id: `char-${id}`,
    label,
    icon: Omega,
    glyph: char === '\u00a0' ? '⍽' : char,
    group: 'insert',
    forms: BOTH,
    keywords: ['character', 'symbol', ...keywords],
    slash: true,
    run: (e) => insertText(e, char),
  })),
  {
    kind: 'run',
    id: 'find',
    label: 'Find',
    icon: TextSearch,
    group: 'review',
    forms: ALL,
    keys: 'Mod-f',
    keywords: ['search', 'look for'],
    run: (e) => {
      openFind(e, 'find');
      return true;
    },
  },
  {
    kind: 'run',
    id: 'replace',
    label: 'Find and replace',
    icon: Replace,
    group: 'review',
    forms: ALL,
    keys: 'Mod-h',
    keywords: ['change', 'swap', 'substitute'],
    run: (e) => {
      openFind(e, 'replace');
      return true;
    },
  },
  {
    kind: 'panel',
    id: 'read-aloud',
    label: 'Read aloud',
    icon: Speech,
    group: 'review',
    forms: ALL,
    keywords: ['speak', 'listen', 'voice', 'proofread', 'text to speech', 'table read', 'dialogue'],
    slash: true,
    panel: 'read-aloud',
    isActive: (e) => isReading(e),
  },
  {
    kind: 'panel',
    id: 'speak',
    label: 'Speak to write',
    icon: Mic,
    group: 'insert',
    forms: ALL,
    keywords: ['voice', 'microphone', 'dictate', 'dictation', 'speech to text', 'talk'],
    slash: true,
    panel: 'speak',
  },
  {
    kind: 'panel',
    id: 'record-memory',
    label: 'Record a memory',
    icon: Mic,
    group: 'insert',
    forms: PROSE,
    templates: ['memoir'],
    keywords: ['voice', 'microphone', 'interview', 'questions', 'speech to text', 'transcribe'],
    slash: true,
    panel: 'memory',
  },
  {
    kind: 'panel',
    id: 'cite',
    label: 'Cite a source',
    icon: BookMarked,
    group: 'insert',
    forms: PROSE,
    templates: ['open', 'memoir', 'essay', 'article', 'research'],
    keywords: ['citation', 'sources', 'reference', 'bibliography', 'zotero', 'bibtex', 'works cited'],
    slash: true,
    panel: 'cite',
  },
  {
    kind: 'panel',
    id: 'person',
    label: 'Mark as person',
    icon: UserRound,
    group: 'names',
    forms: ALL,
    templates: ['memoir'],
    keywords: ['private name', 'alias', 'real name', 'people'],
    panel: 'person',
    selection: true,
    isActive: (e) => e.isActive('privateName'),
    isEnabled: (e) => !e.state.selection.empty || e.isActive('privateName'),
  },
  {
    kind: 'run',
    id: 'show-aliases',
    label: 'Show aliases',
    icon: VenetianMask,
    group: 'names',
    forms: ALL,
    templates: ['memoir'],
    keywords: ['private names', 'preview', 'share-safe', 'people'],
    run: () => {
      setShowAliases(!getNames().show);
      return true;
    },
    isActive: (e) => showsAliases(e.state),
  },
  {
    kind: 'run',
    id: 'show-ai-text',
    label: 'Show AI text',
    icon: Bot,
    group: 'review',
    forms: ALL,
    keywords: ['ai mark', 'co-writer', 'provenance', 'highlight ai', 'hide ai'],
    run: () => {
      setWritingPrefs({ showAiText: !getWritingPrefs().showAiText });
      return true;
    },
    isActive: () => getWritingPrefs().showAiText,
  },
  {
    kind: 'run',
    id: 'show-codex-names',
    label: 'Show Codex names',
    icon: BookUser,
    group: 'review',
    forms: ALL,
    keywords: ['codex', 'characters', 'places', 'names', 'world', 'story bible'],
    run: () => {
      setShowCodexNames(!getCodex().show);
      return true;
    },
    isActive: () => getCodex().show,
  },
  {
    kind: 'run',
    id: 'parts-of-speech',
    label: 'Show parts of speech',
    icon: Palette,
    group: 'review',
    forms: ALL,
    keywords: ['nouns', 'verbs', 'adjectives', 'adverbs', 'conjunctions', 'grammar colors', 'syntax'],
    run: () => {
      setPosOn(!getPosPrefs().on);
      return true;
    },
    isActive: () => getPosPrefs().on,
    // The tagger reads English, so a project in another language has no colors.
    isEnabled: (e) => canShowPartsOfSpeech(e.state),
  },
  {
    kind: 'panel',
    id: 'thesaurus',
    label: 'Thesaurus',
    icon: BookA,
    group: 'review',
    forms: ALL,
    // Word's key. Browsers keep Mod-Shift-T for reopening a closed tab.
    keys: 'Shift-F7',
    keywords: [
      'synonyms',
      'antonyms',
      'opposites',
      'other words',
      'rhymes',
      'rhyming dictionary',
      'definition',
    ],
    slash: true,
    panel: 'thesaurus',
  },
  {
    kind: 'run',
    id: 'grammar-check',
    label: 'Spelling and grammar',
    icon: SpellCheck,
    group: 'review',
    forms: ['prose'],
    keywords: ['spell check', 'spelling', 'grammar', 'typos', 'proofread', 'harper'],
    run: () => {
      setGrammarOn(!getGrammarPrefs().on);
      return true;
    },
    isActive: () => getGrammarPrefs().on,
    // Harper checks English, so a project in another language keeps the browser's spell check.
    isEnabled: (e) => canCheckGrammar(e.state),
  },
  {
    kind: 'run',
    id: 'style-check',
    label: 'Style check',
    icon: SpellCheck2,
    group: 'review',
    forms: ALL,
    keywords: ['repeated words', 'filler', 'cliche', 'long sentences', 'prose check', 'editing'],
    run: () => {
      setWritingPrefs({ styleCheck: !getWritingPrefs().styleCheck });
      return true;
    },
    isActive: () => getWritingPrefs().styleCheck,
    // The word lists are English, so other projects cannot turn it on.
    isEnabled: (e) => canStyleCheck(e.state),
  },
  {
    kind: 'run',
    id: 'continuity-check',
    label: 'Continuity check',
    icon: ScanSearch,
    group: 'review',
    forms: ALL,
    keywords: ['continuity', 'consistency', 'names', 'typo in a name', 'codex', 'story bible', 'series'],
    run: () => {
      setWritingPrefs({ continuityCheck: !getWritingPrefs().continuityCheck });
      return true;
    },
    isActive: () => getWritingPrefs().continuityCheck,
  },
  {
    kind: 'run',
    id: 'craft-labels',
    label: 'Craft labels',
    icon: AudioLines,
    group: 'craft',
    forms: POEM,
    templates: ['poetry'],
    keywords: ['syllables', 'stress', 'meter', 'scansion', 'rhyme', 'craft panel'],
    run: (e) => {
      const itemId = craftItemOf(e);
      const on = itemId === undefined ? undefined : craftOf(itemId);
      if (itemId === undefined || on === undefined) return false;
      void setCraftLabels(itemId, !on).catch(() => undefined);
      return true;
    },
    isActive: (e) => {
      const itemId = craftItemOf(e);
      return itemId !== undefined && craftOf(itemId) === true;
    },
  },
  {
    kind: 'run',
    id: 'rimshot',
    label: 'Rimshot',
    icon: Drum,
    group: 'craft',
    forms: ALL,
    templates: ['comedy'],
    keywords: ['ba dum tss', 'drum', 'punchline', 'joke', 'laugh', 'comedy'],
    slash: true,
    run: rimshot,
  },
  {
    kind: 'run',
    id: 'clear',
    label: 'Clear formatting',
    icon: RemoveFormatting,
    group: 'clear',
    forms: ALL,
    keys: 'Mod-\\',
    keywords: ['plain', 'remove styles', 'reset'],
    slash: true,
    selection: true,
    run: (e) => e.commands.clearFormatting(),
  },
  {
    kind: 'run',
    id: 'move-up',
    label: 'Move up',
    icon: MoveUp,
    group: 'move',
    forms: ALL,
    keys: 'Alt-Shift-ArrowUp',
    keywords: ['move paragraph', 'move line', 'reorder', 'swap'],
    run: (e) => e.commands.moveBlocks(-1),
  },
  {
    kind: 'run',
    id: 'move-down',
    label: 'Move down',
    icon: MoveDown,
    group: 'move',
    forms: ALL,
    keys: 'Alt-Shift-ArrowDown',
    keywords: ['move paragraph', 'move line', 'reorder', 'swap'],
    run: (e) => e.commands.moveBlocks(1),
  },
  {
    kind: 'run',
    id: 'move-stanza-up',
    label: 'Move stanza up',
    icon: MoveUp,
    group: 'move',
    forms: POEM,
    keys: 'Mod-Alt-Shift-ArrowUp',
    keywords: ['reorder', 'swap'],
    run: (e) => e.commands.moveBlocks(-1, true),
  },
  {
    kind: 'run',
    id: 'move-stanza-down',
    label: 'Move stanza down',
    icon: MoveDown,
    group: 'move',
    forms: POEM,
    keys: 'Mod-Alt-Shift-ArrowDown',
    keywords: ['reorder', 'swap'],
    run: (e) => e.commands.moveBlocks(1, true),
  },
  {
    kind: 'run',
    id: 'paint-format',
    label: 'Paint format',
    icon: Paintbrush,
    group: 'clear',
    forms: BOTH,
    keywords: ['copy formatting', 'format painter', 'brush', 'same style'],
    slash: true,
    selection: true,
    run: (e) => e.commands.paintFormat(),
    isActive: (e) => Boolean(paintKey.getState(e.state)),
  },
  {
    kind: 'run',
    id: 'paste-plain',
    label: 'Paste as plain text',
    icon: ClipboardType,
    group: 'clear',
    forms: ALL,
    keys: 'Mod-Shift-v',
    keywords: ['paste without formatting', 'unformatted', 'text only'],
    slash: true,
    run: (e) => {
      // Insecure pages and some browsers have no clipboard to read. The key works there all the same.
      const clipboard = navigator.clipboard as Clipboard | undefined;
      if (!clipboard) return false;
      // The browser asks the writer first. A refusal leaves the text as it was.
      void clipboard.readText().then(
        (text) => {
          if (e.isDestroyed) return;
          // The event carries the text, so a poem keeps its blank lines. With no event, the stanza breaks drop.
          const data = new DataTransfer();
          data.setData('text/plain', text);
          e.view.pasteText(text, new ClipboardEvent('paste', { clipboardData: data }));
        },
        () => undefined,
      );
      return true;
    },
  },
  ...TEXT_CASES.map((rule): RunCommand => ({
    kind: 'run',
    id: `case-${rule}`,
    label: CASE_LABELS[rule],
    icon: CASE_ICONS[rule],
    group: 'style',
    forms: ALL,
    keywords: ['change case', 'capitals', 'caps'],
    slash: true,
    run: (e) => e.commands.setTextCase(rule),
  })),
  {
    kind: 'run',
    id: 'next-case',
    label: 'Change case',
    icon: CaseSensitive,
    group: 'style',
    forms: ALL,
    keys: 'Shift-F3',
    keywords: ['uppercase', 'lowercase', 'title case', 'sentence case', 'capitals'],
    run: (e) => e.commands.nextTextCase(),
  },
  {
    kind: 'run',
    id: 'print',
    label: 'Print',
    icon: Printer,
    group: 'help',
    forms: ALL,
    keywords: ['paper', 'printer', 'pdf'],
    // The print sheet in editor.css prints the open text only. The browser keeps Mod-P for itself.
    run: () => {
      window.print();
      return true;
    },
  },
  {
    kind: 'panel',
    id: 'shortcuts',
    label: 'Keyboard shortcuts',
    icon: Keyboard,
    group: 'help',
    forms: ALL,
    keys: 'Mod-/',
    keywords: ['keys', 'help', 'cheat sheet'],
    panel: 'shortcuts',
  },
];

const byId = new Map(COMMANDS.map((c) => [c.id, c]));

/** The command with this id, or undefined, for an id from storage. */
export function findCommand(id: string): EditorCommand | undefined {
  return byId.get(id);
}

/** The command with this id. Throws for an unknown id, so a typo fails in tests and not for a writer. */
export function command(id: string): EditorCommand {
  const found = byId.get(id);
  if (!found) throw new Error(`No editor command "${id}".`);
  return found;
}

/** The command's key now: the writer's own key (Phase 19, Task E1), else Vlo's. Undefined for no key. */
export function keysOf(cmd: EditorCommand, own = getWriterTools().keys): string | undefined {
  const key = own[cmd.id];
  return key === undefined ? cmd.keys : key || undefined;
}

/** True when a project of these templates offers the command: one of them is enough. */
export function offeredIn(cmd: EditorCommand, templates: readonly Template[] | undefined): boolean {
  return cmd.templates === undefined || (templates?.some((t) => cmd.templates?.includes(t)) ?? false);
}

/** The tool that gives the selected paragraphs a style of the open project (Phase 19, Task E2). */
export function styleCommand(style: ParagraphStyle): RunCommand {
  return {
    kind: 'run',
    id: `paragraph-style:${style.id}`,
    label: style.name,
    icon: Pilcrow,
    group: 'block',
    forms: PROSE,
    keywords: ['paragraph style', 'style'],
    slash: true,
    run: (e) => e.commands.setParagraphStyle(style.id),
    isActive: (e) => e.isActive('paragraph', { styleId: style.id }),
  };
}

/**
 * The commands that this form offers in a project of these templates, in registry order. Prose ends with
 * the open project's paragraph styles.
 */
export function commandsFor(form: EditorForm, templates?: readonly Template[]): EditorCommand[] {
  const own = COMMANDS.filter((c) => c.forms.includes(form) && offeredIn(c, templates));
  return form === 'prose' ? [...own, ...getParagraphStyles().map(styleCommand)] : own;
}

/** True when `query` finds the command by its label or a keyword. Every query word must match. */
export function matchesCommand(cmd: EditorCommand, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [cmd.label, ...(cmd.keywords ?? [])].join(' ').toLowerCase();
  return words.every((w) => haystack.includes(w));
}
