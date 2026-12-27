import { dayKey } from '@/features/progress/streaks';
import { isWritingTarget, keyKind, WordTally } from '@/features/buddy/keys';
import { moodAt } from '@/features/buddy/mood';
import type { BuddyChoice } from '@/features/buddy/scene';
import { animateBuddy } from './buddyView';
import { markKey } from './marks';
import type { Corner, MarkAnswer, ToWorker } from './messages';

/*
 * The counter (design 8.5) runs in each frame of the sites that the writer allowed. It listens to keys only
 * on a page that the writer marked as writing, and it keeps no character: only the number of words and keys.
 * On such a page, the top frame also shows the buddy in a corner, and the buddy writes while the writer types.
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

/** The page's own address. A frame inside the page, such as the Google Docs typing frame, takes the page's. */
function pageHref(): string {
  try {
    return window.top?.location.href ?? location.href;
  } catch {
    return location.href;
  }
}

function onKey(event: KeyboardEvent) {
  if (!isWritingTarget(event.target)) return;
  if (markKey(pageHref()) !== pageKey) {
    void check();
    return;
  }
  const kind = keyKind(event);
  if (!kind) return;
  tally.add(kind);
  // A frame inside the page, such as the Google Docs typing frame, tells the top frame's buddy to write.
  if (top) lastKeyAt = Date.now();
  else window.top?.postMessage({ source: KEY_NOTE }, '*');
}

/* The buddy in the corner: a closed shadow root, so the page's styles do not reach it, and no pointer
   events, so it never takes a click from the page. */
let corner: { host: HTMLElement; stop: () => void; key: string } | null = null;

function showCorner(choice: BuddyChoice | null, side: Corner = 'right') {
  const key = JSON.stringify([choice, side]);
  if (corner?.key === key) return;
  corner?.stop();
  corner?.host.remove();
  corner = null;
  if (!choice) return;
  const host = document.createElement('vlo-buddy');
  host.style.cssText = `all:initial;position:fixed;${side}:16px;bottom:16px;z-index:2147483646;pointer-events:none;width:120px;height:120px`;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'width:120px;height:120px;image-rendering:pixelated;border-radius:8px;box-shadow:0 4px 14px rgb(43 34 53/0.25)';
  host.attachShadow({ mode: 'closed' }).append(canvas);
  document.documentElement.append(host);
  const stop = animateBuddy(canvas, choice, 'desk', () =>
    moodAt({ lastKeyAt, now: Date.now(), cheerUntil: 0 }),
  );
  corner = { host, stop, key };
}

function onNote(event: MessageEvent) {
  if ((event.data as { source?: unknown } | null)?.source === KEY_NOTE) lastKeyAt = Date.now();
}

// Only whether the composition gave text, never the text itself.
function onComposed(event: CompositionEvent) {
  if (isWritingTarget(event.target)) tally.compositionEnd(event.data !== '');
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
  const { words, keys } = tally.take();
  if (keys > 0) void send({ type: 'count', day: dayKey(Date.now()), words, keys }).catch(() => undefined);
}

async function check() {
  const key = markKey(pageHref());
  // The words before the change belong to the page before it.
  if (key !== pageKey) listen(false);
  pageKey = key;
  const answer = await send({ type: 'mark?', key }).catch(() => undefined);
  if (stopped || key !== pageKey) return;
  const on = answer?.mark != null && !answer.paused;
  listen(on);
  if (top) showCorner(on && answer.corner !== 'off' ? answer.look : null, answer?.corner);
}

const timer = setInterval(() => {
  // The writer removed or updated the extension: its buddy leaves the page.
  if (!chrome.runtime.id) stop();
  else if (markKey(pageHref()) !== pageKey) void check();
  else flush();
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
  showCorner(null);
}

// The worker puts the counter into open pages too. The new one takes over from the one before it.
const page = globalThis as { vloCounterStop?: () => void };
page.vloCounterStop?.();
page.vloCounterStop = stop;

void check();
