/*
 * The bridge (design 8.5) runs only on Vlo's own pages. It passes the host, ack and look messages of the
 * buddy page to the worker, and the worker's batches to the page, with `postMessage` on the page's own origin.
 */

addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window || event.origin !== location.origin) return;
  const data = event.data as Partial<Record<'source' | 'type' | 'on' | 'id' | 'look', unknown>> | null;
  if (data?.source !== 'vlo-page') return;
  if (data.type === 'host' && typeof data.on === 'boolean')
    void chrome.runtime.sendMessage({ type: 'host', on: data.on }).catch(() => undefined);
  if (data.type === 'ack' && typeof data.id === 'string')
    void chrome.runtime.sendMessage({ type: 'ack', id: data.id }).catch(() => undefined);
  // The worker checks the look.
  if (data.type === 'look')
    void chrome.runtime.sendMessage({ type: 'look', look: data.look }).catch(() => undefined);
});

chrome.runtime.onMessage.addListener((message) => {
  const batch = message as { type?: unknown };
  if (batch.type === 'batch') postMessage({ ...batch, source: 'vlo-extension' }, location.origin);
  return undefined;
});
