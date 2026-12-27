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
  | { type: 'on-page'; on: boolean }
  | { type: 'open-buddy' };

export interface MarkAnswer {
  mark: Mark | null;
  paused: boolean;
  /** The writer's buddy, as the Vlo buddy page last gave it. */
  look: BuddyChoice | null;
  /** The small buddy in a corner of each writing page. */
  onPage: boolean;
}

export interface PopupState extends MarkAnswer {
  today: number;
  marks: Record<string, Mark>;
}
