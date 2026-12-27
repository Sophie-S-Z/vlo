import { describe, expect, it } from 'vitest';
import { markKey } from '../../extension/marks';

/* Design 8.5: a mark keys on the page, with no query and no hash. Each Google Doc has its own key. */

describe('markKey', () => {
  it('drops the query and the hash', () => {
    expect(markKey('https://example.com/essays/one?tab=2#top')).toBe('https://example.com/essays/one');
  });

  it('gives one key for each Google Doc, however the link ends', () => {
    const key = 'https://docs.google.com/document/d/abc123';
    expect(markKey('https://docs.google.com/document/d/abc123/edit?tab=t.0')).toBe(key);
    expect(markKey('https://docs.google.com/document/d/abc123/edit#heading=h.1')).toBe(key);
    expect(markKey('https://docs.google.com/document/u/1/d/abc123/edit')).toBe(key);
    expect(markKey('https://docs.google.com/document/d/other/edit')).not.toBe(key);
  });

  it('gives no key for a page that is not on the web', () => {
    expect(markKey('chrome://extensions/')).toBeNull();
    expect(markKey('about:blank')).toBeNull();
    expect(markKey('not a link')).toBeNull();
  });
});
