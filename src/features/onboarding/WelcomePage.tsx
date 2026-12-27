import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { useDocumentTitle } from '@/app/useDocumentTitle';
import { needsIntroduction } from '@/features/buddy/settings';
import { createProject } from '@/features/library/projects';
import { CARD_ORDER, TEMPLATE_ICONS } from '@/features/library/TemplatePicker';
import { TEMPLATES } from '@/features/library/templates';
import type { Template } from '@/lib/db';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { MotionViewTransition } from '@/ui/MotionViewTransition';
import { markOnboarded } from './firstVisit';

/*
 * The first screen of a new writer (Phase 21 Task 2): one tap on a kind of writing makes the project and
 * opens its first page, with the caret in the text. No title step and no account. Before the page opens, a
 * writer with no buddy meets one (ADR 0025).
 */

/** The three kinds that most writers start with. "Something else" shows the others. */
const MAIN: readonly { template: Template; label: string }[] = [
  { template: 'novel', label: 'Novel' },
  { template: 'memoir', label: 'Memoir' },
  { template: 'poetry', label: 'Poems' },
];
const OTHERS = CARD_ORDER.filter((template) => !MAIN.some((m) => m.template === template));

const SAVE_FAILED = 'Vlo could not save the project on this device. Check that the browser allows site data.';

interface Opened {
  projectId: string;
  firstItemId: string;
}

export function WelcomePage() {
  useDocumentTitle('Welcome');
  const navigate = useNavigate();
  // The card or link that is making a project, so a second tap makes no second project.
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const headingId = useId();
  const moreId = useId();

  async function skip() {
    try {
      await markOnboarded();
    } finally {
      await navigate('/');
    }
  }

  async function open(key: string, make: () => Promise<Opened>) {
    if (busy !== null) return;
    setBusy(key);
    setError(null);
    try {
      const { projectId, firstItemId } = await make();
      await markOnboarded();
      const page = `/p/${projectId}?item=${firstItemId}`;
      if (needsIntroduction()) await navigate('/welcome/buddy', { state: { next: page } });
      else await navigate(page);
    } catch {
      setError(SAVE_FAILED);
      setBusy(null);
    }
  }

  function start(template: Template) {
    void open(template, async () => {
      const { project, firstItemId } = await createProject({
        title: TEMPLATES[template].untitled,
        templates: [template],
      });
      return { projectId: project.id, firstItemId };
    });
  }

  function startSample() {
    void open('sample', async () => (await import('./sample')).createSampleProject());
  }

  return (
    <MotionViewTransition exit="vlo-zoom-through">
      <div className="grain flex min-h-dvh flex-col">
        <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="font-display text-2xl font-semibold">Vlo</span>
          {/* The negative margin lines the word up with the right edge of the cards. */}
          <Button variant="ghost" className="-mr-4" onClick={() => void skip()}>
            Skip
          </Button>
        </header>
        <main
          aria-busy={busy !== null || undefined}
          className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-12"
        >
          <h1 id={headingId} className="font-display text-hero font-semibold tracking-[-0.01em]">
            What are you writing?
          </h1>

          <div
            role="group"
            aria-labelledby={headingId}
            className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-3 sm:gap-4"
          >
            {MAIN.map(({ template, label }) => (
              <StartCard
                key={template}
                template={template}
                label={label}
                size="large"
                picked={busy === template}
                onPick={start}
              />
            ))}
          </div>

          {error !== null && (
            <p role="alert" className="mt-4 text-sm text-accent-text">
              {error}
            </p>
          )}

          <div className="mt-5">
            <button
              type="button"
              aria-expanded={more}
              aria-controls={moreId}
              onClick={() => {
                setMore(!more);
              }}
              className="-mx-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted transition-colors duration-(--dur-micro) ease-out hover:text-text aria-expanded:text-text"
            >
              Something else
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  'size-4 transition-transform duration-(--dur-small) ease-out',
                  more && 'rotate-180',
                )}
              />
            </button>
            <div
              id={moreId}
              role="group"
              aria-label="Other kinds of writing"
              hidden={!more}
              className="mt-3 grid animate-in gap-2 fade-in-0 slide-in-from-top-1 duration-(--dur-medium) ease-out sm:grid-cols-3 sm:gap-3"
            >
              {OTHERS.map((template) => (
                <StartCard
                  key={template}
                  template={template}
                  label={TEMPLATES[template].label}
                  size="small"
                  picked={busy === template}
                  onPick={start}
                />
              ))}
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-1 border-t border-rule pt-5 text-sm sm:mt-14 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <p className="text-muted">No AI. Your words stay on this device.</p>
            <button
              type="button"
              onClick={startSample}
              className="-mx-2 inline-flex min-h-11 items-center self-start rounded-md px-2 font-medium text-text underline decoration-rule underline-offset-4 transition-colors duration-(--dur-micro) ease-out hover:decoration-text sm:self-auto"
            >
              Or look around a sample project
            </button>
          </div>
        </main>
      </div>
    </MotionViewTransition>
  );
}

interface StartCardProps {
  template: Template;
  label: string;
  size: 'large' | 'small';
  /** True while this card makes its project. */
  picked: boolean;
  onPick: (template: Template) => void;
}

/**
 * One kind of writing. On focus and while its project opens, a 2 px ring in the text color covers the
 * border and the edge of the card, so the card meets 3:1 against a card at rest in every theme.
 */
function StartCard({ template, label, size, picked, onPick }: StartCardProps) {
  const id = useId();
  const Icon = TEMPLATE_ICONS[template];
  const large = size === 'large';
  return (
    <button
      type="button"
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-text`}
      data-picked={picked || undefined}
      onClick={() => {
        onPick(template);
      }}
      className={cn(
        'flex gap-4 rounded-[var(--radius-card)] border border-rule bg-surface text-left transition-[border-color,box-shadow,scale] duration-(--dur-small) ease-out active:scale-[0.99]',
        'hover:border-muted hover:shadow-[var(--shadow-hover)] focus-visible:border-text focus-visible:shadow-[inset_0_0_0_1px_var(--text)] data-[picked]:border-text data-[picked]:shadow-[inset_0_0_0_1px_var(--text)]',
        large
          ? 'items-center p-4 sm:min-h-52 sm:flex-col sm:items-start sm:justify-between sm:p-6'
          : 'items-start gap-3 p-4',
      )}
    >
      <Icon
        aria-hidden="true"
        strokeWidth={1.5}
        className={cn('shrink-0 text-accent-text', large ? 'size-7 sm:size-8' : 'mt-0.5 size-5')}
      />
      <span className="grid gap-1">
        <span
          id={`${id}-label`}
          className={cn(
            'font-display font-medium tracking-[-0.01em]',
            large ? 'text-2xl sm:text-3xl' : 'text-lg leading-snug',
          )}
        >
          {label}
        </span>
        <span id={`${id}-text`} className="text-sm text-muted">
          {TEMPLATES[template].description}
        </span>
      </span>
    </button>
  );
}
