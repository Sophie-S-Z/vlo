import { dayKey } from '@/features/progress/streaks';
import { animateBuddy } from './buddyView';
import { MARK_LABEL, markKey, type Mark } from './marks';
import type { PopupState, ToWorker } from './messages';

/* The toolbar button's panel (design 8.5): the count of today, the mark of this page and the list of marks. */

const send = <T>(message: ToWorker) => chrome.runtime.sendMessage<T>(message);
function $(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The popup has no #${id}.`);
  return element;
}
const pause = $('pause') as HTMLInputElement;
const onPage = $('on-page') as HTMLInputElement;
let buddyShown = false;

let tabId: number | null = null;
let key: string | null = null;

function shortName(markedKey: string): string {
  const url = new URL(markedKey);
  return url.host + (url.pathname === '/' ? '' : url.pathname);
}

async function render() {
  const state = await send<PopupState>({ type: 'state', key, day: dayKey(Date.now()) });
  $('today').textContent = state.today.toLocaleString();
  $('today-unit').textContent = `${state.today === 1 ? 'word' : 'words'} today on writing pages`;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-mark]')) {
    const mark = button.dataset.mark;
    button.disabled = key === null;
    button.setAttribute('aria-pressed', String(mark === (state.mark ?? 'none')));
  }
  $('page-none').hidden = key !== null;
  pause.checked = state.paused;
  onPage.checked = state.onPage;
  showBuddy(state);
  const list = $('list');
  const entries = Object.entries(state.marks);
  $('list-empty').hidden = entries.length > 0;
  list.replaceChildren(
    ...entries.map(([marked, mark]) => {
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = shortName(marked);
      name.title = marked;
      const kind = document.createElement('small');
      kind.textContent = MARK_LABEL[mark];
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${shortName(marked)}`);
      remove.addEventListener('click', () => {
        void setMark(marked, null, `${shortName(marked)} no longer counts.`);
      });
      item.append(name, kind, remove);
      return item;
    }),
  );
}

/** The writer's buddy rests in the menu and says what it does, such as "Pip is humming". */
function showBuddy({ look }: PopupState) {
  $('buddy').hidden = look === null;
  $('buddy-none').hidden = look !== null;
  if (!look || buddyShown) return;
  buddyShown = true;
  const picture = $('buddy-picture');
  animateBuddy(
    picture as HTMLCanvasElement,
    look,
    'room',
    () => 'idle',
    (word) => {
      const said = `${look.name}: ${word}`;
      $('buddy-word').textContent = said;
      picture.setAttribute('aria-label', `${look.name}, your writing buddy`);
    },
  );
}

async function setMark(marked: string, mark: Mark | null, said: string) {
  await send({ type: 'mark', key: marked, mark, tabId: marked === key ? tabId : null });
  $('status').textContent = said;
  await render();
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-mark]')) {
  button.addEventListener('click', () => {
    if (key === null) return;
    const mark = button.dataset.mark === 'none' ? null : (button.dataset.mark as Mark);
    void setMark(
      key,
      mark,
      mark ? `This page counts as ${MARK_LABEL[mark].toLowerCase()}.` : 'This page does not count.',
    );
  });
}

$('open').addEventListener('click', () => {
  void send({ type: 'open-buddy' }).then(() => {
    window.close();
  });
});

onPage.addEventListener('change', () => {
  const on = onPage.checked;
  void send({ type: 'on-page', on }).then(() => {
    $('status').textContent = on
      ? 'The buddy shows on writing pages.'
      : 'The buddy no longer shows on writing pages.';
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
  return render();
});
