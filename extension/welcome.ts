import { BUDDIES } from '@/features/buddy/buddies';
import type { RoomId } from '@/features/buddy/items';
import { animateBuddy } from './buddyView';
import { $, send } from './dom';
import type { PopupState } from './messages';

/* The page after the install. It says what the extension counts and keeps, and nothing runs before a yes. */

const ROOMS: readonly RoomId[] = ['blossom', 'seaside', 'cabin', 'attic', 'study'];

BUDDIES.forEach((buddy, i) => {
  const canvas = document.createElement('canvas');
  $('buddies').append(canvas);
  const look = { name: buddy.label, buddy: buddy.id, room: ROOMS[i] ?? 'study', outfit: null, books: 3 };
  animateBuddy(canvas, look, 'desk', () => 'typing');
});

function show(agreed: boolean) {
  $('consent').hidden = agreed;
  $('steps').hidden = !agreed;
}

$('agree').addEventListener('click', () => {
  void send({ type: 'agree' }).then(() => {
    show(true);
    $('start').focus();
  });
});
$('open').addEventListener('click', () => {
  void send({ type: 'open-buddy' });
});

void send<PopupState>({ type: 'state', key: null, day: '' }).then((state) => {
  show(state.agreed);
});
