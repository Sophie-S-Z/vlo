import { dayKey } from '@/features/progress/streaks';
import { animateBuddy } from './buddyView';
import { $, send } from './dom';
import { MARK_LABEL, markKey, sitePattern, VLO, type Mark } from './marks';
import { SMALL_START } from '@/features/buddy/movable';
import { countLine } from './corner';
import type { Place, PopupState } from './messages';

/* The toolbar button's menu (design 8.5): the count of today, the mark of this page and the list of marks. */

type Corner = 'left' | 'right' | 'off';

const CORNER_SAID: Record<Corner, string> = {
  left: 'The buddy sits in the left corner of writing pages.',
  right: 'The buddy sits in the right corner of writing pages.',
  off: 'The buddy no longer shows on writing pages.',
};

/** The menu's choice for a place. Null when the writer moved the buddy to a place of its own, or tucked it. */
function cornerOf({ frame: { x, y }, hidden, tucked }: Place): Corner | null {
  if (hidden) return 'off';
  if (tucked || y !== 1) return null;
  return x === 0 ? 'left' : x === 1 ? 'right' : null;
}

const all = (selector: string) => document.querySelectorAll<HTMLButtonElement>(selector);
const pause = $('pause') as HTMLInputElement;
let buddyShown = false;

let tabId: number | null = null;
let key: string | null = null;
let onVlo = false;
let place: Place = { frame: SMALL_START, hidden: false, tucked: false };

function shortName(marked: string): string {
  const { host, pathname } = new URL(marked);
  const doc = host === 'docs.google.com' && pathname.split('/document/d/')[1];
  if (doc) return `Google Doc ${doc.slice(0, 4)}`;
  return host + (pathname === '/' ? '' : pathname);
}

const wordCount = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'word' : 'words'}`;

function pageQuestion(): string {
  if (onVlo) return 'Vlo counts the words on its own pages for you.';
  if (key === null) return 'Open a web page that you write on, then come back here.';
  return 'Is this page creative writing or an essay?';
}

async function render() {
  const state = await send<PopupState>({ type: 'state', key, day: dayKey(Date.now()) });
  $('start').hidden = state.agreed;
  $('menu').hidden = !state.agreed;
  if (!state.agreed) return;
  $('today').textContent = countLine(state.today);
  $('page-question').textContent = pageQuestion();
  $('marks').hidden = key === null;
  for (const button of all('[data-mark]'))
    button.setAttribute('aria-pressed', String(button.dataset.mark === (state.mark ?? 'none')));
  $('access').hidden = state.mark === null || state.allowed;
  $('waiting').hidden = state.waiting === 0;
  $('waiting').textContent =
    `${wordCount(state.waiting)} ${state.waiting === 1 ? 'waits' : 'wait'} for your goal in Vlo.`;
  ({ place } = state);
  for (const button of all('[data-corner]'))
    button.setAttribute('aria-pressed', String(button.dataset.corner === cornerOf(place)));
  pause.checked = state.paused;
  showBuddy(state);
  showList(state.marks);
}

function showList(marks: Record<string, Mark>) {
  const entries = Object.entries(marks);
  $('pages').hidden = entries.length === 0;
  $('list').replaceChildren(
    ...entries.map(([marked, mark]) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = marked;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = shortName(marked);
      link.title = marked;
      const kind = document.createElement('small');
      kind.className = 'quiet';
      kind.textContent = MARK_LABEL[mark];
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${shortName(marked)}`);
      remove.addEventListener('click', () => {
        // The list is new after this, so the focus goes to a title and not to the start of the menu.
        void setMark(marked, null, `${shortName(marked)} no longer counts.`).then(() => {
          $($('pages').hidden ? 'page-title' : 'list-title').focus();
        });
      });
      item.append(link, kind, remove);
      return item;
    }),
  );
}

/** The writer's buddy rests in the menu and says what it does, such as "Humming". */
function showBuddy({ look }: PopupState) {
  if (!look) return;
  const share = Math.floor(look.share * 100);
  const line = $('work') as HTMLProgressElement;
  line.hidden = false;
  line.value = share;
  $('work-text').textContent = `The work of ${look.name}: ${String(share)}%`;
  if (buddyShown) return;
  buddyShown = true;
  const picture = $('buddy') as HTMLCanvasElement;
  picture.hidden = false;
  picture.setAttribute('aria-label', `${look.name}, your writing buddy`);
  $('name').textContent = look.name;
  animateBuddy(
    picture,
    () => look,
    'desk',
    () => 'idle',
    (word) => {
      $('word').textContent = word;
    },
  );
}

async function setMark(marked: string, mark: Mark | null, said: string) {
  await send({ type: 'mark', key: marked, mark, tabId: marked === key ? tabId : null });
  $('status').textContent = said;
  await render();
}

/**
 * The browser asks the writer for the site, and only from a click. The menu can close while it asks, so the
 * worker takes the answer too.
 */
function askForSite(marked: string) {
  void chrome.permissions.request({ origins: [sitePattern(marked)] }).then(render, render);
}

for (const button of all('[data-mark]'))
  button.addEventListener('click', () => {
    if (key === null) return;
    const mark = button.dataset.mark === 'none' ? null : (button.dataset.mark as Mark);
    void setMark(
      key,
      mark,
      mark ? `This page counts as ${MARK_LABEL[mark].toLowerCase()}.` : 'This page does not count.',
    );
    if (mark) askForSite(key);
  });

$('allow').addEventListener('click', () => {
  if (key !== null) askForSite(key);
});

$('open').addEventListener('click', () => {
  void send({ type: 'open-buddy' }).then(() => {
    window.close();
  });
});

$('welcome').addEventListener('click', () => {
  void chrome.tabs.create({ url: 'welcome.html' }).then(() => {
    window.close();
  });
});

for (const button of all('[data-corner]'))
  button.addEventListener('click', () => {
    const corner = button.dataset.corner as Corner;
    const change =
      corner === 'off'
        ? { hidden: true }
        : { hidden: false, tucked: false, frame: { ...place.frame, x: corner === 'left' ? 0 : 1, y: 1 } };
    void send({ type: 'place', ...change }).then(() => {
      $('status').textContent = CORNER_SAID[corner];
      return render();
    });
  });

pause.addEventListener('change', () => {
  const paused = pause.checked;
  void send({ type: 'pause', paused }).then(() => {
    $('status').textContent = paused ? 'Counting is paused.' : 'Counting is on.';
  });
});

void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  tabId = tab?.id ?? null;
  key = tab?.url ? markKey(tab.url) : null;
  onVlo = tab?.url?.startsWith(`${VLO}/`) ?? false;
  return render();
});
