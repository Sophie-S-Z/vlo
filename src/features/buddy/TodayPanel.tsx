import { useId } from 'react';
import { setGoals } from '@/features/progress/progress';
import type { Project } from '@/lib/db';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import type { Today } from './home';
import { setBuddySettings } from './settings';

const number = new Intl.NumberFormat('en');

/** How far a goal or a work is, from 0 to 1. */
export function ProgressLine({
  share,
  label,
  className,
}: {
  share: number;
  /** What the line measures, for a screen reader. */
  label: string;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.floor(share * 100)}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-rule', className)}
    >
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-(--dur-medium) ease-out"
        style={{ width: `${String(share * 100)}%` }}
      />
    </div>
  );
}

/** Today (design 8.3): the home project, its goal and streak, and where today's words came from. */
export function TodayPanel({
  projects,
  home,
  today,
}: {
  projects: readonly Project[];
  home: Project;
  today: Today;
}) {
  const id = useId();
  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-project`} className="text-sm font-medium">
          Project
        </label>
        <select
          id={`${id}-project`}
          value={home.id}
          onChange={(event) => {
            setBuddySettings({ homeProjectId: event.target.value });
          }}
          className="min-h-11 w-full rounded-md border border-rule bg-bg px-3 text-base text-text focus-visible:border-accent"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <p className="text-sm text-muted">Notes, sprints and the words from your writing pages go here.</p>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="grid gap-0.5 rounded-[var(--radius-card)] border border-rule p-3">
          <dt className="text-sm text-muted">In Vlo</dt>
          <dd className="font-display text-2xl tabular-nums">{number.format(today.vlo)}</dd>
        </div>
        <div className="grid gap-0.5 rounded-[var(--radius-card)] border border-rule p-3">
          <dt className="text-sm text-muted">On writing pages</dt>
          <dd className="font-display text-2xl tabular-nums">{number.format(today.elsewhere)}</dd>
        </div>
      </dl>

      {today.streak === null ? (
        <div className="grid gap-2">
          <p className="text-sm text-muted">
            A daily goal gives your buddy something to cheer for. A rest day never breaks a streak.
          </p>
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              void setGoals(home.id, { streaksEnabled: true });
            }}
          >
            Turn on goals
          </Button>
        </div>
      ) : (
        <div className="grid gap-2">
          {today.goal !== null && today.goal > 0 && (
            <>
              <p className="text-sm">
                Goal of today: {number.format(today.words)} of {number.format(today.goal)} words
              </p>
              <ProgressLine label="Goal of today" share={Math.min(1, today.words / today.goal)} />
            </>
          )}
          <p className="text-sm">
            {today.streak === 0
              ? 'Meet the goal today to start a streak.'
              : `${number.format(today.streak)} ${today.streak === 1 ? 'day' : 'days'} in a row.`}
          </p>
        </div>
      )}
    </div>
  );
}
