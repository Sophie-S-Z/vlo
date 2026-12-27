import { describe, expect, it } from 'vitest';
import { lastSentence, shouldGreet } from '@/features/editor/pickUp';

const HOUR = 60 * 60 * 1000;
const place = (at: number) => ({ anchor: null, head: null, from: 1, to: 1, at });

describe('the line "You stopped at" (Phase 23, Task B1)', () => {
  it('gives the sentence before the caret', () => {
    expect(lastSentence('One. Two words here. Three'.slice(0, 20))).toBe('Two words here.');
  });

  it('gives an unfinished sentence as the writer left it', () => {
    expect(lastSentence('One. Two words here. Three')).toBe('Three');
  });

  it('cuts a long sentence from the start', () => {
    const sentence = `${'word '.repeat(60)}end.`;
    const line = lastSentence(`Short one. ${sentence}`);
    expect(line).toHaveLength(160);
    expect(line?.startsWith('…')).toBe(true);
    expect(line?.endsWith('end.')).toBe(true);
  });

  it('gives null for an empty item', () => {
    expect(lastSentence('')).toBeNull();
    expect(lastSentence('\n \n')).toBeNull();
  });

  it('a poem gives its last line', () => {
    expect(lastSentence('The tide goes out\nand takes the salt\n')).toBe('and takes the salt');
  });

  it('greets only after 8 hours', () => {
    const now = Date.UTC(2026, 11, 27, 12);
    expect(shouldGreet(place(now - 7 * HOUR), now)).toBe(false);
    expect(shouldGreet(place(now - 9 * HOUR), now)).toBe(true);
    expect(shouldGreet(undefined, now)).toBe(false);
  });
});
