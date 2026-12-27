import { readChoice, type BuddyChoice } from '@/features/buddy/scene';
import { readFrame, SMALL_START } from '@/features/buddy/movable';
import { ack, addCounts, countOf, nextBatch, waitingWords } from './ledger';
import { sitePattern, VLO, type Mark } from './marks';
import type { MarkAnswer, Place, PopupState, ToPage, ToWorker } from './messages';

/*
 * The worker (design 8.5): it keeps the marks and the counts in extension storage, and it gives the counts to
 * the last Vlo tab that shows the buddy. It puts the counter only into the sites that the writer allowed. It
 * makes no network request.
 */

/** The buddy opens in a small window of its own, which the writer can move, resize and close. */
const BUDDY_WINDOW = { url: `${VLO}/buddy?window=1`, type: 'popup', width: 400, height: 720 } as const;
const COUNTER = 'counter';
/** The messages that the worker answers before the writer says yes on the welcome page. */
const BEFORE_YES = new Set<ToWorker['type']>(['state', 'agree', 'open-buddy']);
const store = chrome.storage.local;

async function value<T>(key: string, empty: T): Promise<T> {
  const found = (await store.get(key))[key];
  return found === undefined ? empty : (found as T);
}
const marks = () => value<Record<string, Mark>>('marks', {});
/** The Vlo tabs that show the buddy, the last one at the end. */
const hosts = () => value<number[]>('hosts', []);
async function setHost(tabId: number, on: boolean) {
  const others = (await hosts()).filter((id) => id !== tabId);
  await store.set({ hosts: on ? [...others, tabId] : others });
}
const look = () => value<BuddyChoice | null>('look', null);
const place = () => value<Place>('place', { frame: SMALL_START, hidden: false, tucked: false });
const agreed = () => value('agreed', false);

const allowed = (key: string) => chrome.permissions.contains({ origins: [sitePattern(key)] });

/** Puts the counter into the pages of each site that has a mark and that the writer allowed. */
async function placeCounter() {
  const matches: string[] = [];
  for (const key of Object.keys(await marks())) {
    const site = sitePattern(key);
    if (!matches.includes(site) && (await allowed(key))) matches.push(site);
  }
  const js = ['counter.js'];
  await chrome.scripting.unregisterContentScripts({ ids: [COUNTER] }).catch(() => undefined);
  if (matches.length === 0) return;
  await chrome.scripting.registerContentScripts([
    // The typing frame of Google Docs is an about:blank page, so the counter goes by the page around it.
    { id: COUNTER, js, matches, allFrames: true, matchOriginAsFallback: true, runAt: 'document_start' },
  ]);
  // The pages that are open already. A second counter in a page takes over from the first.
  for (const tab of await chrome.tabs.query({ url: matches }))
    if (tab.id !== undefined)
      await chrome.scripting
        .executeScript({ target: { tabId: tab.id, allFrames: true }, files: js })
        .catch(() => undefined);
}

/*
 * No task of the queue waits for a page: a page with an open dialog box answers only when the writer closes
 * it, and the other pages must not wait for that.
 */
const tell = (tabId: number, message: ToPage) => {
  chrome.tabs.sendMessage(tabId, message).catch(() => undefined);
};

/** Each page checks its mark, the pause, the access and the buddy again, or each Vlo tab says hello again. */
async function tellPages(message: ToPage = { type: 'mark-changed' }) {
  for (const tab of await chrome.tabs.query({})) if (tab.id !== undefined) tell(tab.id, message);
}

/** Sends the waiting words to the buddy tab. The tab acks the batch after it writes it. */
async function deliver() {
  const tabId = (await hosts()).at(-1);
  if (tabId === undefined) return;
  const batch = await nextBatch(store, () => crypto.randomUUID());
  if (!batch) return;
  chrome.tabs.sendMessage(tabId, { type: 'batch', ...batch }).catch(() => {
    // The tab is gone or no longer shows the buddy. The words wait for the next buddy tab.
    inOrder(async () => {
      await setHost(tabId, false);
      await deliver();
    });
  });
}

async function answer(message: ToWorker, sender: chrome.runtime.MessageSender): Promise<unknown> {
  if (!BEFORE_YES.has(message.type) && !(await agreed())) return undefined;
  switch (message.type) {
    case 'mark?': {
      const mark = message.key === null ? undefined : (await marks())[message.key];
      const reply: MarkAnswer = {
        mark: mark && message.key !== null && (await allowed(message.key)) ? mark : null,
        paused: await value('paused', false),
        look: await look(),
        place: await place(),
        today: await countOf(store, message.day),
      };
      // The toolbar button shows which page counts.
      const tabId = sender.tab?.id;
      if (tabId !== undefined && sender.frameId === 0) {
        await chrome.action.setBadgeBackgroundColor({ tabId, color: '#3d4f7a' });
        await chrome.action.setBadgeText({ tabId, text: reply.mark && !reply.paused ? 'On' : '' });
      }
      return reply;
    }
    case 'count':
      // A tab that started to count before the pause still sends. The worker drops its words.
      if (await value('paused', false)) return undefined;
      await addCounts(store, message.day, message);
      await deliver();
      return undefined;
    case 'host': {
      const tabId = sender.tab?.id;
      if (tabId === undefined) return undefined;
      await setHost(tabId, message.on);
      if (message.on) await deliver();
      return undefined;
    }
    case 'ack':
      await ack(store, message.id);
      await deliver();
      return undefined;
    case 'state': {
      const all = await marks();
      const reply: PopupState = {
        mark: message.key === null ? null : (all[message.key] ?? null),
        paused: await value('paused', false),
        look: await look(),
        place: await place(),
        agreed: await agreed(),
        allowed: message.key !== null && (await allowed(message.key)),
        today: await countOf(store, message.day),
        waiting: await waitingWords(store),
        marks: all,
      };
      return reply;
    }
    case 'mark': {
      const all = await marks();
      if (message.mark) all[message.key] = message.mark;
      else Reflect.deleteProperty(all, message.key);
      await store.set({ marks: all });
      if (message.tabId !== null) tell(message.tabId, { type: 'mark-changed' });
      // With no marked page on a site, the extension gives the access to that site back.
      const site = sitePattern(message.key);
      if (!Object.keys(all).some((key) => sitePattern(key) === site))
        await chrome.permissions.remove({ origins: [site] }).catch(() => undefined);
      await placeCounter();
      return undefined;
    }
    case 'pause': {
      await store.set({ paused: message.paused });
      // A page that opened during the pause counts now.
      await tellPages();
      return undefined;
    }
    case 'look': {
      const next = readChoice(message.look);
      if (!next || JSON.stringify(next) === JSON.stringify(await look())) return undefined;
      await store.set({ look: next });
      await tellPages();
      return undefined;
    }
    case 'place': {
      const now = await place();
      await store.set({
        place: {
          frame: readFrame(message.frame, now.frame),
          hidden: message.hidden ?? now.hidden,
          tucked: message.tucked ?? now.tucked,
        },
      });
      await tellPages();
      return undefined;
    }
    case 'agree':
      await store.set({ agreed: true });
      // A Vlo tab that was open before the yes tells its buddy now.
      await tellPages({ type: 'hello' });
      return undefined;
    case 'open-buddy': {
      const tabId = (await hosts()).at(-1);
      const tab =
        tabId === undefined
          ? undefined
          : await chrome.tabs.update(tabId, { active: true }).catch(() => undefined);
      if (tab?.windowId === undefined) {
        await chrome.windows.create(BUDDY_WINDOW);
        return undefined;
      }
      // A minimized window opens again. Another window keeps its size.
      const { state } = await chrome.windows.get(tab.windowId);
      await chrome.windows.update(tab.windowId, {
        focused: true,
        ...(state === 'minimized' && { state: 'normal' }),
      });
      return undefined;
    }
  }
}

// One message at a time, in order: a host message that turns off and one that turns on must not cross.
let queue = Promise.resolve();
function inOrder(task: () => Promise<void>) {
  // A task that fails, such as an answer to a page that went away, must not stop the tasks after it.
  queue = queue.then(task).catch(() => undefined);
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  inOrder(() =>
    answer(message as ToWorker, sender).then(reply, () => {
      reply(undefined);
    }),
  );
  return true;
});

// The writer can answer the browser's question after the menu closed, or change the access in the browser.
async function accessChanged() {
  await placeCounter();
  await tellPages();
}
chrome.permissions.onAdded.addListener(() => {
  inOrder(accessChanged);
});
chrome.permissions.onRemoved.addListener(() => {
  inOrder(accessChanged);
});

// An update takes the counter and the bridge out of the open pages, so they go in again.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  inOrder(async () => {
    if (!(await agreed())) {
      if (reason === 'install') await chrome.tabs.create({ url: 'welcome.html' });
      return;
    }
    await placeCounter();
    const url = chrome.runtime.getManifest().content_scripts.flatMap((script) => script.matches);
    for (const tab of await chrome.tabs.query({ url }))
      if (tab.id !== undefined)
        await chrome.scripting
          .executeScript({ target: { tabId: tab.id }, files: ['bridge.js'] })
          .catch(() => undefined);
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  inOrder(() => setHost(tabId, false));
});
