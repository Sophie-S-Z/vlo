import { BUDDIES, buddyOf, cleanName, type BuddyId } from './buddies';
import { drawBuddy, type Pose } from './figures';
import type { Pen } from './pixels';
import { drawDesk, drawRoom, drawStool } from './rooms';
import { ITEMS, type OutfitId, type RoomId } from './items';

/* One frame of the buddy at its desk, for Vlo and for the extension. */

export type Mood = 'idle' | 'typing' | 'sleeping' | 'cheer';

export const TICK_MS = 125;
/** The whole room, or the desk and the buddy only. A picture shows each pixel at a whole multiple. */
export const VIEWS = {
  room: { x: 0, y: 0, w: 80, h: 60 },
  desk: { x: 27, y: 17, w: 40, h: 40 },
  face: { x: 44, y: 24, w: 16, h: 16 },
} as const;
export type View = keyof typeof VIEWS;

export interface Scene {
  buddy: BuddyId;
  room: RoomId;
  outfit: OutfitId | null;
  /** The finished works on the shelf. */
  books: number;
  /** The share of the work in progress, from 0 to 1. */
  share: number;
}

/** The writer's buddy as the extension keeps it: its scene and its name. */
export interface BuddyChoice extends Scene {
  name: string;
}

/** Reads the buddy that a Vlo page gives to the extension. Null when it has the wrong shape. */
export function readChoice(raw: unknown): BuddyChoice | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<Record<keyof BuddyChoice, unknown>>;
  const name = typeof value.name === 'string' ? cleanName(value.name) : null;
  const buddy = BUDDIES.find((b) => b.id === value.buddy)?.id;
  const room = ITEMS.find((item) => item.kind === 'room' && item.id === value.room);
  const outfit = ITEMS.find((item) => item.kind === 'outfit' && item.id === value.outfit);
  if (name === null || !buddy || room?.kind !== 'room') return null;
  return {
    name,
    buddy,
    room: room.id,
    outfit: outfit?.kind === 'outfit' ? outfit.id : null,
    books: Number.isSafeInteger(value.books) ? Math.max(0, value.books as number) : 0,
    share: typeof value.share === 'number' ? Math.min(1, Math.max(0, value.share)) || 0 : 0,
  };
}

/** A small habit lasts this long. Between two habits, the buddy sits and thinks for as long. */
const HABIT_TICKS = 24;
const WRITING = ['Locked in', 'Typing away', 'On a roll'];
const RESTING = ['Pondering', 'Puttering', 'Fidgeting'];

const pick = <T>(list: readonly T[], n: number): T => list[n % list.length] as T;

/** What the buddy does at tick `t`, and the word for it. */
export function actionAt(buddy: BuddyId, mood: Mood, t: number): { pose: Pose; word: string } {
  const turn = Math.floor(t / HABIT_TICKS);
  if (mood === 'cheer') return { pose: 'cheer', word: 'Hullabalooing' };
  if (mood === 'typing') return { pose: 'type', word: pick(WRITING, turn) };
  if (mood === 'sleeping') return { pose: 'sleep', word: 'Dozing' };
  const round = Math.floor(turn / 2);
  if (turn % 2 === 0) return { pose: 'rest', word: pick(RESTING, round) };
  const [pose, word] = pick(buddyOf(buddy).habits, round);
  return { pose, word };
}

const isNight = (hour: number) => hour >= 19 || hour < 6;

/** Draws the scene into a canvas of the size of the view, and gives the word for what the buddy does. */
export function drawScene(
  ctx: Pen,
  scene: Scene,
  view: View,
  mood: Mood,
  t: number,
  hour = new Date().getHours(),
): string {
  const { x, y } = VIEWS[view];
  const { pose, word } = actionAt(scene.buddy, mood, t);
  ctx.setTransform(1, 0, 0, 1, -x, -y);
  drawRoom(ctx, scene.room, VIEWS.room.w, VIEWS.room.h, t, isNight(hour), scene.books);
  drawDesk(ctx, pose === 'type' ? Math.floor(t / 6) % 3 : 1, scene.share);
  drawStool(ctx);
  drawBuddy(ctx, buddyOf(scene.buddy).look, pose, t, scene.outfit);
  return word;
}
