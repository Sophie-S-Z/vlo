import { dayKey } from '@/features/progress/streaks';
import { keyKind, WordTally, writes } from '@/features/buddy/keys';
import { moodAt } from '@/features/buddy/mood';
import { placeBuddy, placeFace, type Corner } from './corner';
import { markKey } from './marks';
import type { MarkAnswer, Place, ToWorker } from './messages';

/*
 * The counter (design 8.5) runs in each frame of the sites that the writer allowed. It listens to keys only
 * on a page that the writer marked as writing, and it keeps no text: only the number of words, characters
 * and keys. On such a page, the top frame also shows the buddy, which writes while the writer types.
 */

const SEND_MS = 2_000;
const tally = new WordTally();
let listening = false;
let stopped = false;
let lastKeyAt: number | null = null;
const KEY_NOTE = 'vlo-buddy-key';
const top = window.top === window;
/** The mark key of the page. A site can change its address with no new page load. */
let pageKey: string | null = null;

// Async, because the call throws at once when the extension went away.
const send = async (message: ToWorker) => chrome.runtime.sendMessage<MarkAnswer | undefined>(message);
const tell = (message: ToWorker) => {
  send(message).catch(() => undefined);
};

/** The page's own address. A frame inside the page, such as the Google Docs typing frame, takes the page's. */
function pageHref(): string {
  try {
    return window.top?.location.href ?? location.href;
  } catch {
    return location.href;
  }
}

function onKey(event: KeyboardEvent) {
  if (!writes(event)) return;
  if (markKey(pageHref()) !== pageKey) {
    void check();
    return;
  }
  if (event.isComposing) tally.composing(event.code);
  const kind = keyKind(event);
  if (!kind) return;
  tally.add(kind);
  // A frame inside the page, such as the Google Docs typing frame, tells the top frame's buddy to write.
  if (top) lastKeyAt = Date.now();
  else window.top?.postMessage({ source: KEY_NOTE }, '*');
}

let corner: Corner | null = null;
let tucked = false;

/** Shows the buddy or its face on a page that counts, changes it, or takes it away. */
function showBuddy(answer: MarkAnswer | null) {
  if (!answer?.look || answer.place.hidden) {
    corner?.remove();
    corner = null;
    return;
  }
  const view = { ...answer, look: answer.look };
  const nextTucked = answer.place.tucked;
  if (corner && nextTucked === tucked) {
    corner.update(view);
    return;
  }
  // The writer hid the buddy or brought it back.
  corner?.remove();
  tucked = nextTucked;
  const act = {
    open: () => {
      tell({ type: 'open-buddy' });
    },
    peek: () => {
      void check();
    },
    keep: (place: Partial<Place>) => {
      tell({ type: 'place', ...place });
    },
  };
  corner = tucked
    ? placeFace(view, act)
    : placeBuddy(view, () => moodAt({ lastKeyAt, now: Date.now(), cheerUntil: 0 }), act);
}

function onNote(event: MessageEvent) {
  if ((event.data as { source?: unknown } | null)?.source === KEY_NOTE) lastKeyAt = Date.now();
}

function onComposed(event: CompositionEvent) {
  if (writes(event)) tally.composed(event.data);
}

function listen(on: boolean) {
  if (on === listening) return;
  listening = on;
  const change = on ? addEventListener : removeEventListener;
  change('keydown', onKey, true);
  change('compositionend', onComposed, true);
  if (top) change('message', onNote);
  if (!on) flush();
}

function flush() {
  const counts = tally.take();
  if (counts) tell({ type: 'count', day: dayKey(Date.now()), ...counts });
}

async function check() {
  const key = markKey(pageHref());
  // The words before the change belong to the page before it.
  if (key !== pageKey) listen(false);
  pageKey = key;
  const answer = await send({ type: 'mark?', key, day: dayKey(Date.now()) }).catch(() => undefined);
  if (stopped || key !== pageKey) return;
  const on = answer?.mark != null && !answer.paused;
  listen(on);
  if (top) showBuddy(on ? answer : null);
}

/** False in a page that is older than the installed extension. There, `chrome.runtime` itself goes away. */
const alive = () => (chrome as { runtime?: { id?: string } }).runtime?.id !== undefined;

const timer = setInterval(() => {
  // The writer removed or updated the extension: its buddy leaves the page.
  if (!alive()) stop();
  else if (markKey(pageHref()) !== pageKey) void check();
  else {
    flush();
    // The buddy shows the new counts while the writer types here, or in a frame of the page.
    if (corner && lastKeyAt !== null && Date.now() - lastKeyAt < 3 * SEND_MS) void check();
  }
}, SEND_MS);

// The last words before the writer leaves the page.
addEventListener('pagehide', flush);

chrome.runtime.onMessage.addListener((message) => {
  if (!stopped && (message as { type?: unknown }).type === 'mark-changed') void check();
  return undefined;
});

function stop() {
  stopped = true;
  clearInterval(timer);
  listen(false);
  showBuddy(null);
}

// The worker puts the counter into open pages too. The new one takes over from the one before it.
const page = globalThis as { vloCounterStop?: () => void };
page.vloCounterStop?.();
page.vloCounterStop = stop;

void check();
