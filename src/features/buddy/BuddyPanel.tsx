import { useLiveQuery } from 'dexie-react-hooks';
import { Maximize2, Minimize2, Minus, Plus } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { endSession, projectTotals, startSession } from '@/features/focus/sessions';
import { dayKey } from '@/features/progress/streaks';
import { db, type Project } from '@/lib/db';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { Segmented } from '@/ui/segmented';
import { BuddySprite } from './BuddySprite';
import { milestone, todayOf, wordsSince } from './home';
import { IdeasPanel } from './IdeasPanel';
import { MeetBuddy } from './MeetBuddy';
import { CHEER_MS, moodAt, showNudge } from './mood';
import { NotePanel } from './NotePanel';
import { setBuddySettings, stepZoom, type BuddyPanelId, type BuddySettings } from './settings';
import { SPRINT_MINUTES, SprintPanel, type Sprint, type SprintMinutes } from './SprintPanel';
import { ProgressLine, TodayPanel } from './TodayPanel';
import { useNow } from './useTypingPulse';
import { ITEMS } from './items';
import { changeCareer, finishedBy, pieceOf, sceneOf, targetOf, type Career } from './works';
import { WorkCard, WorksPanel } from './WorksPanel';

const TABS: { value: BuddyPanelId; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'note', label: 'Note' },
  { value: 'sprint', label: 'Sprint' },
  { value: 'ideas', label: 'Ideas' },
  { value: 'works', label: 'Works' },
];
const number = new Intl.NumberFormat('en');

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button variant="ghost" className="size-11 px-0" aria-label={label} title={label} onClick={onClick}>
      {children}
    </Button>
  );
}

/**
 * The buddy panel (design 8.2 and 8.3). It renders the same in the Vlo tab, the always-on-top window and
 * the plain window. It uses no portal, so each part stays in the window that shows it.
 */
export function BuddyPanel({
  settings,
  career,
  data,
  host,
  floating,
  lastKeyAt,
  onSize,
  onFleshOut,
}: {
  settings: BuddySettings;
  /** The buddy's works, coins and items. */
  career: Career;
  /** The Library's projects and the home project, from `useHome`. Undefined while they load. */
  data: { projects: Project[]; home: Project | null } | undefined;
  /** The window that shows the panel: the tab, or the buddy window. */
  host: Window;
  floating: boolean;
  lastKeyAt: number;
  onSize: (size: BuddySettings['size']) => void;
  onFleshOut: (project: Project, topic: string) => void;
}) {
  const id = useId();
  const now = useNow(500);
  const home = data?.home ?? null;
  const total = useLiveQuery(async () => (home ? (await projectTotals(home.id)).words : 0), [home?.id]) ?? 0;
  const [meeting, setMeeting] = useState(settings.buddy === null);
  const [note, setNote] = useState('');
  const [sprint, setSprint] = useState<Sprint | null>(null);
  const [minutes, setMinutes] = useState<SprintMinutes>(SPRINT_MINUTES[1]);
  const [lastSprint, setLastSprint] = useState('');
  const [cheerUntil, setCheerUntil] = useState(0);
  const [announce, setAnnounce] = useState('');
  const today = home ? todayOf(home, total, dayKey(now)) : null;
  const [seen, setSeen] = useState<{ home: string | null; words: number | null } | null>(null);
  const [starting, setStarting] = useState(false);

  // The live region speaks at each quarter of the goal, and the buddy cheers at the goal (design 8.4). A
  // change of the home project only sets the new count.
  const words = today?.words ?? null;
  const homeId = home?.id ?? null;
  if (seen?.home !== homeId || seen.words !== words) {
    setSeen({ home: homeId, words });
    const before = seen?.home === homeId ? seen.words : null;
    const crossed =
      before !== null && words !== null && today?.goal ? milestone(before, words, today.goal) : null;
    if (crossed === 100) {
      setAnnounce('You met the goal of today.');
      setCheerUntil(now + CHEER_MS);
    } else if (crossed !== null) setAnnounce(`${String(crossed)}% of the goal of today.`);
  }

  // A finished work: the buddy cheers, and its cover waits in the panel until the writer puts it away.
  const finished = career.works.length;
  const [known, setKnown] = useState(finished);
  const last = career.seen < finished ? career.works.at(-1) : undefined;
  if (known !== finished) {
    setKnown(finished);
    if (finished > known && last) {
      setCheerUntil(now + CHEER_MS);
      setAnnounce(`${settings.name} finished ${pieceOf(last.buddy, last.piece).title}.`);
    }
  }
  const opened = ITEMS.filter(
    (item) => 'works' in item && item.works > career.seen && item.works <= finished,
  ).map((item) => item.label);

  const sprintWords = (sprint: Sprint, project: Project) =>
    wordsSince(sprint.startVlo, project.settings.wordsByDay ?? {}) +
    wordsSince(sprint.startElsewhere, project.settings.elsewhereByDay ?? {});

  const endSprint = async (done: Sprint) => {
    setSprint(null);
    const project = await db.projects.get(done.projectId);
    const wordsDone = project ? sprintWords(done, project) : 0;
    await endSession(done.sessionId, wordsDone, 0);
    const text = `You wrote ${number.format(wordsDone)} ${wordsDone === 1 ? 'word' : 'words'} in the sprint.`;
    setLastSprint(text);
    setAnnounce(text);
    setCheerUntil(Date.now() + CHEER_MS);
  };

  // The sprint ends at its time, also when the writer looks at another panel.
  useEffect(() => {
    if (!sprint) return;
    const timer = setTimeout(() => void endSprint(sprint), Math.max(0, sprint.endsAt - Date.now()));
    return () => {
      clearTimeout(timer);
    };
  });

  // Zoom keys in the buddy window. In the tab, the browser's own zoom keys stay as they are.
  useEffect(() => {
    if (!floating) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const by =
        event.key === '0' ? 0 : event.key === '-' ? -1 : event.key === '=' || event.key === '+' ? 1 : null;
      if (by === null) return;
      event.preventDefault();
      setBuddySettings({ zoom: stepZoom(settings.zoom, by) });
    };
    host.addEventListener('keydown', onKey);
    return () => {
      host.removeEventListener('keydown', onKey);
    };
  }, [floating, host, settings.zoom]);

  const { buddy } = settings;
  const mood = moodAt({ lastKeyAt, now, cheerUntil });
  const compact = settings.size === 'compact';
  const zoomStyle = { zoom: settings.zoom / 100 };

  if (meeting || !buddy) {
    return (
      <div className="p-4" style={zoomStyle}>
        {meeting ? (
          <MeetBuddy
            settings={settings}
            onDone={() => {
              setMeeting(false);
            }}
            onLater={() => {
              setMeeting(false);
            }}
          />
        ) : (
          <div className="grid justify-items-start gap-3">
            <p className="text-sm text-muted">
              A writing buddy writes when you write, and dozes when you stop.
            </p>
            <Button
              onClick={() => {
                setMeeting(true);
              }}
            >
              Meet your buddy
            </Button>
          </div>
        )}
      </div>
    );
  }

  const scene = sceneOf(career, buddy);
  const piece = finishedBy(career, buddy);
  const target = targetOf(piece);
  const countLine = today
    ? today.goal
      ? `${number.format(today.words)} of ${number.format(today.goal)} words today`
      : `${number.format(today.words)} ${today.words === 1 ? 'word' : 'words'} today`
    : '';

  const sizeButton = (
    <IconButton
      label={compact ? 'Show all of the buddy' : 'Make the buddy small'}
      onClick={() => {
        const size = compact ? 'expanded' : 'compact';
        setBuddySettings({ size });
        onSize(size);
      }}
    >
      {compact ? (
        <Maximize2 aria-hidden="true" className="size-4" />
      ) : (
        <Minimize2 aria-hidden="true" className="size-4" />
      )}
    </IconButton>
  );

  return (
    <section aria-label={`${settings.name}, your writing buddy`} className="grid gap-4 p-4" style={zoomStyle}>
      <p role="status" className="sr-only">
        {announce}
      </p>
      <header className={cn('flex gap-4', compact ? 'items-center' : 'flex-col items-center text-center')}>
        <div className="relative shrink-0">
          {!settings.hidden && (
            <BuddySprite
              scene={scene}
              name={settings.name}
              mood={mood}
              view={compact ? 'desk' : 'room'}
              scale={compact ? 3 : 4}
              showWord={!compact}
            />
          )}
          {showNudge(lastKeyAt, now) && !compact && (
            <p className="absolute -top-3 left-1/2 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-[var(--radius-card)] border border-rule bg-surface px-3 py-1.5 text-sm shadow-[var(--shadow-hover)]">
              Shall we write one line?
            </p>
          )}
        </div>
        <div className={cn('grid min-w-0 gap-1.5', compact ? 'flex-1' : 'w-full')}>
          <h1 className="truncate font-display text-xl font-semibold">{settings.name}</h1>
          <p className="text-sm tabular-nums">
            {!compact && `Writing ${pieceOf(buddy, piece).form}: `}
            {number.format(Math.min(career.words, target))} of {number.format(target)} words
          </p>
          <ProgressLine share={scene.share} />
          {today && <p className="text-sm text-muted tabular-nums">{countLine}</p>}
        </div>
        {compact && sizeButton}
      </header>

      {!compact && last && (
        <div className="grid gap-3 rounded-[var(--radius-card)] border border-rule bg-surface p-4">
          <h2 className="font-display text-lg font-semibold">
            {finished - career.seen === 1
              ? `${settings.name} finished ${pieceOf(last.buddy, last.piece).form}.`
              : `${settings.name} finished ${String(finished - career.seen)} works.`}
          </h2>
          <WorkCard work={last} author={settings.name} />
          {opened.length > 0 && (
            <p className="text-sm text-muted">New in the shop, with no coins: {opened.join(', ')}.</p>
          )}
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              changeCareer((now) => ({ ...now, seen: now.works.length }));
            }}
          >
            Put it on the shelf
          </Button>
        </div>
      )}

      {!compact &&
        (home && data && today ? (
          <>
            <div className="justify-self-center">
              <Segmented
                label="Buddy tools"
                value={settings.panel}
                options={TABS}
                onChange={(panel) => {
                  setBuddySettings({ panel });
                }}
              />
            </div>
            <div id={`${id}-panel`}>
              {settings.panel === 'today' && (
                <TodayPanel projects={data.projects} home={home} today={today} />
              )}
              {settings.panel === 'note' && <NotePanel home={home} note={note} onNote={setNote} />}
              {settings.panel === 'sprint' && (
                <SprintPanel
                  sprint={sprint}
                  words={sprint?.projectId === home.id ? sprintWords(sprint, home) : 0}
                  now={now}
                  minutes={minutes}
                  onMinutes={setMinutes}
                  last={lastSprint}
                  onStart={() => {
                    // A second click while the first start saves would start a second session.
                    if (starting) return;
                    setStarting(true);
                    void startSession(home.id, minutes)
                      .then((session) => {
                        setSprint({
                          sessionId: session.id,
                          projectId: home.id,
                          minutes,
                          endsAt: Date.now() + minutes * 60_000,
                          startVlo: { ...home.settings.wordsByDay },
                          startElsewhere: { ...home.settings.elsewhereByDay },
                        });
                        setAnnounce(`The sprint of ${String(minutes)} minutes started.`);
                      })
                      .catch(() => {
                        setAnnounce('Vlo could not start the sprint on this device.');
                      })
                      .finally(() => {
                        setStarting(false);
                      });
                  }}
                  onStop={() => {
                    if (sprint) void endSprint(sprint);
                  }}
                />
              )}
              {settings.panel === 'works' && (
                <WorksPanel career={career} buddy={buddy} name={settings.name} />
              )}
              {settings.panel === 'ideas' && (
                <IdeasPanel
                  home={home}
                  note={note}
                  onUse={(prompt) => {
                    setNote((text) =>
                      text.trim() === '' ? `${prompt}\n\n` : `${text.trimEnd()}\n\n${prompt}\n\n`,
                    );
                    setBuddySettings({ panel: 'note' });
                  }}
                  onFleshOut={(topic) => {
                    onFleshOut(home, topic);
                  }}
                />
              )}
            </div>
          </>
        ) : data ? (
          <p className="text-sm text-muted">
            Your buddy needs a project to write in.{' '}
            <Link to="/" className="underline underline-offset-2">
              Start a project in the Library
            </Link>
            .
          </p>
        ) : null)}

      {!compact && (
        <footer className="flex flex-wrap items-center gap-1 border-t border-rule pt-3">
          <IconButton
            label="Zoom out"
            onClick={() => {
              setBuddySettings({ zoom: stepZoom(settings.zoom, -1) });
            }}
          >
            <Minus aria-hidden="true" className="size-4" />
          </IconButton>
          <Button
            variant="ghost"
            className="min-w-16 px-2 tabular-nums"
            aria-label={`Zoom ${String(settings.zoom)}%. Reset to 100%`}
            onClick={() => {
              setBuddySettings({ zoom: stepZoom(settings.zoom, 0) });
            }}
          >
            {settings.zoom}%
          </Button>
          <IconButton
            label="Zoom in"
            onClick={() => {
              setBuddySettings({ zoom: stepZoom(settings.zoom, 1) });
            }}
          >
            <Plus aria-hidden="true" className="size-4" />
          </IconButton>
          {sizeButton}
          <details className="relative ml-auto">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-md px-3 text-sm font-medium text-muted hover:bg-surface hover:text-text">
              Buddy settings
            </summary>
            <div className="absolute right-0 bottom-full z-10 mb-2 grid w-56 gap-1 rounded-[var(--radius-card)] border border-rule bg-bg p-2 shadow-[var(--shadow-hover)]">
              <Button
                variant="ghost"
                className="justify-start"
                onClick={() => {
                  setMeeting(true);
                }}
              >
                Change the buddy or its name
              </Button>
              <Button
                variant="ghost"
                className="justify-start"
                aria-pressed={settings.hidden}
                onClick={() => {
                  setBuddySettings({ hidden: !settings.hidden });
                }}
              >
                Hide the picture
              </Button>
              <Button
                variant="ghost"
                className="justify-start"
                aria-pressed={settings.showInEditor}
                onClick={() => {
                  setBuddySettings({ showInEditor: !settings.showInEditor });
                }}
              >
                Show in the editor
              </Button>
            </div>
          </details>
        </footer>
      )}
    </section>
  );
}
