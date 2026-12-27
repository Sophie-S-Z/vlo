import type { ToWorker } from './messages';

/* What the menu and the welcome page share. */

export const send = <T>(message: ToWorker) => chrome.runtime.sendMessage<T>(message);

export function $(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}.`);
  return element;
}
