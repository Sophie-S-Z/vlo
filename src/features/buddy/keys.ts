/*
 * The buddy's key rule (design 8.5). Vlo and the browser extension share it, so this file imports nothing.
 * A key is a letter, a word end or another key. The rule never keeps the character itself.
 */

/** A sign joins or stands alone: an apostrophe, a hyphen or a plus. A break is Enter or Tab. */
export type KeyKind = 'letter' | 'sign' | 'end' | 'break' | 'other';

type KeyFacts = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'isComposing'>;

const LETTER = /^[\p{L}\p{N}]$/u;
/** The signs inside a word: "don't", "well-known", "and/or", "10:30". Vlo counts each as one word too. */
const JOINER = /^['\u2019\-\u2010\u2011/:]$/u;
const END = /^[\p{P}\s]$/u;
/** Chinese and Japanese put no space after a word, so there an input method gives whole words. */
const NO_SPACES = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}]/u;
const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', '']);

/** The kind of a key, or null for a key that never counts: a shortcut, a repeat or a composing key. */
export function keyKind(e: KeyFacts): KeyKind | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return null;
  if (LETTER.test(e.key)) return 'letter';
  if (e.key === 'Enter' || e.key === 'Tab') return 'break';
  if (JOINER.test(e.key)) return 'sign';
  if (END.test(e.key)) return 'end';
  return Array.from(e.key).length === 1 ? 'sign' : 'other';
}

/** True for a text field that is not a password, a text area, or text that the writer can edit. */
export function isWritingTarget(target: EventTarget | null): boolean {
  // By name and not by `instanceof`: the buddy window is another window, with its own element classes.
  const element = target as Partial<Element> | null;
  if (typeof element?.closest !== 'function' || !element.ownerDocument) return false;
  if (element.ownerDocument.designMode === 'on') return true;
  if (element.localName === 'input') return TEXT_INPUTS.has((element as HTMLInputElement).type);
  if (element.localName === 'textarea') return true;
  const editable = element.closest('[contenteditable]');
  return editable !== null && editable.getAttribute('contenteditable') !== 'false';
}

/** The element that takes the key, also inside an open web component. */
export const writes = (event: Event): boolean => isWritingTarget(event.composedPath()[0] ?? event.target);

/** The words, the characters and the keys since the last `take`. */
export interface Counts {
  words: number;
  chars: number;
  keys: number;
}

const NONE: Counts = { words: 0, chars: 0, keys: 0 };

export class WordTally {
  private counts = { ...NONE };
  private inWord = false;
  private spaceNext = false;

  add(kind: KeyKind): void {
    this.counts.keys += 1;
    if (kind === 'letter' || kind === 'sign' || kind === 'end') this.counts.chars += 1;
    if (kind === 'letter') this.inWord = true;
    else if (kind === 'end' || kind === 'break') this.endWord();
  }

  /** A key inside an input method. The space or Enter that ends a composition also ends the word. */
  composing(code: string): void {
    this.spaceNext = code === 'Space' || code === 'Enter' || code === 'NumpadEnter';
  }

  /**
   * An input method ended. Its text counts and goes away. A Chinese or Japanese text is a word. Another text,
   * such as a Korean syllable or an accented letter, is a part of one.
   */
  composed(text: string): void {
    if (text !== '') {
      this.counts.chars += Array.from(text).length;
      this.inWord = true;
      if (this.spaceNext || NO_SPACES.test(text)) this.endWord();
    }
    this.spaceNext = false;
  }

  /** The counts since the last call, or null when nothing changed. */
  take(): Counts | null {
    const { counts } = this;
    this.counts = { ...NONE };
    return counts.keys > 0 || counts.chars > 0 || counts.words > 0 ? counts : null;
  }

  private endWord(): void {
    if (this.inWord) this.counts.words += 1;
    this.inWord = false;
  }
}
