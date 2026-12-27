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
  | { type: 'open-buddy' };

export interface MarkAnswer {
  mark: Mark | null;
  paused: boolean;
}

export interface PopupState extends MarkAnswer {
  today: number;
  marks: Record<string, Mark>;
}
