import { useLiveQuery } from 'dexie-react-hooks';
import { X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { dayKey } from '@/features/progress/streaks';
import { db } from '@/lib/db';
import { cn } from '@/ui/cn';
import type { BuddyId } from './buddies';
import { BuddyFace } from './BuddyFace';
import { BuddySprite } from './BuddySprite';
import { useOpenProjectId, writtenOn } from './home';
import { keyKind, writes } from './keys';
import { CHEER_MS, moodAt } from './mood';
import { SMALL, type Frame } from './movable';
import { setBuddySettings, useBuddySettings, type BuddySettings } from './settings';
import { useSprint } from './sprint';
import { useMovable } from './useMovable';
import { BUDDY_CHANNEL, useNow, useTypingPulse } from './useTypingPulse';
import { pieceOf, sceneOf, useCareer, useWorksCount } from './works';

/** How often the editor tells the buddy page that the writer types. */
const SEND_MS = 1_000;

const number = new Intl.NumberFormat('en');
const plural = (n: number, one: string) => `${number.format(n)} ${n === 1 ? one : `${one}s`}`;

const BuddyWindow = lazy(() => import('./BuddyWindow'));

/**
 * The buddy over the app (design 8.6, ADR 0026). In the editor, a small buddy writes with the writer. A click
 * opens the full buddy over the text, and Close brings the small one back. The window stays open on each
 * screen of the app. The tab also tells the other Vlo tabs that the writer types, with the count of keys
 * only. It sends nothing over the network.
 */
export function BuddyCorner({ inEditor }: { inEditor: boolean }) {
  const settings = useBuddySettings();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  /** The field that had the focus when the buddy opened, such as the text. It gets the focus back. */
  const before = useRef<HTMLElement | null>(null);
  const [closed, setClosed] = useState(0);
  useWorksCount(settings.buddy);
  // A sprint that runs ends at its time, also with the window closed.
  useSprint();

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(BUDDY_CHANNEL);
    let keys = 0;
    const onKey = (event: KeyboardEvent) => {
      if (writes(event) && keyKind(event) !== null) keys += 1;
    };
    const timer = setInterval(() => {
      if (keys === 0) return;
      channel.postMessage({ keys });
      keys = 0;
    }, SEND_MS);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      clearInterval(timer);
      channel.close();
    };
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setClosed((n) => n + 1);
  }, []);
  useEffect(() => {
    if (closed === 0) return;
    const target = before.current?.isConnected ? before.current : opener.current;
    target?.focus({ preventScroll: true });
  }, [closed]);

  // Hide and "Bring back" each take away the button that the writer pressed, so the focus goes to the other.
  const { showInEditor } = settings;
  const shown = useRef(showInEditor);
  useEffect(() => {
    if (shown.current === showInEditor) return;
    shown.current = showInEditor;
    if (document.activeElement === document.body) opener.current?.focus({ preventScroll: true });
  }, [showInEditor]);

  if (open)
    return (
      <Suspense fallback={null}>
        <BuddyWindow onClose={close} />
      </Suspense>
    );
  if (!inEditor || settings.hidden) return null;
  const show = () => {
    const active = document.activeElement;
    before.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setOpen(true);
  };
  if (settings.buddy === null)
    return (
      <button
        ref={opener}
        type="button"
        onClick={show}
        className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 inline-flex min-h-11 items-center rounded-md border border-rule bg-bg px-3 text-sm text-muted hover:text-text max-sm:hidden print:hidden"
      >
        Meet your buddy
      </button>
    );
  if (!settings.showInEditor)
    return (
      <BuddyFace
        settings={settings}
        buddy={settings.buddy}
        label={`Bring ${settings.name} back`}
        opener={opener}
        onClick={() => {
          setBuddySettings({ showInEditor: true });
        }}
      />
    );
  return <SmallBuddy settings={settings} buddy={settings.buddy} opener={opener} onOpen={show} />;
}

const keep = (small: Frame) => {
  setBuddySettings({ small });
};

/**
 * The small buddy, with the counts of today and its progress. The writer drags it to a place, pulls its corner
 * to resize it, and hides it.
 */
function SmallBuddy({
  settings,
  buddy,
  opener,
  onOpen,
}: {
  settings: BuddySettings;
  buddy: BuddyId;
  opener: RefObject<HTMLButtonElement | null>;
  onOpen: () => void;
}) {
  const { small, name } = settings;
  const box = useRef<HTMLDivElement>(null);
  useMovable(box, small, SMALL, keep);
  const windows = useMemo(() => [window], []);
  const { lastKeyAt } = useTypingPulse(windows);
  const now = useNow(500);
  const career = useCareer();
  const { last: sprint } = useSprint();
  // The buddy cheers for each work and each sprint that ends while the writer sees it.
  const ends = `${String(career.works.length)} ${sprint?.id ?? ''}`;
  const [known, setKnown] = useState(ends);
  const [cheerUntil, setCheerUntil] = useState(0);
  if (known !== ends) {
    setKnown(ends);
    if (sprint || !known.startsWith(`${String(career.works.length)} `)) setCheerUntil(now + CHEER_MS);
  }

  const mood = moodAt({ lastKeyAt, now, cheerUntil });
  const scene = sceneOf(career, buddy);
  const share = `${String(Math.floor(scene.share * 100))}%`;
  // The news of a finished work waits until the writer stops, so it takes no attention from the text.
  const last = career.seen < career.works.length ? career.works.at(-1) : undefined;
  const news = last ? `Finished ${pieceOf(last.buddy, last.piece).form}` : '';
  const projectId = useOpenProjectId();
  const project = useLiveQuery(async () => (projectId ? db.projects.get(projectId) : undefined), [projectId]);
  const today = project && writtenOn(project, dayKey(now));
  const words = today && `${plural(today.words, 'word')} today`;
  const chars = today && plural(today.chars, 'character');
  const control =
    'absolute opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100';
  return (
    <div ref={box} className="group fixed z-20 max-sm:hidden print:hidden">
      <button
        ref={opener}
        type="button"
        data-move
        aria-label={`${name}, your writing buddy.${news && ` ${news}.`}${words && chars ? ` ${words}, ${chars}.` : ''} The work of ${name}: ${share}. Open the buddy.`}
        title="Drag to move. An arrow key moves the buddy, and Shift with an arrow key resizes it."
        onClick={onOpen}
        className="absolute inset-0 cursor-grab rounded-[var(--radius-card)] shadow-[var(--shadow-hover)] active:cursor-grabbing"
      >
        <span className="block size-full overflow-hidden rounded-[var(--radius-card)]">
          <BuddySprite scene={scene} name={name} mood={mood} view="desk" scale={8} decorative />
        </span>
        <span
          className={cn(
            'absolute grid w-max min-w-full gap-0.5 rounded-[var(--radius-card)] border border-rule bg-bg px-2 py-1.5 text-left text-xs text-text tabular-nums shadow-[var(--shadow-hover)]',
            small.x > 0.5 ? 'right-0' : 'left-0',
            small.y > 0.5 ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
          )}
        >
          {news && mood !== 'typing' && <span className="font-medium">{news}</span>}
          <span className="font-medium">{words}</span>
          <span>{chars}</span>
          <span className="flex items-center gap-1.5 text-muted">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-rule">
              <span className="block h-full rounded-full bg-accent" style={{ width: share }} />
            </span>
            {share}
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`Hide ${name}`}
        title={`The face of ${name} stays here and brings it back.`}
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        onClick={() => {
          setBuddySettings({ showInEditor: false });
        }}
        className={cn(
          control,
          'top-1 grid size-6 place-items-center rounded-md border border-rule bg-bg text-text',
          small.x > 0.5 ? 'right-1' : 'left-1',
        )}
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
      <span
        data-grip="in"
        aria-hidden="true"
        className={cn(
          control,
          "size-6 after:absolute after:right-1 after:bottom-1 after:size-2.5 after:rounded-br-[3px] after:border-r-3 after:border-b-3 after:border-[#3b3038] after:content-['']",
        )}
      />
    </div>
  );
}
