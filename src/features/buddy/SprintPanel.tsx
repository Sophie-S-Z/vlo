import { Segmented } from '@/ui/segmented';
import { Button } from '@/ui/button';
import { clock } from '@/features/voice/SpeechParts';

export const SPRINT_MINUTES = [10, 15, 25, 45] as const;
export type SprintMinutes = (typeof SPRINT_MINUTES)[number];

/** A sprint that runs: its session, its end and the day records at its start. */
export interface Sprint {
  sessionId: string;
  projectId: string;
  minutes: SprintMinutes;
  endsAt: number;
  startVlo: Record<string, number>;
  startElsewhere: Record<string, number>;
}

/** Sprint (design 8.3): a timed sprint that counts the words in Vlo and on writing pages. */
export function SprintPanel({
  sprint,
  words,
  now,
  minutes,
  onMinutes,
  onStart,
  onStop,
  last,
}: {
  sprint: Sprint | null;
  /** The words of the sprint that runs. */
  words: number;
  now: number;
  minutes: SprintMinutes;
  onMinutes: (minutes: SprintMinutes) => void;
  onStart: () => void;
  onStop: () => void;
  /** The result of the last sprint, for the line under the buttons. */
  last: string;
}) {
  if (sprint) {
    const left = Math.max(0, Math.ceil((sprint.endsAt - now) / 1000));
    return (
      <div className="grid gap-3">
        <p
          className="font-display text-5xl tabular-nums"
          aria-label={`${String(Math.ceil(left / 60))} minutes left`}
        >
          {clock(left)}
        </p>
        <p className="text-sm">
          {words} {words === 1 ? 'word' : 'words'} so far
        </p>
        <Button variant="outline" className="justify-self-start" onClick={onStop}>
          End the sprint
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      <div className="justify-self-start">
        <Segmented
          label="Sprint length"
          value={String(minutes)}
          options={SPRINT_MINUTES.map((m) => ({ value: String(m), label: `${String(m)} min` }))}
          onChange={(value) => {
            onMinutes(Number(value) as SprintMinutes);
          }}
        />
      </div>
      <Button className="justify-self-start" onClick={onStart}>
        Start a sprint
      </Button>
      <p className="text-sm text-muted">
        {last ||
          'Your buddy writes with you until the time ends. Words in Vlo and on your writing pages count.'}
      </p>
    </div>
  );
}
