import { readChoice, type BuddyChoice } from '@/features/buddy/scene';
import { ack, addWords, nextBatch, todayWords, waitingWords } from './ledger';
import { sitePattern, VLO, type Mark } from './marks';
import type { Corner, MarkAnswer, PopupState, ToWorker } from './messages';

/*
 * The worker (design 8.5): it keeps the marks and the counts in extension storage, and it gives the counts to
 * the one Vlo tab that hosts the buddy. It puts the counter only into the sites that the writer allowed. It
 * makes no network request.
 */

const BUDDY_URL = `${VLO}/buddy`;
const COUNTER = 'counter';
/** The messages that the worker answers before the writer says yes on the welcome page. */
const BEFORE_YES = new Set<ToWorker['type']>(['state', 'agree', 'open-buddy']);
const store = chrome.storage.local;

async function value<T>(key: string, empty: T): Promise<T> {
  const found = (await store.get(key))[key];
  return found === undefined ? empty : (found as T);
}
const marks = () => value<Record<string, Mark>>('marks', {});
const host = () => value<{ tabId: number; windowId: number } | null>('host', null);
const look = () => value<BuddyChoice | null>('look', null);
const corner = () => value<Corner>('corner', 'right');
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

/** Each page checks its mark, the pause, the access and the buddy again. */
async function tellPages() {
  for (const tab of await chrome.tabs.query({}))
    if (tab.id !== undefined)
      await chrome.tabs.sendMessage(tab.id, { type: 'mark-changed' }).catch(() => undefined);
}

/** Sends the waiting words to the buddy tab. The tab acks the batch after it writes it. */
async function deliver() {
  const tab = await host();
  if (!tab) return;
  const batch = await nextBatch(store, () => crypto.randomUUID());
  if (!batch) return;
  await chrome.tabs.sendMessage(tab.tabId, { type: 'batch', ...batch }).catch(async () => {
    // The tab is gone or no longer shows the buddy. The words wait for the next buddy tab.
    await store.set({ host: null });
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
        corner: await corner(),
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
      await addWords(store, message.day, message.words, message.keys);
      await deliver();
      return undefined;
    case 'host': {
      const tabId = sender.tab?.id;
      const windowId = sender.tab?.windowId;
      if (message.on && tabId !== undefined && windowId !== undefined) {
        await store.set({ host: { tabId, windowId } });
        await deliver();
      } else if (!message.on && (await host())?.tabId === tabId) await store.set({ host: null });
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
        corner: await corner(),
        agreed: await agreed(),
        allowed: message.key !== null && (await allowed(message.key)),
        today: await todayWords(store, message.day),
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
      if (message.tabId !== null)
        await chrome.tabs.sendMessage(message.tabId, { type: 'mark-changed' }).catch(() => undefined);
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
    case 'corner':
      await store.set({ corner: message.corner });
      await tellPages();
      return undefined;
    case 'agree':
      await store.set({ agreed: true });
      return undefined;
    case 'open-buddy': {
      const tab = await host();
      const shown =
        tab &&
        (await chrome.tabs.update(tab.tabId, { active: true }).then(
          () => chrome.windows.update(tab.windowId, { focused: true }).then(() => true),
          () => false,
        ));
      if (!shown) await chrome.tabs.create({ url: BUDDY_URL });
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

// An update takes the counter out of the open pages, so it goes in again.
chrome.runtime.onInstalled.addListener(() => {
  inOrder(async () => {
    if (await agreed()) await placeCounter();
    else await chrome.tabs.create({ url: 'welcome.html' });
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void host().then((tab) => (tab?.tabId === tabId ? store.set({ host: null }) : undefined));
});
