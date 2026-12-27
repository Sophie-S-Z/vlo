import type { ToWorker } from './messages';

/*
 * The bridge (design 8.5) runs only on Vlo's own pages. It passes the host, ack and look messages of the
 * buddy page to the worker, and the worker's batches to the page, with `postMessage` on the page's own origin.
 */

// Async, because the call throws at once in a page that is older than the installed extension.
const send = async (message: ToWorker | { type: 'look'; look: unknown }) => {
  await chrome.runtime.sendMessage(message);
};
const tell = (message: ToWorker | { type: 'look'; look: unknown }) => {
  send(message).catch(() => undefined);
};
/** Asks the page to say again that it shows the buddy, and which one. A page with no buddy says nothing. */
const hello = () => {
  postMessage({ source: 'vlo-extension', type: 'hello' }, location.origin);
};

addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window || event.origin !== location.origin) return;
  const data = event.data as Partial<Record<'source' | 'type' | 'on' | 'id' | 'look', unknown>> | null;
  if (data?.source !== 'vlo-page') return;
  if (data.type === 'host' && typeof data.on === 'boolean') tell({ type: 'host', on: data.on });
  if (data.type === 'ack' && typeof data.id === 'string') tell({ type: 'ack', id: data.id });
  // The worker checks the look.
  if (data.type === 'look') tell({ type: 'look', look: data.look });
});

chrome.runtime.onMessage.addListener((message) => {
  const { type } = message as { type?: unknown };
  if (type === 'batch') postMessage({ ...(message as object), source: 'vlo-extension' }, location.origin);
  if (type === 'hello') hello();
  return undefined;
});

// A new page in this tab shows no buddy until it says so, and a page that goes away shows none.
tell({ type: 'host', on: false });
addEventListener('pagehide', () => {
  tell({ type: 'host', on: false });
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) hello();
});
hello();
