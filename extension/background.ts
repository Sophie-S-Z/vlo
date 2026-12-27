import { readChoice, type BuddyChoice } from '@/features/buddy/scene';
import { ack, addWords, nextBatch, todayWords } from './ledger';
import type { Mark } from './marks';
import type { MarkAnswer, PopupState, ToWorker } from './messages';

/*
 * The worker (design 8.5): it keeps the marks and the counts in extension storage, and it gives the counts to
 * the one Vlo tab that hosts the buddy. It makes no network request.
 */

const BUDDY_URL = 'https://vlo-eight.vercel.app/buddy';
const store = chrome.storage.local;

async function value<T>(key: string, empty: T): Promise<T> {
  const found = (await store.get(key))[key];
  return found === undefined ? empty : (found as T);
}
const marks = () => value<Record<string, Mark>>('marks', {});
const host = () => value<{ tabId: number; windowId: number } | null>('host', null);
const look = () => value<BuddyChoice | null>('look', null);
const onPage = () => value('onPage', true);

/** Each page checks its mark, the pause and the buddy again. */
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
  switch (message.type) {
    case 'mark?': {
      const all = await marks();
      const reply: MarkAnswer = {
        mark: message.key === null ? null : (all[message.key] ?? null),
        paused: await value('paused', false),
        look: await look(),
        onPage: await onPage(),
      };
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
        onPage: await onPage(),
        today: await todayWords(store, message.day),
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
    case 'on-page':
      await store.set({ onPage: message.on });
      await tellPages();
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
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  queue = queue
    .then(() => answer(message as ToWorker, sender))
    .then(reply, () => {
      reply(undefined);
    })
    // A sender that went away must not stop the messages after it.
    .catch(() => undefined);
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void host().then((tab) => (tab?.tabId === tabId ? store.set({ host: null }) : undefined));
});
