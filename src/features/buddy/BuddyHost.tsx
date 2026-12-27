import { useLiveQuery } from 'dexie-react-hooks';
import { GripHorizontal, PictureInPicture2, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { db, type Project } from '@/lib/db';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { BuddyFace } from './BuddyFace';
import { BuddyPanel } from './BuddyPanel';
import { canFloat, openBuddyWindow, openPlainWindow, WINDOW_SIZE, type BuddySize } from './buddyWindow';
import { useHome } from './home';
import { isHello, postAck, postHost, postLook, readBatch, takeBatch } from './relay';
import type { BuddyChoice } from './scene';
import { useBuddySettings } from './settings';
import { BUDDY_CHANNEL, useTypingPulse } from './useTypingPulse';
import { sceneOf, useCareer, useWorksCount } from './works';

const AssistantPanel = lazy(() => import('@/features/ai/AssistantPanel'));

/** The brainstorm that "Flesh it out" opens in this tab, with the project's items for the Assistant. */
function Brainstorm({ project, topic, onClose }: { project: Project; topic: string; onClose: () => void }) {
  const items = useLiveQuery(() => db.items.where('projectId').equals(project.id).toArray(), [project.id]);
  return (
    <section aria-labelledby="buddy-brainstorm" className="grid gap-3 border-t border-rule pt-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="buddy-brainstorm" className="font-display text-xl font-semibold">
          Flesh it out
        </h2>
        <Button variant="ghost" className="size-11 px-0" aria-label="Close the brainstorm" onClick={onClose}>
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
      {items && (
        <Suspense fallback={<p className="text-sm text-muted">Loading the Assistant.</p>}>
          <AssistantPanel
            project={project}
            items={items}
            item={undefined}
            kind={null}
            initialAction="brainstorm"
            initialTopic={topic}
          />
        </Suspense>
      )}
    </section>
  );
}

/**
 * The full buddy (design 8.2): the panel, its button bar and its window that stays on top. It takes the counts
 * of the extension while it is open. The buddy page shows it, the small window (`?window=1`) shows it, and
 * the editor shows it over the text (ADR 0026).
 */
export function BuddyHost({ where, onClose }: { where: 'page' | 'window' | 'editor'; onClose: () => void }) {
  const settings = useBuddySettings();
  const data = useHome(settings.homeProjectId);
  const homeId = data?.home?.id ?? null;
  const career = useCareer();
  useWorksCount(settings.buddy);
  const [floating, setFloating] = useState<Window | null>(null);
  const [problem, setProblem] = useState('');
  const [brainstorm, setBrainstorm] = useState<{ projectId: string; topic: string; at: number } | null>(null);
  const windows = useMemo(() => [window, floating], [floating]);
  const { lastKeyAt, pulse } = useTypingPulse(windows);
  // One node holds the panel in the tab and in the buddy window, so a move between them keeps its state.
  const [slot] = useState(() => document.createElement('div'));
  const inTab = useRef<HTMLDivElement>(null);

  const { buddy, name } = settings;
  const scene = buddy && sceneOf(career, buddy);
  // One whole percent is enough for the extension, so it does not hear of each word.
  const look = scene && JSON.stringify({ name, ...scene, share: Math.floor(scene.share * 100) / 100 });

  // The relay (design 8.5): the extension gives its counts to the last buddy that opened.
  useEffect(() => {
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(BUDDY_CHANNEL);
    const onMessage = (event: MessageEvent) => {
      const batch = readBatch(event, window.location.origin);
      if (!batch) return;
      pulse(batch.keys);
      channel?.postMessage({ keys: batch.keys });
      takeBatch(batch, homeId)
        .then((taken) => {
          if (taken) postAck(batch.id);
        })
        // With no ack, the extension keeps the words and sends them again.
        .catch(() => undefined);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      channel?.close();
    };
  }, [pulse, homeId]);

  // The buddy says that it is here when it opens, when it gets a home project for the words that wait, and
  // when the extension asks, such as after an update of the extension.
  const hasHome = homeId !== null;
  useEffect(() => {
    const say = () => {
      postHost(true);
    };
    const onHello = (event: MessageEvent) => {
      if (isHello(event, window.location.origin)) say();
    };
    say();
    window.addEventListener('message', onHello);
    return () => {
      window.removeEventListener('message', onHello);
      postHost(false);
    };
  }, [hasHome]);

  useEffect(() => {
    if (look === null) return;
    const say = () => {
      postLook(JSON.parse(look) as BuddyChoice);
    };
    const onHello = (event: MessageEvent) => {
      if (isHello(event, window.location.origin)) say();
    };
    say();
    window.addEventListener('message', onHello);
    return () => {
      window.removeEventListener('message', onHello);
    };
  }, [look]);

  useLayoutEffect(() => {
    (floating ? floating.document.body : inTab.current)?.append(slot);
  }, [floating, slot]);

  // When the writer closes the buddy window, the panel comes back to the tab. In the editor, the small buddy
  // comes back. The window closes with this screen, because its panel belongs to it.
  useEffect(() => {
    if (!floating) return;
    const back = () => {
      setFloating(null);
      if (where === 'editor') onClose();
    };
    floating.addEventListener('pagehide', back);
    return () => {
      floating.removeEventListener('pagehide', back);
    };
  }, [floating, where, onClose]);
  useEffect(() => () => floating?.close(), [floating]);

  const popOut = async () => {
    setProblem('');
    if (!canFloat()) {
      if (!openPlainWindow())
        setProblem('The browser stopped the window. Let this site open pop-ups, then try again.');
      return;
    }
    try {
      setFloating(await openBuddyWindow(settings.size));
    } catch {
      setProblem('The browser did not open the window. Try again.');
    }
  };

  const resize = (size: BuddySize) => {
    const target = floating ?? (where === 'window' ? window : null);
    target?.resizeTo(WINDOW_SIZE[size].width, WINDOW_SIZE[size].height);
  };

  const host = floating ?? window;
  const panel = (
    <BuddyPanel
      settings={settings}
      career={career}
      data={data}
      host={host}
      floating={floating !== null || where === 'window'}
      lastKeyAt={lastKeyAt}
      {...((floating !== null || where !== 'editor') && { onSize: resize })}
      onFleshOut={(project, topic) => {
        setBrainstorm({ projectId: project.id, topic, at: Date.now() });
        window.focus();
      }}
    />
  );
  // The brainstorm reads the project as it is now, so it closes when the project leaves Drafting mode.
  const brainstormProject = brainstorm && data?.projects.find((p) => p.id === brainstorm.projectId);

  const met = buddy !== null;

  return (
    <>
      <header
        className={cn(
          'flex items-center justify-between gap-2',
          // Close stays in view while the writer scrolls.
          where !== 'page' && 'sticky top-0 z-10 bg-bg',
        )}
      >
        {where === 'page' && (
          <Link to="/" className="font-display text-2xl font-semibold text-text no-underline">
            Vlo
          </Link>
        )}
        {where === 'editor' && (
          <button
            type="button"
            data-move
            aria-label="Move the buddy window"
            title="Drag to move. An arrow key moves the window, and Shift with an arrow key resizes it."
            className="flex min-h-11 flex-1 cursor-grab items-center rounded-md px-3 text-muted hover:text-text active:cursor-grabbing"
          >
            <GripHorizontal aria-hidden="true" className="size-4" />
          </button>
        )}
        <div className="ml-auto flex items-center gap-1">
          {!floating && met && (where !== 'window' || canFloat()) && (
            <Button variant={where === 'page' ? 'outline' : 'ghost'} onClick={() => void popOut()}>
              <PictureInPicture2 aria-hidden="true" className="size-4" />
              {where === 'window' ? 'Keep on top' : 'Pop out'}
            </Button>
          )}
          <Button variant={where === 'page' ? 'outline' : 'ghost'} onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
            Close
          </Button>
        </div>
      </header>
      {problem && (
        <p role="alert" className="text-sm text-accent-text">
          {problem}
        </p>
      )}
      {floating && (
        <div
          data-floating
          className="grid justify-items-start gap-3 rounded-[var(--radius-card)] border border-rule p-6"
        >
          <h1 className="font-display text-2xl font-semibold">Your buddy is in its own window.</h1>
          <p className="text-sm text-muted">
            The window stays on top of your other windows. Keep this {where === 'window' ? 'window' : 'tab'}{' '}
            open.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              floating.close();
            }}
          >
            Bring it back
          </Button>
        </div>
      )}
      <div
        ref={inTab}
        className={cn(
          floating && 'hidden',
          where === 'page' && 'rounded-[var(--radius-card)] border border-rule',
        )}
      />
      {createPortal(panel, slot)}
      {floating &&
        where === 'editor' &&
        buddy &&
        createPortal(
          <BuddyFace
            settings={settings}
            buddy={buddy}
            label={`${name} is in its own window. Bring it back`}
            onClick={() => {
              floating.close();
            }}
          />,
          document.body,
        )}
      {!floating && met && !canFloat() && where !== 'window' && (
        <p className="text-sm text-muted">
          This browser has no window that stays on top. Pop out opens a small window that you can put beside
          your writing.
        </p>
      )}
      {brainstorm && brainstormProject?.aiMode === 'cowriter' && (
        <Brainstorm
          key={brainstorm.at}
          project={brainstormProject}
          topic={brainstorm.topic}
          onClose={() => {
            setBrainstorm(null);
          }}
        />
      )}
    </>
  );
}
