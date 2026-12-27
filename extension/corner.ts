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
.buddy { position: absolute; inset: 0; border-radius: 8px; overflow: hidden; cursor: grab; box-shadow: 0 4px 14px rgb(43 34 53 / 0.25) }
.buddy:active { cursor: grabbing }
canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated }
.bar { position: absolute; inset: auto 6px 6px; height: 6px; border: 1px solid #3b3038; border-radius: 3px; background: #fffaf0; overflow: hidden }
.bar i { display: block; height: 100%; background: #f2c14e }
.card, .hide, .grip { opacity: 0; transition: opacity 120ms }
:host(:hover) :is(.card, .hide, .grip), :host(:focus-within) :is(.card, .hide, .grip) { opacity: 1 }
@media (hover: none) { .hide, .grip { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .card, .hide, .grip { transition: none } }
.card { position: absolute; width: max-content; max-width: 260px; padding: 6px 10px; border: 1px solid #dedbe4; border-radius: 8px; background: #fbfaf7; color: #22202a; pointer-events: none }
.card small { display: block; font-size: 12px; color: #5f5b69 }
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

export function placeBuddy(
  first: CornerView,
  moodNow: () => Mood,
  act: { open: () => void; peek: () => void; keep: (place: Partial<Place>) => void },
): { update: (view: CornerView) => void; remove: () => void } {
  const host = document.createElement('vlo-buddy');
  const style = document.createElement('style');
  style.textContent = STYLE;
  const buddy = part('button', 'buddy');
  buddy.type = 'button';
  buddy.dataset.move = '';
  buddy.title = 'Drag to move. An arrow key moves the buddy, and Shift with an arrow key resizes it.';
  const canvas = document.createElement('canvas');
  const bar = part('span', 'bar');
  const done = document.createElement('i');
  bar.append(done);
  buddy.append(canvas, bar);
  const card = part('div', 'card');
  card.ariaHidden = 'true';
  const count = document.createElement('span');
  const work = document.createElement('small');
  card.append(count, work);
  const hide = part('button', 'hide');
  hide.type = 'button';
  hide.textContent = '×';
  hide.title = 'The Vlo buddy menu shows it again.';
  const grip = part('span', 'grip');
  grip.dataset.grip = 'in';

  const root = host.attachShadow({ mode: 'closed' });
  root.append(style, buddy, hide, grip, card);

  let look = first.look;
  const show = ({ look: next, place, today }: CornerView) => {
    if (JSON.stringify(next) !== JSON.stringify(look)) look = next;
    const share = `${String(Math.floor(look.share * 100))}%`;
    done.style.width = share;
    count.textContent = countLine(today);
    work.textContent = `The work of ${look.name}: ${share}`;
    buddy.ariaLabel = `${look.name}, your writing buddy. ${countLine(today)}. The work of ${look.name}: ${share}. Open the buddy.`;
    hide.ariaLabel = `Hide ${look.name}`;
    // The card and the button stay on the screen, whichever corner the buddy sits in.
    const { x, y } = place.frame;
    card.style.inset = `${y > 0.5 ? 'auto' : 'calc(100% + 8px)'} ${x > 0.5 ? '0' : 'auto'} ${y > 0.5 ? 'calc(100% + 8px)' : 'auto'} ${x > 0.5 ? 'auto' : '0'}`;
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
    act.keep({ hidden: true });
  });
  host.addEventListener('pointerenter', act.peek);
  host.addEventListener('focusin', act.peek);
  // The page has shortcuts and menus of its own. What the writer does with the buddy is no business of the page.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick'])
    host.addEventListener(type, (event) => {
      event.stopPropagation();
    });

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
