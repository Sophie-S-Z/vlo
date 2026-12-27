/** What the writer marked a page as. Only a marked page counts (design 8.5, the owner's change 6). */
export type Mark = 'creative' | 'essay';

export const MARK_LABEL: Record<Mark, string> = { creative: 'Creative writing', essay: 'Essay' };

/** Vlo's own site. It counts its own words, so its pages take no mark. */
export const VLO = 'https://vlo-eight.vercel.app';

const GOOGLE_DOC = /^\/document(?:\/u\/\d+)?\/d\/([\w-]+)/;

/**
 * The key of a mark: the page's origin and path, with no query and no hash. A Google Doc keys on its id, so
 * each document has its own mark. Null for a page of Vlo and for a page that is not on the web.
 */
export function markKey(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.origin === VLO) return null;
  const doc = url.hostname === 'docs.google.com' ? GOOGLE_DOC.exec(url.pathname) : null;
  return doc ? `${url.origin}/document/d/${doc[1] ?? ''}` : url.origin + url.pathname;
}

/** The site of a marked page, as the browser asks for it. A pattern with no port covers each port. */
export function sitePattern(key: string): string {
  const { protocol, hostname } = new URL(key);
  return `${protocol}//${hostname}/*`;
}
