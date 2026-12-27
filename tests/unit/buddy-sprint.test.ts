import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanSprint, endSprint, startSprint } from '@/features/buddy/sprint';
import { createProject } from '@/features/library/projects';
import { db } from '@/lib/db';

const KEY = 'vlo:buddy-sprint';
const kept = () => cleanSprint(JSON.parse(localStorage.getItem(KEY) ?? 'null'));

/** A project with 100 words today, and a sprint of 25 minutes. */
async function start() {
  const { project } = await createProject({ title: 'Tides', templates: ['novel'] });
  project.settings.wordsByDay = { '2026-12-27': 100 };
  await db.projects.put(project);
  await startSprint(project, 25);
  return project.id;
}

const write = (id: string, words: number, elsewhere: number) =>
  db.projects
    .where('id')
    .equals(id)
    .modify((project) => {
      project.settings.wordsByDay = { '2026-12-27': words };
      project.settings.elsewhereByDay = { '2026-12-27': elsewhere };
    });

describe('the sprint of the buddy', () => {
  beforeEach(async () => {
    localStorage.clear();
    await db.open();
  });
  afterEach(async () => {
    await db.delete();
  });

  it('counts only its own words, in Vlo and on writing pages', async () => {
    const id = await start();
    await write(id, 130, 12);
    await endSprint();
    expect(kept()).toMatchObject({ running: null, last: { words: 42 } });
    expect((await db.sessions.toArray()).map((s) => s.wordsAdded)).toEqual([42]);
  });

  it('writes its session one time when two tabs end it', async () => {
    const id = await start();
    await write(id, 130, 0);
    await Promise.all([endSprint(), endSprint()]);
    expect(kept().last?.words).toBe(30);
    expect(await db.sessions.count()).toBe(1);
  });

  it('ends at its own time when the browser was closed at that time', async () => {
    await start();
    const { running } = kept();
    if (!running) throw new Error('no sprint');
    const endsAt = running.endsAt - 60 * 60_000;
    localStorage.setItem(KEY, JSON.stringify({ running: { ...running, endsAt }, last: null }));
    await endSprint();
    expect((await db.sessions.toArray())[0]?.endedAt).toBe(endsAt);
  });

  it('drops a broken record', () => {
    expect(cleanSprint({ running: { sessionId: 's' }, last: 4 })).toEqual({ running: null, last: null });
  });
});
