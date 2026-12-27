import { dayKey } from '@/features/progress/streaks';
import { isWritingTarget, keyKind, WordTally } from '@/features/buddy/keys';
import { markKey } from './marks';
import type { MarkAnswer, ToWorker } from './messages';

/*
 * The counter (design 8.5) runs in each frame of each page. It listens to keys only on a page that the
 * writer marked as writing, and it keeps no character: only the number of words and keys.
 */

const SEND_MS = 2_000;
const tally = new WordTally();
let listening = false;

const send = (message: ToWorker) => chrome.runtime.sendMessage<MarkAnswer | undefined>(message);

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
  const kind = keyKind(event);
  if (kind) tally.add(kind);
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
  if (!on) tally.take();
}

async function check() {
  const answer = await send({ type: 'mark?', key: markKey(pageHref()) }).catch(() => undefined);
  listen(answer?.mark != null && !answer.paused);
}

setInterval(() => {
  if (!listening) return;
  const { words, keys } = tally.take();
  if (keys > 0) void send({ type: 'count', day: dayKey(Date.now()), words, keys }).catch(() => undefined);
}, SEND_MS);

chrome.runtime.onMessage.addListener((message) => {
  if ((message as { type?: unknown }).type === 'mark-changed') void check();
  return undefined;
});

void check();
