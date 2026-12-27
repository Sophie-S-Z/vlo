import type { BuddyChoice } from '@/features/buddy/scene';
import type { Mark } from './marks';

/* The messages between the parts of the extension. */

export type ToWorker =
  | { type: 'mark?'; key: string | null }
  | { type: 'count'; day: string; words: number; keys: number }
  | { type: 'host'; on: boolean }
  | { type: 'ack'; id: string }
  | { type: 'state'; key: string | null; day: string }
  | { type: 'mark'; key: string; mark: Mark | null; tabId: number | null }
  | { type: 'pause'; paused: boolean }
  | { type: 'look'; look: unknown }
  | { type: 'corner'; corner: Corner }
  | { type: 'agree' }
  | { type: 'open-buddy' };

/** Where the small buddy sits on a writing page. */
export type Corner = 'right' | 'left' | 'off';

export interface MarkAnswer {
  mark: Mark | null;
  paused: boolean;
  /** The writer's buddy, as the Vlo buddy page last gave it. */
  look: BuddyChoice | null;
  corner: Corner;
}

export interface PopupState extends MarkAnswer {
  /** The writer said yes on the welcome page. Before that, the extension counts and keeps nothing. */
  agreed: boolean;
  /** The browser lets the extension run on the site of this page. */
  allowed: boolean;
  today: number;
  /** The words that wait for an open buddy page. */
  waiting: number;
  marks: Record<string, Mark>;
}
