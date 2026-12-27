/*
 * The buddy's key rule (design 8.5). Vlo and the browser extension share it, so this file imports nothing.
 * A key is a letter, a word end or another key. The rule never keeps the character itself.
 */

export type KeyKind = 'letter' | 'end' | 'other';

type KeyFacts = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'isComposing'>;

const LETTER = /^[\p{L}\p{N}]$/u;
const END = /^[\p{P}\s]$/u;
const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', '']);

/** The kind of a key, or null for a key that never counts: a shortcut, a repeat or a composing key. */
export function keyKind(e: KeyFacts): KeyKind | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return null;
  if (LETTER.test(e.key)) return 'letter';
  if (e.key === 'Enter' || e.key === 'Tab' || END.test(e.key)) return 'end';
  return 'other';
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

/** Counts the words and the keys since the last `take`. */
export class WordTally {
  private words = 0;
  private keys = 0;
  private inWord = false;

  /** Adds a key. True when the key ends a word. */
  add(kind: KeyKind): boolean {
    this.keys += 1;
    if (kind === 'letter') this.inWord = true;
    else if (kind === 'end' && this.inWord) return this.endWord();
    return false;
  }

  /** An input method ended. When it gave text, that text and the letters before it make one word. */
  compositionEnd(gaveText: boolean): void {
    if (gaveText || this.inWord) this.endWord();
  }

  take(): { words: number; keys: number } {
    const counts = { words: this.words, keys: this.keys };
    this.words = 0;
    this.keys = 0;
    return counts;
  }

  private endWord(): true {
    this.words += 1;
    this.inWord = false;
    return true;
  }
}
