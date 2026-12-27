import type { Editor } from '@tiptap/core';
import { X } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { Button } from '@/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/ui/dialog';
import { Popover, PopoverAnchor, PopoverContent } from '@/ui/popover';
import {
  focusText,
  closePanel,
  getPanelRequest,
  usePanelRequest,
  type PanelAnchor,
} from '../commands/editorBus';
import type { EditorForm, PanelId } from '../commands/registry';
import { heldKey } from '../extensions/editorTools';
import { leaveFootnote, selectedFootnote } from '../extensions/footnote';
import { dropEmptyMath, leaveMath, selectedMath } from '../extensions/math';
import { useMathKeyboard } from '../math/keyboard';
import { saveOpenField } from '../math/openField';
import { CharactersPanel } from './panels/CharactersPanel';
import { AllComments } from './panels/AllComments';
import { CommentPanel } from './panels/CommentPanel';
import { ColorPanel } from './panels/ColorPanel';
import { FontPanel } from './panels/FontPanel';
import { FootnotePanel } from './panels/FootnotePanel';
import { LinkPanel } from './panels/LinkPanel';
import { ReadAloudPanel } from './panels/ReadAloudPanel';
import { SizePanel } from './panels/SizePanel';
import { SpacingPanel } from './panels/SpacingPanel';
import { TablePanel } from './panels/TablePanel';
import { ShortcutSheet } from './ShortcutSheet';
import { PersonPanel } from '@/features/people/PersonPanel';
import { SourcesPanel } from '@/features/cite/SourcesPanel';

// The gradient editor loads the first time a writer opens it.
const GradientPanel = lazy(async () => ({ default: (await import('./panels/GradientPanel')).GradientPanel }));
// And Type play.
const TypePlayPanel = lazy(async () => ({ default: (await import('./panels/TypePlayPanel')).TypePlayPanel }));
// So does the equation panel, which loads MathLive in turn.
const MathPanel = lazy(async () => ({ default: (await import('./panels/MathPanel')).MathPanel }));
// And "Record a memory" (F57) and "Speak to write" (F62), with the recorder and the speech model's code.
const RecordDialog = lazy(async () => ({
  default: (await import('@/features/voice/RecordDialog')).RecordDialog,
}));
const SpeakPanel = lazy(async () => ({ default: (await import('@/features/voice/SpeakPanel')).SpeakPanel }));
// And the thesaurus, whose worker loads WordNet in turn (Phase 19).
const ThesaurusPanel = lazy(async () => ({
  default: (await import('@/features/thesaurus/ThesaurusPanel')).ThesaurusPanel,
}));
// And the form of a paragraph style (Phase 19, Task E2).
const ParagraphStyleDialog = lazy(async () => ({
  default: (await import('./panels/ParagraphStyleDialog')).ParagraphStyleDialog,
}));
// And the image panel (Phase 16).
const ImagePanel = lazy(async () => ({ default: (await import('@/features/images/ImagePanel')).ImagePanel }));

/** A rectangle at the selection start, for panels opened from the / menu or the command menu. */
function caretRect(editor: Editor): DOMRect {
  const { from, to } = editor.state.selection;
  try {
    const start = editor.view.coordsAtPos(from);
    const end = editor.view.coordsAtPos(to);
    const top = Math.min(start.top, end.top);
    const bottom = Math.max(start.bottom, end.bottom);
    const left = start.top === end.top ? Math.min(start.left, end.left) : start.left;
    const right = start.top === end.top ? Math.max(start.right, end.right) : start.left + 1;
    return new DOMRect(left, top, Math.max(right - left, 1), bottom - top);
  } catch {
    return editor.view.dom.getBoundingClientRect();
  }
}

function measurable(editor: Editor, anchor: PanelAnchor) {
  return {
    current: {
      getBoundingClientRect: () =>
        anchor === 'caret' || !anchor.isConnected ? caretRect(editor) : anchor.getBoundingClientRect(),
    },
  };
}

function PanelBody({
  editor,
  panel,
  form,
  language,
  itemId,
}: {
  editor: Editor;
  panel: PanelId;
  form: EditorForm;
  language: string | undefined;
  itemId: string | undefined;
}) {
  switch (panel) {
    case 'shortcuts':
    case 'memory':
    case 'image':
    case 'comments':
    case 'style-new':
    case 'style-edit':
      return null;
    case 'font':
      return <FontPanel editor={editor} />;
    case 'color':
      return <ColorPanel editor={editor} kind="text" />;
    case 'highlight':
      return <ColorPanel editor={editor} kind="mark" />;
    case 'size':
      return <SizePanel editor={editor} />;
    case 'spacing':
      return <SpacingPanel editor={editor} />;
    case 'link':
      return <LinkPanel editor={editor} onDone={closePanel} />;
    case 'person':
      return <PersonPanel editor={editor} onDone={closePanel} />;
    case 'comment':
      return <CommentPanel editor={editor} itemId={itemId} onDone={closePanel} />;
    case 'cite':
      return <SourcesPanel editor={editor} onDone={closePanel} />;
    case 'characters':
      return <CharactersPanel editor={editor} />;
    case 'table':
      return <TablePanel editor={editor} />;
    case 'footnote':
      return <FootnotePanel editor={editor} />;
    case 'read-aloud':
      return <ReadAloudPanel editor={editor} language={language} />;
    case 'speak':
      return (
        <Suspense fallback={<p className="text-sm text-muted">Loading the recorder.</p>}>
          <SpeakPanel editor={editor} language={language} onDone={closePanel} />
        </Suspense>
      );
    case 'gradient':
      return (
        <Suspense fallback={<p className="text-sm text-muted">Loading the gradient editor.</p>}>
          <GradientPanel editor={editor} />
        </Suspense>
      );
    case 'type-play':
      return (
        <Suspense fallback={<p className="text-sm text-muted">Loading Type play.</p>}>
          <TypePlayPanel editor={editor} />
        </Suspense>
      );
    case 'math':
      return (
        <Suspense fallback={<p className="text-sm text-muted">Loading the equation editor.</p>}>
          <MathPanel editor={editor} />
        </Suspense>
      );
    case 'thesaurus':
      return (
        <Suspense fallback={<p className="text-sm text-muted">Loading the thesaurus.</p>}>
          <ThesaurusPanel editor={editor} form={form} onDone={closePanel} />
        </Suspense>
      );
  }
}

const PANEL_NAMES: Readonly<Record<PanelId, string>> = {
  shortcuts: 'Keyboard shortcuts',
  font: 'Font',
  color: 'Font color',
  highlight: 'Highlight',
  size: 'Font size',
  spacing: 'Spacing',
  link: 'Link',
  characters: 'Special characters',
  footnote: 'Footnote',
  gradient: 'Gradient and shimmer',
  'type-play': 'Type play',
  math: 'Equation',
  'read-aloud': 'Read aloud',
  speak: 'Speak to write',
  memory: 'Record a memory',
  person: 'Mark as person',
  comment: 'Comment',
  comments: 'All comments',
  cite: 'Cite a source',
  image: 'Image',
  table: 'Table',
  thesaurus: 'Thesaurus',
  'style-new': 'New paragraph style',
  'style-edit': 'Paragraph style',
};

/** MathLive's symbol keyboard and menus sit outside the panel, and a press there keeps the panel open. */
function inMathLiveUi(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('.ML__keyboard, .ui-menu-container') !== null;
}

/** The panels that open as a dialog, not as a popover. */
const DIALOGS: readonly PanelId[] = ['shortcuts', 'memory', 'image', 'comments', 'style-new', 'style-edit'];

/**
 * Shows the panel any tool surface asked for: a popover at its button or the caret, the shortcut sheet, or
 * "Record a memory", which needs the item and its language.
 */
export function PanelHost({
  editor,
  form,
  item,
  language,
}: {
  editor: Editor;
  form: EditorForm;
  item: { id: string; projectId: string } | null;
  language: string | undefined;
}) {
  const request = usePanelRequest();
  const mine = request?.editor === editor ? request : null;
  const sheet = mine?.sheet === true ? mine : null;
  const popover = mine && !sheet && !DIALOGS.includes(mine.panel) ? mine : null;
  const anchor = useMemo(() => (popover ? measurable(editor, popover.anchor) : null), [editor, popover]);
  const keyboard = useMathKeyboard();
  const styleMode = mine?.panel === 'style-new' ? 'new' : mine?.panel === 'style-edit' ? 'edit' : null;

  // The selected text stays marked while the panel has focus, so the writer sees what the panel changes.
  const held = popover ?? sheet;
  useEffect(() => {
    if (!held || editor.isDestroyed) return;
    editor.view.dispatch(editor.state.tr.setMeta(heldKey, { hold: true }));
    return () => {
      if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(heldKey, { release: true }));
    };
  }, [editor, held]);

  // The panel closes with its editor.
  useEffect(
    () => () => {
      if (getPanelRequest()?.editor === editor) closePanel();
    },
    [editor],
  );

  // A closing note or equation panel leaves the caret after its node, so the next key does not replace
  // it. An equation the writer left empty goes away.
  const leaveNote = () => {
    if (popover?.panel === 'footnote') {
      const at = selectedFootnote(editor.state);
      if (at !== null) leaveFootnote(editor, at);
    } else if (popover?.panel === 'math') {
      saveOpenField();
      const at = selectedMath(editor.state);
      if (at === null) return;
      dropEmptyMath(editor, at);
      leaveMath(editor, at);
    }
  };

  const backToText = (event: Event) => {
    event.preventDefault();
    focusText(editor);
  };
  // A click elsewhere keeps the focus it gave. Only focus that has nowhere to go returns to the text.
  const backIfLost = (event: Event) => {
    event.preventDefault();
    const active = document.activeElement;
    if (!active || active === document.body) focusText(editor);
  };

  return (
    <>
      <Popover
        open={popover !== null}
        onOpenChange={(open) => {
          if (open) return;
          leaveNote();
          closePanel();
        }}
      >
        {anchor && <PopoverAnchor virtualRef={anchor} />}
        {popover && (
          <PopoverContent
            aria-label={PANEL_NAMES[popover.panel]}
            side="bottom"
            align="start"
            className={
              popover.panel === 'characters' ||
              popover.panel === 'font' ||
              popover.panel === 'gradient' ||
              popover.panel === 'type-play' ||
              popover.panel === 'math' ||
              popover.panel === 'read-aloud' ||
              popover.panel === 'speak' ||
              popover.panel === 'cite' ||
              popover.panel === 'thesaurus'
                ? 'w-[min(24rem,calc(100vw-1.5rem))]'
                : undefined
            }
            // The panel stays clear of MathLive's symbol keyboard at the bottom of the screen.
            collisionPadding={{ top: 12, right: 12, left: 12, bottom: 12 + keyboard.height }}
            onInteractOutside={(event) => {
              if (inMathLiveUi(event.target)) event.preventDefault();
            }}
            onCloseAutoFocus={backIfLost}
            onEscapeKeyDown={() => {
              // Back to the text at once, so the next key reaches it.
              leaveNote();
              focusText(editor);
            }}
          >
            <PanelBody
              editor={editor}
              panel={popover.panel}
              form={form}
              language={language}
              itemId={item?.id}
            />
          </PopoverContent>
        )}
      </Popover>
      {/* A sheet from the bottom (Phase 23, Task E1). On close, the dialog gives the focus back to the count. */}
      <Dialog
        open={sheet !== null}
        onOpenChange={(open) => {
          if (!open) closePanel();
        }}
      >
        {sheet && (
          <DialogContent
            className="top-auto bottom-0 left-0 max-h-[60dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-b-none pb-[max(1.5rem,env(safe-area-inset-bottom))]"
            data-vlo-sheet=""
          >
            <DialogClose asChild>
              <Button variant="ghost" aria-label="Close" className="absolute top-3 right-3 size-11 px-0">
                <X aria-hidden="true" className="size-4" />
              </Button>
            </DialogClose>
            <div className="grid gap-1 pr-12">
              <DialogTitle>{PANEL_NAMES[sheet.panel]}</DialogTitle>
              <DialogDescription className="sr-only">
                The words of the comment stay marked above.
              </DialogDescription>
            </div>
            <PanelBody
              editor={editor}
              panel={sheet.panel}
              form={form}
              language={language}
              itemId={item?.id}
            />
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={mine?.panel === 'shortcuts'}
        onOpenChange={(open) => {
          if (!open) closePanel();
        }}
      >
        {mine?.panel === 'shortcuts' && (
          <DialogContent className="max-w-xl" onCloseAutoFocus={backToText}>
            <DialogClose asChild>
              <Button variant="ghost" aria-label="Close shortcuts" className="absolute top-4 right-4 px-3">
                <X aria-hidden="true" className="size-4" />
              </Button>
            </DialogClose>
            <div className="grid gap-1 pr-10">
              <DialogTitle>Keyboard shortcuts</DialogTitle>
              <DialogDescription>These keys work while the cursor is in the text.</DialogDescription>
            </div>
            <ShortcutSheet form={form} />
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={mine?.panel === 'comments'}
        onOpenChange={(open) => {
          if (!open) closePanel();
        }}
      >
        {mine?.panel === 'comments' && (
          <DialogContent className="max-w-lg" onCloseAutoFocus={backIfLost}>
            <DialogClose asChild>
              <Button variant="ghost" aria-label="Close" className="absolute top-4 right-4 px-3">
                <X aria-hidden="true" className="size-4" />
              </Button>
            </DialogClose>
            <div className="grid gap-1 pr-10">
              <DialogTitle>All comments</DialogTitle>
              <DialogDescription>Only you see comments. Exports and shares leave them out.</DialogDescription>
            </div>
            <AllComments editor={editor} itemId={item?.id} onDone={closePanel} />
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={mine?.panel === 'image'}
        onOpenChange={(open) => {
          if (!open) closePanel();
        }}
      >
        {mine?.panel === 'image' && (
          <DialogContent className="max-w-md" onCloseAutoFocus={backToText}>
            <DialogClose asChild>
              <Button variant="ghost" aria-label="Close" className="absolute top-4 right-4 px-3">
                <X aria-hidden="true" className="size-4" />
              </Button>
            </DialogClose>
            <div className="grid gap-1 pr-10">
              <DialogTitle>Image</DialogTitle>
              <DialogDescription>
                The image stays where you put it in the text. Every export and backup keeps it.
              </DialogDescription>
            </div>
            <Suspense fallback={<p className="text-sm text-muted">Loading the image panel.</p>}>
              <ImagePanel editor={editor} projectId={item?.projectId ?? null} onDone={closePanel} />
            </Suspense>
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={styleMode !== null}
        onOpenChange={(open) => {
          if (!open) closePanel();
        }}
      >
        {styleMode !== null && (
          <DialogContent className="max-w-lg" onCloseAutoFocus={backToText}>
            <DialogClose asChild>
              <Button variant="ghost" aria-label="Close" className="absolute top-4 right-4 px-3">
                <X aria-hidden="true" className="size-4" />
              </Button>
            </DialogClose>
            <div className="grid gap-1 pr-10">
              <DialogTitle>{styleMode === 'new' ? 'New paragraph style' : 'Change this style'}</DialogTitle>
              <DialogDescription>
                Every paragraph with this style in the project follows a change. A format that you give a
                paragraph directly stays on that paragraph.
              </DialogDescription>
            </div>
            <Suspense fallback={<p className="text-sm text-muted">Loading the style.</p>}>
              <ParagraphStyleDialog editor={editor} mode={styleMode} onDone={closePanel} />
            </Suspense>
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={mine?.panel === 'memory'}
        onOpenChange={(open) => {
          if (!open) closePanel();
        }}
      >
        {mine?.panel === 'memory' && (
          <DialogContent
            className="top-0 right-0 left-auto h-dvh max-h-dvh w-[min(36rem,calc(100vw-1rem))] max-w-none translate-x-0 translate-y-0 content-start overflow-y-auto rounded-none border-y-0 border-r-0"
            onCloseAutoFocus={backToText}
          >
            <DialogClose asChild>
              <Button variant="ghost" aria-label="Close" className="absolute top-4 right-4 px-3">
                <X aria-hidden="true" className="size-4" />
              </Button>
            </DialogClose>
            <div className="grid gap-1 pr-10">
              <DialogTitle>Record a memory</DialogTitle>
              <DialogDescription>
                Answer a question out loud. Vlo keeps the recording with this memory, and Turn into text puts
                your words in at the cursor.
              </DialogDescription>
            </div>
            {item ? (
              <Suspense fallback={<p className="text-sm text-muted">Loading the recorder.</p>}>
                <RecordDialog
                  editor={editor}
                  projectId={item.projectId}
                  itemId={item.id}
                  language={language}
                  onDone={closePanel}
                />
              </Suspense>
            ) : (
              <p className="text-sm text-muted">Open a memory to record it.</p>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
