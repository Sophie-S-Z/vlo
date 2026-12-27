import { describe, expect, it } from 'vitest';
import { isWritingTarget, keyKind, WordTally } from '@/features/buddy/keys';

const press = (key: string, more: Partial<KeyboardEvent> = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  repeat: false,
  isComposing: false,
  ...more,
});

function typed(text: string): number {
  const tally = new WordTally();
  for (const key of text) {
    const kind = keyKind(press(key));
    if (kind) tally.add(kind);
  }
  return tally.take().words;
}

describe('keyKind', () => {
  it('sorts letters, word ends and other keys', () => {
    expect(['a', 'é', '7', 'Ж'].map((k) => keyKind(press(k)))).toEqual([
      'letter',
      'letter',
      'letter',
      'letter',
    ]);
    expect([' ', 'Enter', 'Tab', '.', ',', '!', '?'].map((k) => keyKind(press(k)))).toEqual(
      Array(7).fill('end'),
    );
    expect(keyKind(press('Shift'))).toBe('other');
    expect(keyKind(press('Backspace'))).toBe('other');
  });

  it('never counts shortcuts, repeats or keys of an input method', () => {
    expect(keyKind(press('s', { metaKey: true }))).toBeNull();
    expect(keyKind(press('c', { ctrlKey: true }))).toBeNull();
    expect(keyKind(press('a', { altKey: true }))).toBeNull();
    expect(keyKind(press('a', { repeat: true }))).toBeNull();
    expect(keyKind(press('Process', { isComposing: true }))).toBeNull();
  });
});

describe('WordTally', () => {
  it('counts a word when an end follows a letter', () => {
    expect(typed('hi there.')).toBe(2);
    expect(typed('  ..')).toBe(0);
    expect(typed('one, two')).toBe(1);
  });

  it('counts the keys, and take() empties the tally', () => {
    const tally = new WordTally();
    expect(tally.add('letter')).toBe(false);
    expect(tally.add('end')).toBe(true);
    tally.add('other');
    expect(tally.take()).toEqual({ words: 1, keys: 3 });
    expect(tally.take()).toEqual({ words: 0, keys: 0 });
  });

  it('counts an input method composition with text as a word', () => {
    const tally = new WordTally();
    tally.compositionEnd(false);
    expect(tally.take().words).toBe(0);
    // The keys of a composition come as "other" (key "Process"), so only the end tells of the text.
    tally.add('other');
    tally.compositionEnd(true);
    expect(tally.take()).toEqual({ words: 1, keys: 1 });
    tally.add('letter');
    tally.compositionEnd(true);
    expect(tally.take().words).toBe(1);
  });
});

describe('isWritingTarget', () => {
  it('takes text fields, text areas and editable elements, not passwords', () => {
    const field = (type: string) => Object.assign(document.createElement('input'), { type });
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    document.body.append(editable);
    const inner = document.createElement('span');
    editable.append(inner);
    expect(isWritingTarget(field('text'))).toBe(true);
    expect(isWritingTarget(field('search'))).toBe(true);
    expect(isWritingTarget(field('password'))).toBe(false);
    expect(isWritingTarget(field('checkbox'))).toBe(false);
    expect(isWritingTarget(document.createElement('textarea'))).toBe(true);
    expect(isWritingTarget(inner)).toBe(true);
    expect(isWritingTarget(document.createElement('button'))).toBe(false);
    expect(isWritingTarget(null)).toBe(false);
    editable.remove();
  });

  it('takes the fields of another window, such as the buddy window', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const other = frame.contentDocument;
    if (!other) throw new Error('The frame has no document.');
    expect(isWritingTarget(other.createElement('textarea'))).toBe(true);
    expect(isWritingTarget(Object.assign(other.createElement('input'), { type: 'password' }))).toBe(false);
    frame.remove();
  });
});
