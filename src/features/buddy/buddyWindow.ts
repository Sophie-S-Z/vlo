/*
 * The always-on-top window (design 8.2): Document Picture-in-Picture in Chrome, Edge, Brave and Arc. Vlo
 * renders the buddy panel into it with a portal, so the panel keeps Vlo's code and data. Safari has no such
 * window, so it gets a small normal window.
 */

export type BuddySize = 'compact' | 'expanded';

export const WINDOW_SIZE: Record<BuddySize, { width: number; height: number }> = {
  compact: { width: 300, height: 190 },
  expanded: { width: 400, height: 640 },
};

interface PictureInPicture {
  requestWindow: (options: { width: number; height: number }) => Promise<Window>;
}

const api = (): PictureInPicture | undefined =>
  (window as Window & { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture;

/** True where the buddy window can stay on top of the other windows. */
export const canFloat = (): boolean => api() !== undefined;

const THEME_KEYS = ['theme', 'tone', 'atmosphere', 'calm'] as const;

/** Gives the window the theme of the tab, now and after each change. */
function followTheme(target: HTMLElement): MutationObserver {
  const source = document.documentElement;
  const copy = () => {
    for (const key of THEME_KEYS) {
      const value = source.dataset[key];
      if (value === undefined) Reflect.deleteProperty(target.dataset, key);
      else target.dataset[key] = value;
    }
    target.className = source.className;
  };
  copy();
  const observer = new MutationObserver(copy);
  observer.observe(source, { attributes: true });
  return observer;
}

/** Copies each style sheet of the tab. A sheet that the browser keeps closed comes as a link. */
function copyStyles(target: Document) {
  const base = target.createElement('base');
  base.href = document.baseURI;
  target.head.append(base);
  for (const sheet of document.styleSheets) {
    if (sheet.ownerNode instanceof HTMLLinkElement) {
      target.head.append(sheet.ownerNode.cloneNode());
      continue;
    }
    try {
      const style = target.createElement('style');
      style.textContent = [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
      target.head.append(style);
    } catch {
      // A sheet from another origin that has no owner link: the window goes on without it.
    }
  }
}

/** Opens the always-on-top window, or throws when the browser refuses it. */
export async function openBuddyWindow(size: BuddySize): Promise<Window> {
  const picture = api();
  if (!picture) throw new Error('This browser has no window that stays on top.');
  const opened = await picture.requestWindow(WINDOW_SIZE[size]);
  opened.document.title = 'Vlo buddy';
  opened.document.documentElement.lang = document.documentElement.lang;
  copyStyles(opened.document);
  const observer = followTheme(opened.document.documentElement);
  opened.addEventListener('pagehide', () => {
    observer.disconnect();
  });
  return opened;
}

/** The window of Safari and other browsers: a small normal window that shows the buddy page. */
export function openPlainWindow(): Window | null {
  const { width, height } = WINDOW_SIZE.expanded;
  return window.open('/buddy?window=1', 'vlo-buddy', `popup,width=${String(width)},height=${String(height)}`);
}
