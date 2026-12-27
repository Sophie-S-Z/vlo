import { useState } from 'react';
import { Link } from 'react-router';
import { MODE_INFO } from '@/features/ai/modes';
import type { Project } from '@/lib/db';
import { Button } from '@/ui/button';
import { Segmented } from '@/ui/segmented';
import { IDEA_GROUPS, ideaGroupOf, IDEAS, type IdeaGroup } from './ideas';

/**
 * Ideas (design 8.3): a prompt to start from, and "Flesh it out", the Brainstorm of Drafting mode. The
 * buddy never changes the AI mode, and in Pen or Reader mode it loads no AI code.
 */
export function IdeasPanel({
  home,
  note,
  onUse,
  onFleshOut,
}: {
  home: Project;
  note: string;
  onUse: (prompt: string) => void;
  onFleshOut: (topic: string) => void;
}) {
  const [group, setGroup] = useState<IdeaGroup>(() => ideaGroupOf(home.templates));
  const [index, setIndex] = useState(() => Math.floor(Math.random() * IDEAS[group].length));
  const prompts = IDEAS[group];
  const prompt = prompts[index % prompts.length] ?? '';
  const cowriter = home.aiMode === 'cowriter';
  const topic = note.trim() === '' ? prompt : note.trim();

  return (
    <div className="grid gap-4">
      <div className="justify-self-start">
        <Segmented label="Kind of prompt" value={group} options={IDEA_GROUPS} onChange={setGroup} />
      </div>
      <figure className="grid gap-3 rounded-[var(--radius-card)] border border-rule bg-surface p-4">
        <blockquote className="font-display text-lg leading-snug">{prompt}</blockquote>
        <figcaption className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setIndex((n) => n + 1);
            }}
          >
            Next prompt
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              onUse(prompt);
            }}
          >
            Put it in the note
          </Button>
        </figcaption>
      </figure>
      <div className="grid gap-2">
        <Button
          className="justify-self-start"
          disabled={!cowriter}
          onClick={() => {
            onFleshOut(topic);
          }}
        >
          Flesh it out
        </Button>
        <p className="text-sm text-muted">
          {cowriter ? (
            'The AI brainstorms on your note, or on this prompt when the note is empty. It opens in the Vlo tab.'
          ) : (
            <>
              Flesh it out needs {MODE_INFO.cowriter.label} mode, and {home.title} is in{' '}
              {MODE_INFO[home.aiMode].label} mode.{' '}
              <Link to={`/p/${home.id}`} className="underline underline-offset-2">
                Open the project to change the mode
              </Link>
              .
            </>
          )}
        </p>
      </div>
    </div>
  );
}
