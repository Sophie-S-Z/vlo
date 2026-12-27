import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { BuddySprite } from './BuddySprite';
import { isWritingTarget, keyKind } from './keys';
import { CHEER_MS, moodAt } from './mood';
import { useBuddySettings } from './settings';
import { BUDDY_CHANNEL, useNow, useTypingPulse } from './useTypingPulse';
import { pieceOf, sceneOf, useCareer, useWorksCount } from './works';

/** How often the editor tells the buddy page that the writer types. */
const SEND_MS = 1_000;

/**
 * The buddy in the editor (design 8.6): a small buddy in a corner that writes with the writer, and a link to
 * the buddy page, where a finished work waits. The tab also tells the buddy page and window that the writer types, with the count of
 * keys only. It sends nothing over the network.
 */
export function EditorBuddy() {
  const settings = useBuddySettings();
  const windows = useMemo(() => [window], []);
  const { lastKeyAt } = useTypingPulse(windows);
  const now = useNow(500);
  const career = useCareer();
  useWorksCount(settings.buddy);
  const finished = career.works.length;
  const [known, setKnown] = useState(finished);
  const [cheerUntil, setCheerUntil] = useState(0);
  if (known !== finished) {
    setKnown(finished);
    if (finished > known) setCheerUntil(now + CHEER_MS);
  }

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(BUDDY_CHANNEL);
    let keys = 0;
    const onKey = (event: KeyboardEvent) => {
      if (isWritingTarget(event.target) && keyKind(event) !== null) keys += 1;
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

  if (!settings.showInEditor || settings.hidden) return null;
  const corner =
    'fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 max-sm:hidden print:hidden';

  if (settings.buddy === null)
    return (
      <Link
        to="/buddy"
        className={`${corner} inline-flex min-h-11 items-center rounded-md border border-rule bg-bg px-3 text-sm text-muted no-underline hover:text-text`}
      >
        Meet your buddy
      </Link>
    );

  const mood = moodAt({ lastKeyAt, now, cheerUntil });
  // The news of a finished work waits until the writer stops, so it takes no attention from the text.
  const last = career.seen < finished ? career.works.at(-1) : undefined;
  const news = last ? `Finished ${pieceOf(last.buddy, last.piece).form}` : '';
  return (
    <Link
      to="/buddy"
      aria-label={`${settings.name}, your writing buddy.${news && ` ${news}.`} Open the buddy page.`}
      className={`${corner} block rounded-[var(--radius-card)] shadow-[var(--shadow-hover)] transition-transform duration-(--dur-micro) hover:-translate-y-0.5`}
    >
      <BuddySprite
        scene={sceneOf(career, settings.buddy)}
        name={settings.name}
        mood={mood}
        view="desk"
        decorative
      />
      {news && mood !== 'typing' && (
        <span className="absolute right-0 bottom-full mb-1.5 w-max rounded-md border border-rule bg-bg px-2 py-1 text-xs font-medium text-text">
          {news}
        </span>
      )}
    </Link>
  );
}
