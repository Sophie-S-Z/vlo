import { describe, expect, it } from 'vitest';
import { isWritingTarget, keyKind, WordTally, writes } from '@/features/buddy/keys';
import { countWords } from '@/lib/wordcount';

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
  return tally.take()?.words ?? 0;
}

describe('keyKind', () => {
  it('sorts letters, word ends and other keys', () => {
    expect(['a', 'é', '7', 'Ж'].map((k) => keyKind(press(k)))).toEqual([
      'letter',
      'letter',
      'letter',
      'letter',
    ]);
    expect([' ', '.', ',', '!', '?'].map((k) => keyKind(press(k)))).toEqual(Array(5).fill('end'));
    expect(['Enter', 'Tab'].map((k) => keyKind(press(k)))).toEqual(['break', 'break']);
    expect(["'", '’', '-', '/', ':', '+', '$'].map((k) => keyKind(press(k)))).toEqual(Array(7).fill('sign'));
    expect(keyKind(press('Dead'))).toBe('other');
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

  it('counts a word with an apostrophe, a hyphen or a time one time, as Vlo does', () => {
    for (const text of ["I don't think it's Sam's. ", 'a well-known 10:30 train. ', 'yes and/or no - fine '])
      expect(typed(text), text).toBe(countWords(text));
  });

  it('counts the characters with no line breaks, and take() empties the tally', () => {
    const tally = new WordTally();
    for (const key of ['H', 'i', "'", 's', ' ', 'Enter', 'Backspace'])
      tally.add(keyKind(press(key)) ?? 'other');
    expect(tally.take()).toEqual({ words: 1, chars: 5, keys: 7 });
    expect(tally.take()).toBeNull();
  });

  it('counts each Chinese or Japanese composition as a word, also with no other key', () => {
    const tally = new WordTally();
    tally.composed('');
    expect(tally.take()).toBeNull();
    tally.composed('写作');
    expect(tally.take()).toEqual({ words: 1, chars: 2, keys: 0 });
  });

  it('counts a word of many compositions one time: Korean syllables and accented letters', () => {
    const tally = new WordTally();
    for (const syllable of ['안', '녕', '하', '세']) tally.composed(syllable);
    // The space that ends the last syllable is a key of the input method.
    tally.composing('Space');
    tally.composed('요');
    expect(tally.take()).toMatchObject({ words: 1, chars: 5 });
    tally.composed('é');
    tally.add('letter');
    tally.composed('è');
    tally.add('letter');
    tally.add('end');
    expect(tally.take()).toMatchObject({ words: 1, chars: 5 });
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

  it('finds the field inside a web component', () => {
    const card = document.createElement('div');
    const field = document.createElement('textarea');
    card.attachShadow({ mode: 'open' }).append(field);
    document.body.append(card);
    const seen: boolean[] = [];
    const onKey = (event: Event) => seen.push(writes(event));
    window.addEventListener('keydown', onKey, true);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true, composed: true }));
    window.removeEventListener('keydown', onKey, true);
    expect(seen).toEqual([true]);
    card.remove();
  });
});
