/** What the writer marked a page as. Only a marked page counts (design 8.5, the owner's change 6). */
export type Mark = 'creative' | 'essay';

export const MARK_LABEL: Record<Mark, string> = { creative: 'Creative writing', essay: 'Essay' };

const GOOGLE_DOC = /^\/document(?:\/u\/\d+)?\/d\/([\w-]+)/;

/**
 * The key of a mark: the page's origin and path, with no query and no hash. A Google Doc keys on its id, so
 * each document has its own mark. Null for a page that is not on the web.
 */
export function markKey(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const doc = url.hostname === 'docs.google.com' ? GOOGLE_DOC.exec(url.pathname) : null;
  return doc ? `${url.origin}/document/d/${doc[1] ?? ''}` : url.origin + url.pathname;
}
