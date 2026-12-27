import type { Counts } from '@/features/buddy/keys';
import type { Frame } from '@/features/buddy/movable';
import type { BuddyChoice } from '@/features/buddy/scene';
import type { DayCount } from './ledger';
import type { Mark } from './marks';

/* The messages between the parts of the extension. */

export type ToWorker =
  | { type: 'mark?'; key: string | null; day: string }
  | ({ type: 'count'; day: string } & Counts)
  | { type: 'host'; on: boolean }
  | { type: 'ack'; id: string }
  | { type: 'state'; key: string | null; day: string }
  | { type: 'mark'; key: string; mark: Mark | null; tabId: number | null }
  | { type: 'pause'; paused: boolean }
  | { type: 'look'; look: unknown }
  | ({ type: 'place' } & Partial<Place>)
  | { type: 'agree' }
  | { type: 'open-buddy' };

/** What a page or a Vlo tab hears: check the mark again, or say again that the buddy is here. */
export type ToPage = { type: 'mark-changed' } | { type: 'hello' };

/** Where the small buddy sits on each writing page, and if it shows. A tucked buddy shows only its face. */
export interface Place {
  frame: Frame;
  hidden: boolean;
  tucked: boolean;
}

export interface MarkAnswer {
  mark: Mark | null;
  paused: boolean;
  /** The writer's buddy, as the Vlo buddy page last gave it. */
  look: BuddyChoice | null;
  place: Place;
  /** The words and the characters of today on writing pages. */
  today: DayCount;
}

export interface PopupState extends MarkAnswer {
  /** The writer said yes on the welcome page. Before that, the extension counts and keeps nothing. */
  agreed: boolean;
  /** The browser lets the extension run on the site of this page. */
  allowed: boolean;
  /** The words that wait for an open buddy page. */
  waiting: number;
  marks: Record<string, Mark>;
}
