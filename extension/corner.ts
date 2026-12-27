import { makeMovable, SMALL } from '@/features/buddy/movable';
import type { BuddyChoice, Mood } from '@/features/buddy/scene';
import { animateBuddy } from './buddyView';
import type { DayCount } from './ledger';
import type { Place } from './messages';

/*
 * The small buddy on a writing page (ADR 0026). It sits in a closed shadow root, so the styles and the
 * scripts of the page do not reach it. The writer drags it to a place, pulls its corner to resize it, opens
 * the buddy with a click, and hides it with its button. It takes no click outside its own picture.
 */

const STYLE = `
:host { all: initial; position: fixed; z-index: 2147483646; color-scheme: light dark; font: 13px/1.4 system-ui, sans-serif }
@media print { :host { display: none !important } }
* { box-sizing: border-box }
button { all: unset; box-sizing: border-box; cursor: pointer }
:focus-visible { outline: 2px solid #3d4f7a; outline-offset: 2px; box-shadow: 0 0 0 2px #fbfaf7 }
.buddy { position: absolute; inset: 0; border-radius: 8px; cursor: grab; box-shadow: 0 4px 14px rgb(43 34 53 / 0.25) }
.buddy:active { cursor: grabbing }
canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated }
.hide, .grip { opacity: 0; transition: opacity 120ms }
:host(:hover) :is(.hide, .grip), :host(:focus-within) :is(.hide, .grip) { opacity: 1 }
@media (hover: none) { .hide, .grip { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .hide, .grip { transition: none } }
.picture { display: block; height: 100%; border-radius: 8px; overflow: hidden }
.card { position: absolute; display: grid; gap: 2px; width: max-content; min-width: 100%; padding: 6px 8px; border: 1px solid #dedbe4; border-radius: 8px; background: #fbfaf7; color: #22202a; font-size: 12px; font-variant-numeric: tabular-nums; box-shadow: 0 4px 14px rgb(43 34 53 / 0.25) }
.card b { font-weight: 600 }
.work { display: flex; align-items: center; gap: 6px; color: #5f5b69 }
.bar { flex: 1; height: 6px; border-radius: 3px; background: #dedbe4; overflow: hidden }
.bar i { display: block; height: 100%; border-radius: 3px; background: #3d4f7a }
.face { display: block; width: 48px; height: 48px; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 14px rgb(43 34 53 / 0.25) }
.hide { position: absolute; top: 4px; width: 24px; height: 24px; border: 1px solid #85808f; border-radius: 6px; background: #fbfaf7; color: #22202a; text-align: center; line-height: 21px; font-size: 16px }
.grip { position: absolute; width: 22px; height: 22px }
.grip::after { content: ''; position: absolute; right: 4px; bottom: 4px; width: 9px; height: 9px; border: solid #3b3038; border-width: 0 3px 3px 0; border-radius: 0 0 3px; filter: drop-shadow(0 0 1px #fffaf0) }
`;

export interface CornerView {
  look: BuddyChoice;
  place: Place;
  today: DayCount;
}

const plural = (n: number, one: string) => `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`;
export const countLine = ({ words, chars }: DayCount) =>
  `${plural(words, 'word')}, ${plural(chars, 'character')} today`;

function part<K extends keyof HTMLElementTagNameMap>(tag: K, name: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = name;
  return element;
}

interface Acts {
  open: () => void;
  peek: () => void;
  keep: (place: Partial<Place>) => void;
}
export interface Corner {
  update: (view: CornerView) => void;
  remove: () => void;
}

/** An element over the page, with its parts in a closed shadow root. */
function overPage(...parts: HTMLElement[]): { host: HTMLElement; root: ShadowRoot } {
  const host = document.createElement('vlo-buddy');
  const style = document.createElement('style');
  style.textContent = STYLE;
  const root = host.attachShadow({ mode: 'closed' });
  root.append(style, ...parts);
  // The page has shortcuts and menus of its own. What the writer does with the buddy is no business of the page.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick'])
    host.addEventListener(type, (event) => {
      event.stopPropagation();
    });
  return { host, root };
}

function button(name: string): HTMLButtonElement {
  const element = part('button', name);
  element.type = 'button';
  // A press takes no focus from the text.
  element.addEventListener('mousedown', (event) => {
    event.preventDefault();
  });
  return element;
}

/** The face of a hidden buddy, in the place where the buddy was. A click brings the buddy back. */
export function placeFace(first: CornerView, act: Acts): Corner {
  const face = button('face');
  const canvas = document.createElement('canvas');
  face.append(canvas);
  const { host } = overPage(face);
  let { look } = first;
  const show = ({ look: next, place }: CornerView) => {
    look = next;
    face.ariaLabel = face.title = `Bring ${look.name} back`;
    const at = (share: number) => `calc(16px + ${String(share)} * (100% - 80px))`;
    host.style.left = at(place.frame.x);
    host.style.top = at(place.frame.y);
  };
  show(first);
  document.documentElement.append(host);
  const stop = animateBuddy(
    canvas,
    () => look,
    'face',
    () => 'idle',
  );
  face.addEventListener('click', () => {
    act.keep({ tucked: false });
  });
  return {
    update: show,
    remove: () => {
      stop();
      host.remove();
    },
  };
}

export function placeBuddy(first: CornerView, moodNow: () => Mood, act: Acts): Corner {
  const buddy = button('buddy');
  buddy.dataset.move = '';
  buddy.title = 'Drag to move. An arrow key moves the buddy, and Shift with an arrow key resizes it.';
  const picture = part('span', 'picture');
  const canvas = document.createElement('canvas');
  picture.append(canvas);
  const card = part('span', 'card');
  const words = document.createElement('b');
  const chars = document.createElement('span');
  const work = part('span', 'work');
  const bar = part('span', 'bar');
  const done = document.createElement('i');
  const percent = document.createElement('span');
  bar.append(done);
  work.append(bar, percent);
  card.append(words, chars, work);
  buddy.append(picture, card);
  const hide = button('hide');
  hide.textContent = '×';
  const grip = part('span', 'grip');
  grip.dataset.grip = 'in';
  const { host, root } = overPage(buddy, hide, grip);

  let { look } = first;
  const show = ({ look: next, place, today }: CornerView) => {
    look = next;
    const share = `${String(Math.floor(look.share * 100))}%`;
    done.style.width = share;
    percent.textContent = share;
    words.textContent = `${plural(today.words, 'word')} today`;
    chars.textContent = plural(today.chars, 'character');
    buddy.ariaLabel = `${look.name}, your writing buddy. ${countLine(today)}. The work of ${look.name}: ${share}. Open the buddy.`;
    hide.ariaLabel = `Hide ${look.name}`;
    hide.title = `The face of ${look.name} stays here and brings it back.`;
    // The card and the button stay on the screen, whichever corner the buddy sits in.
    const { x, y } = place.frame;
    card.style.inset = `${y > 0.5 ? 'auto' : 'calc(100% + 6px)'} ${x > 0.5 ? '0' : 'auto'} ${y > 0.5 ? 'calc(100% + 6px)' : 'auto'} ${x > 0.5 ? 'auto' : '0'}`;
    hide.style.left = x > 0.5 ? 'auto' : '4px';
    hide.style.right = x > 0.5 ? '4px' : 'auto';
  };
  show(first);
  document.documentElement.append(host);
  const box = makeMovable(host, root, first.place.frame, SMALL, (frame) => {
    act.keep({ frame });
  });
  const stop = animateBuddy(canvas, () => look, 'desk', moodNow);

  buddy.addEventListener('click', act.open);
  hide.addEventListener('click', () => {
    act.keep({ tucked: true });
  });
  host.addEventListener('pointerenter', act.peek);
  host.addEventListener('focusin', act.peek);

  return {
    update: (view) => {
      show(view);
      box.set(view.place.frame);
    },
    remove: () => {
      stop();
      box.stop();
      host.remove();
    },
  };
}
