import { useLiveQuery } from 'dexie-react-hooks';
import { PictureInPicture2, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router';
import { db, type Project } from '@/lib/db';
import { Button } from '@/ui/button';
import { BuddyPanel } from './BuddyPanel';
import { canFloat, openBuddyWindow, openPlainWindow, WINDOW_SIZE, type BuddySize } from './buddyWindow';
import { useHome } from './home';
import { postAck, postHost, postLook, readBatch, takeBatch } from './relay';
import { useBuddySettings } from './settings';
import { BUDDY_CHANNEL, useTypingPulse } from './useTypingPulse';
import { useCareer, useWorksCount } from './works';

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
 * The buddy page (design 8.2). It hosts the buddy for the extension, and it opens the window that stays on
 * top. In the small window of Safari (`?window=1`), the page is the buddy window itself.
 */
export function BuddyPage() {
  const settings = useBuddySettings();
  const plain = useSearchParams()[0].get('window') === '1';
  const data = useHome(settings.homeProjectId);
  const homeId = data?.home?.id ?? null;
  const career = useCareer();
  useWorksCount(settings.buddy);
  const [floating, setFloating] = useState<Window | null>(null);
  const [problem, setProblem] = useState('');
  const [brainstorm, setBrainstorm] = useState<{ projectId: string; topic: string } | null>(null);
  const windows = useMemo(() => [window, floating], [floating]);
  const { lastKeyAt, pulse } = useTypingPulse(windows);
  // One node holds the panel in the tab and in the buddy window, so a move between them keeps its state.
  const [slot] = useState(() => document.createElement('div'));
  const inTab = useRef<HTMLDivElement>(null);

  // The relay (design 8.5): this page tells the extension that it hosts the buddy, and takes its counts. The
  // small window of Safari leaves that to the tab that opened it, and gets the keys over the channel.
  useEffect(() => {
    if (plain) return;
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
  }, [plain, pulse, homeId]);

  useEffect(() => {
    if (plain) return;
    postHost(true);
    return () => {
      postHost(false);
    };
  }, [plain]);

  const { buddy, name } = settings;
  const { room, outfit, seen: books } = career;
  useEffect(() => {
    if (!plain && buddy !== null) postLook({ name, buddy, room, outfit, books });
  }, [plain, name, buddy, room, outfit, books]);

  useLayoutEffect(() => {
    (floating ? floating.document.body : inTab.current)?.append(slot);
  }, [floating, slot]);

  // The buddy window closes with this tab. When the writer closes it, the panel comes back to the tab.
  useEffect(() => {
    if (!floating) return;
    const back = () => {
      setFloating(null);
    };
    floating.addEventListener('pagehide', back);
    return () => {
      floating.removeEventListener('pagehide', back);
    };
  }, [floating]);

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
    const target = floating ?? (plain ? window : null);
    target?.resizeTo(WINDOW_SIZE[size].width, WINDOW_SIZE[size].height);
  };

  const host = floating ?? window;
  const panel = (
    <BuddyPanel
      settings={settings}
      career={career}
      data={data}
      host={host}
      floating={floating !== null || plain}
      lastKeyAt={lastKeyAt}
      onSize={resize}
      onFleshOut={(project, topic) => {
        setBrainstorm({ projectId: project.id, topic });
        window.focus();
      }}
    />
  );
  // The brainstorm reads the project as it is now, so it closes when the project leaves Drafting mode.
  const brainstormProject = brainstorm && data?.projects.find((p) => p.id === brainstorm.projectId);

  if (plain) return <main className="min-h-dvh bg-bg text-text">{panel}</main>;

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-xl content-start gap-6 px-4 py-6">
      <header className="flex items-center justify-between gap-4">
        <Link to="/" className="font-display text-2xl font-semibold text-text no-underline">
          Vlo
        </Link>
        {!floating && settings.buddy !== null && (
          <Button onClick={() => void popOut()}>
            <PictureInPicture2 aria-hidden="true" className="size-4" />
            Pop out
          </Button>
        )}
      </header>
      {problem && (
        <p role="alert" className="text-sm text-accent-text">
          {problem}
        </p>
      )}
      {floating ? (
        <div className="grid justify-items-start gap-3 rounded-[var(--radius-card)] border border-rule p-6">
          <h1 className="font-display text-2xl font-semibold">Your buddy is in its own window.</h1>
          <p className="text-sm text-muted">
            The window stays on top of your other windows. Keep this tab open.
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
      ) : null}
      <div ref={inTab} className={floating ? 'hidden' : 'rounded-[var(--radius-card)] border border-rule'} />
      {createPortal(panel, slot)}
      {!floating && settings.buddy !== null && !canFloat() && (
        <p className="text-sm text-muted">
          This browser has no window that stays on top. Pop out opens a small window that you can put beside
          your writing.
        </p>
      )}
      {brainstorm && brainstormProject?.aiMode === 'cowriter' && (
        <Brainstorm
          project={brainstormProject}
          topic={brainstorm.topic}
          onClose={() => {
            setBrainstorm(null);
          }}
        />
      )}
    </main>
  );
}
