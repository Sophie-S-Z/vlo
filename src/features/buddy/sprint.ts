import { useEffect } from 'react';
import { localStore, useLocalStore } from '@/app/localStore';
import { endSession, startSession } from '@/features/focus/sessions';
import { db, type Project } from '@/lib/db';
import { wordsSince } from './home';
import { setBuddySettings } from './settings';

/*
 * The buddy's sprint (design 8.3). This device keeps it, so it goes on when the writer closes the buddy and
 * writes in the editor, and each tab shows the same sprint.
 */

export const SPRINT_MINUTES = [10, 15, 25, 45] as const;
export type SprintMinutes = (typeof SPRINT_MINUTES)[number];

type Days = Record<string, number>;

/** A sprint that runs: its session, its end and the day records at its start. */
export interface Sprint {
  sessionId: string;
  projectId: string;
  endsAt: number;
  startVlo: Days;
  startElsewhere: Days;
}

interface SprintState {
  running: Sprint | null;
  /** The last sprint that ended: its session, its end and its words. */
  last: { id: string; at: number; words: number } | null;
}

const isDays = (value: unknown): value is Days =>
  typeof value === 'object' && value !== null && Object.values(value).every((n) => typeof n === 'number');

export function cleanSprint(raw: unknown): SprintState {
  const { running, last } = (raw ?? {}) as Partial<Record<keyof SprintState, unknown>>;
  const { id, at, words } = (last ?? {}) as Partial<Record<'id' | 'at' | 'words', unknown>>;
  const sprint = (running ?? {}) as Partial<Record<keyof Sprint, unknown>>;
  const { sessionId, projectId, endsAt, startVlo, startElsewhere } = sprint;
  const good =
    typeof sessionId === 'string' &&
    typeof projectId === 'string' &&
    typeof endsAt === 'number' &&
    isDays(startVlo) &&
    isDays(startElsewhere);
  return {
    running: good ? { sessionId, projectId, endsAt, startVlo, startElsewhere } : null,
    last:
      typeof id === 'string' && typeof at === 'number' && typeof words === 'number'
        ? { id, at, words }
        : null,
  };
}

const store = localStore('vlo:buddy-sprint', cleanSprint);

/** The words of the sprint in Vlo and on writing pages. */
export const sprintWords = (sprint: Sprint, { settings }: Project): number =>
  wordsSince(sprint.startVlo, settings.wordsByDay ?? {}) +
  wordsSince(sprint.startElsewhere, settings.elsewhereByDay ?? {});

/** Starts a sprint. The words from writing pages go to its project from now on. */
export async function startSprint({ id, settings }: Project, minutes: SprintMinutes): Promise<void> {
  const session = await startSession(id, minutes);
  setBuddySettings({ homeProjectId: id });
  store.set({
    running: {
      sessionId: session.id,
      projectId: id,
      endsAt: Date.now() + minutes * 60_000,
      startVlo: { ...settings.wordsByDay },
      startElsewhere: { ...settings.elsewhereByDay },
    },
    last: null,
  });
}

/** Ends the sprint that runs. Only the first tab that comes here writes its session. */
export async function endSprint(): Promise<void> {
  store.reload();
  const { running } = store.get();
  if (!running) return;
  // It leaves the store before the next step, so no other tab ends it too.
  store.set({ running: null, last: null });
  const project = await db.projects.get(running.projectId);
  const words = project ? sprintWords(running, project) : 0;
  const at = Math.min(Date.now(), running.endsAt);
  await endSession(running.sessionId, words, 0, at);
  store.set({ running: null, last: { id: running.sessionId, at, words } });
}

/** The sprint of this device. Each part of the buddy that shows it also ends it at its time. */
export function useSprint(): SprintState {
  const state = useLocalStore(store);
  const { running } = state;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => void endSprint(), Math.max(0, running.endsAt - Date.now()));
    return () => {
      clearTimeout(timer);
    };
  }, [running]);
  return state;
}
